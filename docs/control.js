// Fictional Boston sector. Distances, height transitions and time are compressed for play.
import { ports } from './shifts.js'
import { distance, delay, weather } from './engine.js'

export const levels = [3000, 6000, 9000, 12000]
export const spacing = 48
export const rates = [0.8, 1, 1.2]
export const shortLevel = (feet) => Math.round(feet / 100) / 10 + 'k'
const goal = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
const point = ({ x, y }) => ({ x, y })
export const pathFor = (p, via = []) => [...via, ports[p.dest]].map(point)
export function eta(p, path = p.route) {
  let span = 0,
    prev = p
  for (const b of path) {
    span += distance(prev, b)
    prev = b
  }
  return span / p.speed
}
const airborne = (p) => p.to && !p.manualHold
export function fieldWait(shift, s, p, seconds = 0) {
  if (p.originCode && p.to) return 0
  const wait = delay(shift, s, p.originCode || p.dest, s.time + seconds)
  return wait < 1e-8 ? 0 : wait
}
export function canClear(p) {
  return Boolean(airborne(p) && !p.cleared && p.alt === p.required && p.target === p.required && eta(p) <= 8)
}
function fly(p, dt) {
  if (p.to || !p.originCode)
    p.alt += Math.sign(p.target - p.alt) * Math.min(1000 * dt, Math.abs(p.target - p.alt))
  if (!airborne(p)) {
    if (!p.to && p.originCode) return
    // Keep entry and manual holds anchored to the point of the instruction.
    const q = p.orbit
    q.a += dt * 0.8
    p.x = q.x + 18 * Math.sin(q.a)
    p.y = q.y + 18 * (1 - Math.cos(q.a))
    p.angle = q.a
    return
  }
  let step = dt * p.speed
  while (step > 0 && p.route.length) {
    const b = p.route[0],
      d = distance(p, b)
    p.angle = goal(p, b)
    if (step >= d) {
      p.x = b.x
      p.y = b.y
      p.route.shift()
      step -= d
    } else {
      p.x += (step * (b.x - p.x)) / d
      p.y += (step * (b.y - p.y)) / d
      break
    }
  }
}
const pair = (a, b) => a.id + '/' + b.id
const close = (a, b, buffer = 0) => Math.abs(a.alt - b.alt) < 2000 && distance(a, b) < spacing + buffer
const copy = (p) => ({ ...p, route: [...p.route], orbit: { ...p.orbit } })

// Preview uses the same path integration, rates and altitude transitions as the clock.
export function predict(s, candidate, via = [], horizon = 10) {
  const list = s.active
    .filter((p) => p.to || p === candidate)
    .map((p) => {
      const f = copy(p)
      if (p === candidate) {
        f.to = p.dest
        f.route = pathFor(p, via)
        f.manualHold = false
      }
      return f
    })
  if (list.length < 2) return null
  for (let i = 1; i <= horizon * 5; i++) {
    for (const p of list) if (p.route.length) fly(p, 0.2)
    for (let j = 0; j < list.length; j++) {
      const a = list[j]
      if (!a.route.length || a.fuel < i / 5) continue
      for (let k = j + 1; k < list.length; k++) {
        const b = list[k]
        if (!b.route.length || b.fuel < i / 5 || s.near.includes(pair(a, b))) continue
        if (candidate && a.id !== candidate.id && b.id !== candidate.id) continue
        if (close(a, b)) return { ids: [a.id, b.id], seconds: i / 5, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      }
    }
  }
  return null
}
export function routeInfo(shift, s, p, via = []) {
  const proposed = via.length || !p.to
  const route = proposed ? pathFor(p, via) : p.route
  const seconds = eta(p, route)
  const wait = p.originCode ? (p.to ? 0 : fieldWait(shift, s, p)) : fieldWait(shift, s, p, seconds)
  const other =
    !p.originCode &&
    s.active.find(
      (f) => f !== p && airborne(f) && !f.originCode && p.dest === f.dest && Math.abs(eta(f) - seconds) < 5,
    )
  let burn = seconds + wait
  if (shift.storms.length) {
    let t = 0,
      a = p
    for (const b of route) {
      const span = distance(a, b) / p.speed
      for (let at = 0; at < span; at += 0.25) {
        const dt = Math.min(0.25, span - at),
          u = (at + dt / 2) / span
        const pt = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
        if (weather(shift, s.time + t + at + dt / 2).some((w) => distance(pt, w) < w.r)) burn += dt * 2
      }
      t += span
      a = b
    }
  }
  return { seconds, wait, other: other?.id, storm: burn > seconds + wait + 0.001, burn }
}

export function grade(shift, s) {
  const done = s.log.filter((f) => f.success),
    clean = done.filter((f) => f.clean).length
  const passed = done.length >= shift.goal && clean >= (shift.minClean || 0)
  const perfect = done.length === shift.flights.length
  return {
    passed,
    served: done.length,
    clean,
    people: done.reduce((n, p) => n + p.souls, 0),
    stars:
      Number(passed) +
      Number(passed && perfect && clean >= shift.goal) +
      Number(passed && perfect && clean === done.length),
  }
}

export class Center {
  constructor(shift, saved = null) {
    this.shift = shift
    this.events = []
    this.history = []
    this.tapes = saved?.tapes ?? 2
    this.state = saved?.state ?? {
      time: 0,
      next: 0,
      active: [],
      log: [],
      busy: {},
      incidents: 0,
      chain: 0,
      score: 0,
      radio: [],
      near: [],
      effects: [],
      done: false,
    }
    if (!saved) this.spawn()
    this.save()
  }
  say(id, text, phrase, cue = 'radio') {
    const s = this.state
    s.radio.unshift({ id, text, at: s.time })
    if (s.radio.length > 12) s.radio.pop()
    this.events.push({ id, cue, phrase })
  }
  spawn() {
    const s = this.state
    while (s.next < this.shift.flights.length && this.shift.flights[s.next].at <= s.time) {
      const f = this.shift.flights[s.next++]
      const p = {
        ...f,
        trail: [],
        to: null,
        route: [],
        orbit: { ...point(f), a: 0 },
        angle: goal(f, ports[f.dest]),
        holding: false,
        manualHold: false,
        fuel: f.tank,
        low: false,
        base: f.knots,
        rate: 1,
        speed: f.knots / 10,
        target: f.alt || 3000,
        ready: false,
        cleared: false,
        warning: '',
        inStorm: false,
        errors: [],
        misses: 0,
      }
      s.active.push(p)
      this.say(
        f.id,
        f.call || 'Checking in for ' + f.dest + '.',
        f.originCode ? 'departure' : 'contact',
        'spawn',
      )
      this.effect(p, 'spawn')
    }
  }
  effect(p, kind, text = '') {
    this.state.effects.push({ ...point(p), at: this.state.time, kind, text })
  }
  order(id, type, value) {
    const s = this.state,
      p = s.active.find((f) => f.id === id)
    if (!p || s.done) return false
    const dep = p.originCode
    if (type === 'route') {
      const via = value || []
      if (
        !Array.isArray(via) ||
        via.length > 90 ||
        !via.every(
          (q) =>
            q &&
            Number.isFinite(q.x) &&
            Number.isFinite(q.y) &&
            q.x >= 0 &&
            q.x <= 1000 &&
            q.y >= 0 &&
            q.y <= 700,
        )
      )
        return false
      if (dep && !p.to) {
        if (fieldWait(this.shift, s, p)) return false
        s.busy[dep] = s.time + 5
      }
      const first = !p.to
      p.to = p.dest
      p.route = pathFor(p, via)
      p.holding = p.manualHold = false
      p.cleared = false
      this.say(
        id,
        (dep && first ? 'Rolling at ' + dep + '. ' : '') +
          (via.length ? 'New course' : 'Direct') +
          ' to ' +
          p.dest +
          ', ' +
          shortLevel(p.target) +
          ' feet.',
        'roger',
        'route',
      )
    } else if (type === 'level' && levels.includes(value) && value !== p.target) {
      p.target = value
      p.cleared = false
      this.say(
        id,
        (!p.to && dep ? 'After takeoff' : value > p.alt ? 'Climbing' : 'Descending') +
          ' to ' +
          value.toLocaleString('en-US') +
          ' feet.',
        'roger',
        'select',
      )
    } else if (type === 'speed' && rates.includes(value) && value !== p.rate) {
      p.rate = value
      p.knots = Math.round(p.base * value)
      p.speed = p.knots / 10
      this.say(id, 'Making ' + p.knots + ' knots.', 'roger', 'select')
    } else if (type === 'hold' && p.to) {
      p.holding = p.manualHold = !p.manualHold
      if (p.manualHold) {
        p.cleared = false
        p.orbit = { ...point(p), a: 0 }
      }
      this.say(
        id,
        p.manualHold ? 'Holding here. Call us back on course.' : 'Resuming course to ' + p.dest + '.',
        p.manualHold ? 'hold' : 'roger',
        'route',
      )
    } else if (type === 'clear' && canClear(p)) {
      p.cleared = true
      this.say(
        id,
        dep ? 'Changing over at ' + p.dest + '. Good night.' : 'Cleared to land at ' + p.dest + '.',
        'roger',
        'clear',
      )
      this.effect(p, 'clear', dep ? 'TRANSFER' : 'CLEARED')
    } else return false
    this.checkCall(p)
    return true
  }
  checkCall(p) {
    const ready = canClear(p)
    if (ready && !p.ready)
      this.say(
        p.id,
        p.originCode ? 'At level. Ready for handoff.' : 'On final for ' + p.dest + '. Request landing.',
        p.originCode ? 'handoff' : 'final',
        'radio',
      )
    p.ready = ready
  }
  incident(p, note) {
    p.errors.push(note)
    this.state.chain = 0
    this.state.incidents++
  }
  miss(p) {
    const s = this.state
    const reason = fieldWait(this.shift, s, p)
      ? 'Runway busy'
      : p.alt !== p.required
        ? 'Wrong height'
        : 'No clearance'
    this.incident(p, reason)
    p.misses++
    p.cleared = false
    p.ready = false
    // Return on a short circuit pointing towards open space on the chart.
    const a = goal(p, { x: 500, y: 350 }),
      r = p.speed * 3.55
    p.route = [a - 0.55, a + 0.55].map((t) => ({ x: p.x + r * Math.cos(t), y: p.y + r * Math.sin(t) }))
    p.route.push(point(ports[p.dest]))
    this.effect(p, 'alert', p.originCode ? 'RECALL' : 'GO AROUND')
    this.say(
      p.id,
      reason + '. ' + (p.originCode ? 'We need another handoff.' : 'Going around for another try.'),
      p.originCode ? 'handoff' : 'missed',
      'warning',
    )
  }
  finish(p, success) {
    const s = this.state,
      clean = success && !p.errors.length
    s.chain = clean ? s.chain + 1 : 0
    const points = success
      ? Math.max(
          100,
          500 + Math.round((200 * p.fuel) / p.tank) + 50 * Math.min(s.chain, 5) - 100 * p.errors.length,
        )
      : 0
    s.score += points
    const reason = success
      ? p.errors[0]
      : p.errors.at(-1) || (p.manualHold ? 'Held too long' : !p.to ? 'Unanswered' : 'Fuel reserve')
    s.log.push({
      id: p.id,
      type: p.type,
      dest: p.dest,
      originCode: p.originCode,
      souls: p.souls,
      points,
      clean,
      success,
      reason,
      at: s.time,
    })
    this.effect(p, success ? 'arrival' : 'lost', success ? '+' + points : 'DIVERTED')
    if (success && !p.originCode) s.busy[p.dest] = s.time + 5
    this.say(
      p.id,
      success ? p.reply || 'Thanks for the help.' : 'At reserve. Leaving your sector for the alternate.',
      success ? (p.originCode ? 'goodbye' : 'landed') : 'fuel',
      success ? 'arrival' : 'lost',
    )
  }
  advance(seconds) {
    while (seconds > 1e-9 && !this.state.done) {
      const dt = Math.min(seconds, 1 / 30)
      this.step(dt)
      seconds -= dt
    }
  }
  step(dt) {
    const s = this.state,
      prev = s.time
    s.time += dt
    s.effects = s.effects.filter((e) => s.time - e.at < 2.5)
    for (const c of this.shift.closures) {
      if (prev < c.at && s.time >= c.at)
        this.say(c.port, c.reason + '. Closed for ' + (c.until - c.at) + 's.', 'weather', 'warning')
      if (prev < c.until && s.time >= c.until) this.say(c.port, 'Field is open again.', null, 'radio')
    }
    this.spawn()
    const storms = weather(this.shift, s.time),
      active = []
    for (const p of s.active) {
      p.warning = ''
      if (!p.trail.length || s.time - p.trail.at(-1).t > 0.44) {
        p.trail.push({ ...point(p), t: s.time })
        if (p.trail.length > 9) p.trail.shift()
      }
      fly(p, dt)
      const onGround = !p.to && p.originCode
      const storm = !onGround && storms.some((c) => distance(p, c) < c.r)
      if (storm && !p.inStorm) {
        this.incident(p, 'Thunderstorm')
        this.say(p.id, 'Rough air! Need a different course.', 'weather', 'warning')
      }
      p.inStorm = storm
      p.fuel -= dt * (storm ? 3 : onGround ? 0.5 : 1)
      if (p.fuel <= 0) {
        this.finish(p, false)
        continue
      }
      if (p.to && !p.route.length) {
        if (p.cleared && p.alt === p.required && !fieldWait(this.shift, s, p)) {
          this.finish(p, true)
          continue
        }
        this.miss(p)
      }
      if (p.fuel <= 8 && !p.low) {
        p.low = true
        this.say(p.id, 'Eight seconds to reserve.', 'fuel', 'warning')
      }
      if (storm) p.warning = 'Storm'
      this.checkCall(p)
      active.push(p)
    }
    s.active = active
    const near = []
    for (let i = 0; i < active.length; i++) {
      const a = active[i]
      if (!a.to) continue
      for (const b of active.slice(i + 1)) {
        const key = pair(a, b),
          established = s.near.includes(key)
        if (!b.to || !close(a, b, established ? 12 : 0)) continue
        near.push(key)
        a.warning = b.warning = 'Traffic'
        if (!established) {
          this.incident(a, 'Close pass')
          b.errors.push('Close pass')
          this.effect({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 'alert', 'TRAFFIC')
          this.say(
            'Center',
            a.id + ' and ' + b.id + ' too close. Change level or course.',
            'traffic',
            'warning',
          )
        }
      }
    }
    s.near = near
    s.done = s.log.length === this.shift.flights.length
    if (!s.done && s.time - this.history.at(-1).time >= 0.2) this.save()
  }
  save() {
    const s = this.state
    this.history.push(structuredClone(s))
    while (this.history.length > 1 && this.history[1].time < s.time - 8) this.history.shift()
  }
  rewind() {
    if (!this.tapes || this.state.time - this.history[0].time < 0.5) return false
    this.tapes--
    this.state = structuredClone(this.history[0])
    this.history.length = 1
    this.events = [{ cue: 'focus' }]
    return true
  }
}
