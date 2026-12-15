import { ports } from './shifts.js'

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const rewindSeconds = 8
export const separation = 44
const burnRate = 4.5

export function weather(shift, time) {
  return shift.storms.map((s) => ({ ...s, x: s.x + s.dx * time, y: s.y + s.dy * time }))
}

export function delay(shift, state, port, time = state.time) {
  const closure = shift.closures?.find((c) => c.port === port && time >= c.at && time < c.until)
  return Math.max(0, (state.busy[port] || 0) - time, (closure?.until || 0) - time)
}

// Estimate the cost along the exact path, sampling the moving storm front.
// Other pilots can still claim the runway while this plane is en route.
export function forecast(shift, state, plane, route, dest) {
  const pace = plane.speed
  let t = 0,
    penalty = 0,
    a = plane
  for (const b of route) {
    const dt = distance(a, b) / pace
    const steps = Math.ceil(dt * 5)
    for (let i = 0; i < steps; i++) {
      const u = (i + 0.5) / steps,
        at = state.time + t + dt * u
      const x = a.x + (b.x - a.x) * u,
        y = a.y + (b.y - a.y) * u
      if (shift.storms.some((s) => Math.hypot(x - s.x - s.dx * at, y - s.y - s.dy * at) < s.r))
        penalty += (dt / steps) * (burnRate - 1)
    }
    t += dt
    a = b
  }
  const wait = dest ? delay(shift, state, dest, state.time + t) : 0
  return { seconds: t + wait, remaining: plane.fuel - t - penalty - wait, storm: penalty > 0, wait }
}

export function results(shift, state) {
  const landed = state.log.filter((f) => f.port)
  const home = landed.filter((f) => f.port === f.dest).length
  const won = landed.length >= shift.goal && home >= (shift.minHome || 0)
  const all = landed.length === shift.flights.length
  return {
    won,
    all,
    home,
    landed: landed.length,
    stars:
      Number(won) +
      Number(won && all) +
      Number(won && all && (shift.date || home === landed.length) && !state.incidents),
    people: landed.reduce((n, f) => n + f.souls, 0),
  }
}

// Follow actual turns instead of extrapolating the current heading. An
// optional tentative route lets the operator inspect a change before filing it.
export function traffic(state, candidate, path, horizon = 6) {
  const planes = state.active
    .filter((p) => p === candidate || (p.route.length && !p.holding))
    .map((p) => ({
      ...p,
      to: p.to || p.dest,
      route: p === candidate ? [...path] : [...p.route],
      holding: false,
    }))
  if (planes.length < 2) return null
  for (let step = 1; step <= horizon * 10; step++) {
    const seconds = step / 10
    for (const p of planes) move(p, 0.1, state.time + seconds)
    for (const [i, a] of planes.entries()) {
      if (!a.route.length || a.fuel <= seconds) continue
      for (let j = i + 1; j < planes.length; j++) {
        const b = planes[j]
        if (!b.route.length || b.fuel <= seconds || state.near.includes(a.id + b.id)) continue
        if (candidate && a.id !== candidate.id && b.id !== candidate.id) continue
        if (distance(a, b) < separation)
          return { ids: [a.id, b.id], seconds, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      }
    }
  }
  return null
}

export class Watch {
  constructor(shift) {
    this.shift = shift
    this.events = []
    this.tapes = shift.bonus === 'risk' ? 0 : 2
    this.history = []
    this.state = {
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
    this.spawn()
    this.save()
  }

  say(id, text, cue = 'radio') {
    const s = this.state
    s.radio.unshift({ id, text, at: s.time })
    s.radio.length = Math.min(s.radio.length, 4)
    this.events.push(cue)
  }

  spawn() {
    const s = this.state,
      flights = this.shift.flights
    while (s.next < flights.length && flights[s.next].at <= s.time) {
      const f = flights[s.next++]
      const port = ports[f.dest]
      s.active.push({
        ...f,
        fuel: f.tank,
        trail: [],
        route: [],
        to: null,
        angle: Math.atan2(port.y - f.y, port.x - f.x),
        low: false,
        inStorm: false,
        damaged: false,
        holding: false,
        warning: '',
        origin: { x: f.x, y: f.y },
      })
      this.say(f.id, f.call || pickCall(f, port), 'spawn')
      s.effects.push({ x: f.x, y: f.y, at: s.time, kind: 'spawn' })
    }
  }

  assign(id, via, dest) {
    const p = this.state.active.find((f) => f.id === id)
    if (!p || this.state.done || !Object.hasOwn(ports, dest)) return false
    p.route = [...via, ports[dest]].map(({ x, y }) => ({ x, y }))
    p.to = dest
    p.holding = false
    this.events.push('route')
    return true
  }

  // Snapshots include the dispatch queue, airfield state, radio and score.
  // Tape charges deliberately live outside the rewound timeline.
  save() {
    this.history.push(structuredClone(this.state))
    while (this.history.length > 1 && this.history[1].time < this.state.time - rewindSeconds)
      this.history.shift()
  }

  rewind() {
    if (!this.tapes || this.state.time - this.history[0].time < 0.5) return false
    this.tapes--
    this.state = structuredClone(this.history[0])
    this.history.length = 1
    this.events = ['focus']
    return true
  }

  advance(seconds) {
    while (seconds > 0 && !this.state.done) {
      const dt = Math.min(seconds, 1 / 30)
      this.step(dt)
      seconds -= dt
    }
  }

  step(dt) {
    const s = this.state
    s.time += dt
    this.spawn()
    s.effects = s.effects.filter((e) => s.time - e.at < 2.5)
    for (const c of this.shift.closures || []) {
      if (s.time - dt < c.at && s.time >= c.at)
        this.say(c.port, c.reason + '. Closed for ' + (c.until - c.at) + ' seconds.', 'warning')
      if (s.time - dt < c.until && s.time >= c.until) this.say(c.port, 'Lights on. Cleared for arrivals.')
    }
    const storms = weather(this.shift, s.time)
    const fresh = []
    for (const p of s.active) {
      p.warning = ''
      if (!p.trail.length || s.time - p.trail.at(-1).t > 0.38) {
        p.trail.push({ x: p.x, y: p.y, t: s.time })
        if (p.trail.length > 10) p.trail.shift()
      }
      move(p, dt, s.time)
      const hit = storms.some((c) => distance(c, p) < c.r)
      if (hit && !p.inStorm) {
        s.incidents++
        s.chain = 0
        p.damaged = true
        this.say(p.id, 'In the storm! Burning fuel fast. Reroute us.', 'warning')
      }
      p.inStorm = hit
      p.fuel -= dt * (hit ? burnRate : 1)
      if (p.fuel <= 0) {
        this.finish(p, null)
        continue
      }
      if (p.to && !p.route.length) {
        if (!delay(this.shift, s, p.to)) {
          this.finish(p, p.to)
          continue
        }
        p.holding = true
        p.warning = 'Holding ' + Math.ceil(delay(this.shift, s, p.to)) + 's'
      }
      if (p.fuel <= 6 && !p.low) {
        p.low = true
        this.say(p.id, 'Minimum fuel. Get us to the nearest field.', 'warning')
      }
      if (hit) p.warning = 'In storm'
      fresh.push(p)
    }
    s.active = fresh
    this.checkSpacing()
    s.done = s.log.length === this.shift.flights.length
    if (s.time - this.history.at(-1).time >= 0.2) this.save()
  }

  checkSpacing() {
    const s = this.state,
      near = []
    for (let i = 0; i < s.active.length; i++) {
      const a = s.active[i]
      for (const b of s.active.slice(i + 1)) {
        // Airfield queues have separate holding patterns.
        if (a.holding || b.holding || !a.to || !b.to) continue
        const d = distance(a, b),
          k = a.id + b.id
        if (d < separation) a.warning = b.warning = 'Traffic'
        if (d < separation || (d < separation + 15 && s.near.includes(k))) {
          near.push(k)
          if (!s.near.includes(k)) {
            s.incidents++
            s.chain = 0
            a.fuel -= 4
            b.fuel -= 4
            a.damaged = b.damaged = true
            this.say('Tower', a.id + ' and ' + b.id + ' too close. Both lost 4s of fuel.', 'warning')
            s.effects.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, at: s.time, kind: 'alert', text: '−4s' })
          }
        }
      }
    }
    s.near = near
  }

  finish(p, port) {
    const s = this.state
    const exact = port === p.dest
    const clean = exact && !p.damaged
    s.chain = clean ? s.chain + 1 : 0
    const base = (exact ? 500 : 200) + Math.round((200 * p.fuel) / p.tank) + Math.min(5, s.chain) * 50
    const points = port ? base * (clean && this.shift.bonus === 'risk' ? 2 : 1) : 0
    const reason = !port ? (p.inStorm ? 'Storm' : p.holding ? 'Runway delay' : 'Fuel') : null
    s.score += points
    s.log.push({ id: p.id, dest: p.dest, port, points, souls: p.souls, reason, clean })
    s.effects.push({
      x: p.x,
      y: p.y,
      at: s.time,
      kind: port ? 'arrival' : 'lost',
      text: port ? '+' + points : 'LOST',
    })
    if (port) {
      s.busy[port] = s.time + (this.shift.bonus === 'field' ? 1 : 4)
      const reply = exact
        ? p.reply || 'Wheels down at ' + ports[port].city + '. All ' + p.souls + ' safe.'
        : 'Diverted to ' + ports[port].city + '. Everyone safe.'
      this.say(p.id, reply, 'arrival')
    } else this.say('Tower', p.id + ' ran out of fuel. Contact lost.', 'lost')
  }
}

function pickCall(f, port) {
  const city = port.city
  switch (f.souls % 4) {
    case 0:
      return 'We have ' + f.souls + ' aboard for ' + city + '. Standing by.'
    case 1:
      return 'Can’t see a thing out here. Requesting a route to ' + city + '.'
    case 2:
      return 'Calling for ' + city + '. We’ve got ' + f.tank + ' seconds left.'
    default:
      return 'Good to hear another voice. Can you get us to ' + city + '?'
  }
}

function move(p, dt, time) {
  if (!p.to) {
    // Keep a waiting aircraft easy to grab.
    const theta = (time - p.at) * 0.66
    p.x = p.origin.x + 15 * Math.sin(theta)
    p.y = p.origin.y + 15 * (1 - Math.cos(theta))
    return
  }
  if (p.holding) {
    p.angle += dt * 1.55
    p.x = ports[p.to].x + 24 * Math.sin(p.angle)
    p.y = ports[p.to].y - 24 * Math.cos(p.angle)
    return
  }
  let step = p.speed * dt
  while (step > 0 && p.route.length) {
    const b = p.route[0],
      d = distance(p, b)
    p.angle = Math.atan2(b.y - p.y, b.x - p.x)
    if (d <= step) {
      p.x = b.x
      p.y = b.y
      step -= d
      p.route.shift()
    } else {
      p.x += ((b.x - p.x) * step) / d
      p.y += ((b.y - p.y) * step) / d
      break
    }
  }
}
