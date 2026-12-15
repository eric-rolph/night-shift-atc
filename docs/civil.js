import { ports } from './shifts.js'
import { delay, distance } from './engine.js'
import { eta, spacing } from './control.js'

const amber = '#ffab54',
  pale = '#ffe3a3',
  dim = '#d78843',
  ink = '#190e07'
const tau = Math.PI * 2
const airliner = new Path2D(
  'M18 0Q18 -2 13 -2L6 -2 -4 -15 -7 -15 -3 -2 -12 -1.5 -16 -6 -18 -6 -16 0 -18 6 -16 6 -12 1.5 -3 2 -7 15 -4 15 6 2 13 2Q18 2 18 0Z',
)
const prop = new Path2D(
  'M17 0Q17 -2 13 -2L5 -2 3 -15 0 -16 -2 -15 -2 -2 -12 -1 -15 -6 -17 -6 -16 0 -17 6 -15 6 -12 1 -2 2 -2 15 0 16 3 15 5 2 13 2Q17 2 17 0Z',
)

function stroke(c, from, to, color, width) {
  c.beginPath()
  c.moveTo(from.x, from.y)
  c.lineTo(to.x, to.y)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function circle(c, radius, color, width = 0, start = 0, end = tau) {
  c.beginPath()
  c.arc(0, 0, radius, start, end)
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

function type(c, text, size, color, x = 0, y = 0) {
  c.font = '500 ' + size + 'px Mono,monospace'
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.fillStyle = color
  c.fillText(text, x, y)
}

// The runway and its outer locator are fixed on the chart. Its caption can
// move out of a flight's way, so hit testing follows the last painted frame.
function beacon(c, port, code, focus, busy, k, time) {
  c.save()
  c.translate(port.x, port.y)
  c.scale(k, k)
  if (focus) {
    const phase = (time / 1.8) % 1
    c.globalAlpha = 1 - phase
    circle(c, 27 + phase * 17, amber, 1.8)
    c.globalAlpha = 1
    c.shadowColor = '#ff7314'
    c.shadowBlur = 8
  }
  circle(c, 17, ink)
  circle(c, 17, focus ? pale : amber, focus ? 2.6 : 1.8)
  for (let j = 0; j < 4; j++) {
    c.rotate(tau / 4)
    circle(c, 22, focus ? pale : dim, 1.8, -0.37, 0.37)
  }
  if (busy) type(c, Math.ceil(busy), 18, pale)
  else {
    c.rotate({ JFK: 0.62, BOS: -0.66, BGR: 0.18, YHZ: 0.94 }[code])
    c.fillStyle = focus ? pale : amber
    c.fillRect(-4, -11, 8, 22)
    c.fillStyle = ink
    for (let y = -9; y <= 8; y += 5) c.fillRect(-1, y, 2, 3)
  }
  c.restore()
}

function aircraft(c, p, selected, k, t) {
  c.save()
  c.translate(p.x, p.y)
  if (selected) {
    circle(c, spacing, '#ffae4110')
    c.setLineDash([5, 5])
    circle(c, spacing, '#ffca79d1', 1.6 * k)
    c.setLineDash([])
    for (let j = 0; j < 4; j++) {
      c.rotate(tau / 4)
      circle(c, spacing, pale, 2.6 * k, -0.13, 0.13)
    }
  }
  c.scale(k, k)
  // A departing flight can sit directly over its runway. Suppress just the
  // centre of the beacon, leaving the locator and field name in view.
  if (p.originCode && !p.to) circle(c, 17, ink)
  if (p.warning || p.low || (p.ready && !p.cleared)) {
    circle(c, 21 + 2 * Math.cos(t * 4), pale, 2)
  }
  c.rotate(p.angle)
  const piston = /^(DC-[3467]|L-1|CV-)/.test(p.type)
  const body = piston ? prop : airliner
  c.lineWidth = 5
  c.strokeStyle = ink
  c.stroke(body)
  c.fillStyle = p.originCode ? ink : selected ? '#fff0c8' : amber
  c.strokeStyle = selected ? pale : amber
  c.lineWidth = 1.6
  c.shadowBlur = selected ? 10 : 5
  c.shadowColor = '#ff8c20'
  c.fill(body)
  c.stroke(body)
  if (piston) {
    c.fillStyle = selected ? pale : amber
    for (const y of [-11, -6, 6, 11]) c.fillRect(-1, y - 1, 8, 2)
  }
  c.restore()
}

function intersects(a, b, pad = 0) {
  return Math.abs(a.x - b.x) < a.w + b.w + pad && Math.abs(a.y - b.y) < a.h + b.h + pad
}

const corners = [
  [1, -1],
  [-1, -1],
  [1, 1],
  [-1, 1],
]
const sides = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]

// Place labels in world coordinates. Keep the previous bearing while it
// fits to prevent the data blocks flickering between equivalent positions.
function place(chart, origin, id, rows, gap, port = false) {
  const { k, occupied, bounds, previous } = chart
  const old = previous?.get(id)
  const w = Math.max(...rows.map(([text, size]) => String(text).length * size * 0.302 + 5)) * k
  const h = (rows.reduce((n, [, size]) => n + size + 2, 0) / 2 + 2) * k
  const canFit = (box) =>
    Math.abs(box.x - 500) + w < bounds.w &&
    Math.abs(box.y - 350) + h < bounds.h &&
    !occupied.some((q) => intersects(box, q, 2 * k))
  const trial = (x, y, index) => {
    const test = { x, y, w, h, index }
    return canFit(test) ? test : null
  }
  const candidates = port ? [sides[2], sides[3], sides[0], sides[1], ...corners] : [...corners, ...sides]
  const at = (index) => {
    const [dx, dy] = candidates[index]
    const offset = gap * (dx && dy ? 0.78 : 1)
    return trial(origin.x + dx * (offset + w), origin.y + dy * (offset + h), index)
  }
  const clear = (box) => box && (port || !chart.guidance.some((q) => intersects(box, q)))
  let best = old?.index >= 0 ? at(old.index) : null
  if (!clear(best))
    for (let i = 0; i < candidates.length; i++) {
      const option = at(i)
      if (clear(option)) {
        best = option
        break
      }
      if (!best) best = option
    }
  // Stacked arrivals may have no local free space. Expand into nearby lanes
  // and draw a leader, keeping the label clear of every aircraft and runway.
  if (!best && !port) {
    let nearest = Infinity
    for (let y = 350 - bounds.h + h + 1; y < 350 + bounds.h - h; y += 14 * k) {
      for (let x = 500 - bounds.w + w + 1; x < 500 + bounds.w - w; x += 16 * k) {
        const cost = Math.hypot(x - origin.x, y - origin.y)
        if (cost >= nearest) continue
        const box = trial(x, y, -1)
        if (box) {
          nearest = cost
          best = box
        }
      }
    }
  }
  if (!best) return false
  const result = { ...best, rows, origin, [port ? 'port' : 'flight']: id }
  occupied.push(result)
  chart.labels.set(id, result)
  return true
}

function leader(c, box, k) {
  if (box.port) return
  const { x, y, w, h, origin } = box
  const end = {
    x: Math.min(x + w, Math.max(x - w, origin.x)),
    y: Math.min(y + h, Math.max(y - h, origin.y)),
  }
  const start = (19 * k) / distance(origin, end)
  if (start >= 1) return
  stroke(
    c,
    {
      x: origin.x + (end.x - origin.x) * start,
      y: origin.y + (end.y - origin.y) * start,
    },
    end,
    '#ffb061af',
    1.35 * k,
  )
}

function caption(c, box, k, selected) {
  const { x, y, w, h, rows } = box
  c.save()
  c.translate(x, y)
  c.fillStyle = box.port ? '#1b100bbc' : '#140d08e8'
  c.fillRect(-w, -h, 2 * w, 2 * h)
  c.scale(k, k)
  if (selected) {
    c.shadowColor = '#ff7d1a'
    c.shadowBlur = 6
    c.fillStyle = pale
    c.fillRect(-w / k, 2 - h / k, 2, (2 * h) / k - 4)
  }
  let top = 2 - h / k
  for (const [text, size, color] of rows) {
    type(c, text, size, color, 0, top + size / 2 + 1)
    top += size + 2
  }
  c.restore()
}

function flightRows(p, selected, compact, path) {
  const color = selected ? pale : amber
  const level = Math.round(p.alt)
  const altitude =
    level === p.target ? level + ' FT' : (level || 'GND') + (level < p.target ? ' ↑ ' : ' ↓ ') + p.target
  const phase = p.cleared
    ? p.originCode
      ? 'TRANSFER'
      : 'CLEARED'
    : p.ready
      ? p.originCode
        ? 'HANDOFF'
        : 'FINAL'
      : p.originCode
        ? 'DEP'
        : 'ARR'
  const seconds = Math.ceil(eta(p, path))
  let status = phase + '  ' + seconds + 's'
  if (p.manualHold || p.holding) status = 'HOLD'
  if (p.low) status = 'FUEL ' + Math.ceil(p.fuel) + 's'
  if (p.warning) status = '! ' + p.warning.toUpperCase()
  const urgent = p.warning || p.low || (p.ready && !p.cleared)
  return [
    [p.id + ' › ' + (p.to || p.dest), selected ? 20 : 18, color],
    [altitude, 16, color],
    [p.type + ' ' + p.knots + ' KT', compact ? 16 : 15, selected ? amber : '#eb9951'],
    [status, 16, urgent ? pale : color],
  ]
}

// The small perpendicular marks on the active line are game seconds of
// travel, not a fixed geographic scale. Runway wait time is shown separately.
function routeTime(c, chart, p, route) {
  if (!p || p.manualHold || p.holding || !p.speed) return
  let last = p,
    t = 0,
    tick = 3
  const k = chart.k
  for (const next of route) {
    const d = distance(last, next)
    if (!d) continue
    const dx = (next.x - last.x) / d,
      dy = (next.y - last.y) / d
    while (tick <= t + d / p.speed) {
      const length = (tick - t) * p.speed
      const x = last.x + dx * length,
        y = last.y + dy * length
      const mark = { x, y, w: 7 * k, h: 7 * k }
      if (!chart.occupied.some((q) => intersects(mark, q))) {
        stroke(
          c,
          { x: x - dy * 5 * k, y: y + dx * 5 * k },
          { x: x + dy * 5 * k, y: y - dx * 5 * k },
          pale,
          2 * k,
        )
        const label = { x: x - dy * 18 * k, y: y + dx * 18 * k, w: 15 * k, h: 8 * k }
        if (
          Math.abs(label.y - 350) + label.h < chart.bounds.h &&
          Math.abs(label.x - 500) + label.w < chart.bounds.w &&
          !chart.occupied.some((q) => intersects(label, q))
        ) {
          c.fillStyle = '#1b100bec'
          c.fillRect(label.x - label.w, label.y - label.h, 2 * label.w, 2 * label.h)
          type(c, tick + 's', 13 * k, amber, label.x, label.y)
          chart.occupied.push(label)
        }
      }
      tick += 3
    }
    t += d / p.speed
    last = next
  }
}

export function drawCivil(c, view, game, current, via, tip, time, clash, storms) {
  const { shift, state } = game
  const k = Math.max(view.k, Math.min(1.86, 0.7 / Math.min(view.sx, view.sy)))
  const compact = view.sx < 0.62
  const path =
    current &&
    (via.length || tip || !current.to ? [...via, ...(tip ? [tip] : []), ports[current.dest]] : current.route)
  const chart = {
    k,
    previous: view.civil?.labels,
    labels: new Map(),
    bounds: { w: 500 + view.dx / view.sx - 10 * k, h: 350 + view.dy / view.sy - 37 * k },
    occupied: [],
    hits: [],
    guidance: [],
  }
  const reserve = (point, w, h = w) => chart.occupied.push({ x: point.x, y: point.y, w: w * k, h: h * k })
  c.save()
  for (const s of storms) reserve(s, 43, 15)
  if (clash) reserve(clash, 21)
  if (tip) reserve(tip, 10)
  for (const p of state.active) {
    reserve(p, p === current ? Math.max(20, (spacing / k) * 0.75) : 21)
    chart.hits.push({ flight: p.id, x: p.x, y: p.y, radius: 33 * k })
  }
  for (const [code, port] of Object.entries(ports)) {
    reserve(port, 22)
    chart.hits.push({ port: code, x: port.x, y: port.y, radius: 36 * k })
  }
  for (const [code, port] of Object.entries(ports)) {
    const focus = (current?.to || current?.dest) === code
    const busy = delay(shift, state, code)
    beacon(c, port, code, focus, busy, k, time)
    const first = [code, focus ? 22 : 19, focus ? pale : amber]
    const detail = [busy ? 'HOLD ' + Math.ceil(busy) + 's' : port.city.toUpperCase(), 14, focus ? amber : dim]
    const nearPlane = current && distance(current, port) < spacing
    const gap = nearPlane ? spacing + 6 * k : 25 * k
    if (
      (compact && !focus && state.active.length > 4) ||
      !place(chart, port, code, [first, detail], gap, true)
    ) {
      if (!place(chart, port, code, [first], gap, true)) place(chart, port, code, [first], gap + 30 * k, true)
    }
  }
  if (current) {
    let start = current
    for (const end of path) {
      const count = Math.ceil(distance(start, end) / (24 * k))
      for (let i = 1; i < count; i++)
        chart.guidance.push({
          x: start.x + ((end.x - start.x) * i) / count,
          y: start.y + ((end.y - start.y) * i) / count,
          w: 8 * k,
          h: 8 * k,
        })
      start = end
    }
  }
  const priority = (p) => (p === current ? 3 : p.warning || p.low ? 2 : p.ready ? 1 : 0)
  const ordered = [...state.active].sort((a, b) => priority(b) - priority(a))
  for (const p of ordered) {
    const rows = flightRows(
      p,
      p === current,
      compact,
      p === current ? path : p.to ? p.route : [ports[p.dest]],
    )
    const gap = p === current ? spacing + 8 * k : 32 * k
    if (place(chart, p, p.id, rows, gap)) continue
    if (place(chart, p, p.id, [rows[0], rows[1], rows[3]], gap)) continue
    place(chart, p, p.id, [rows[0]], gap)
  }
  routeTime(c, chart, current, path)
  for (const box of chart.labels.values()) leader(c, box, k)
  for (const p of ordered.reverse()) aircraft(c, p, p === current, k, time)
  for (const box of chart.labels.values()) caption(c, box, k, box.flight === current?.id && !!current)
  // Outcomes should never conceal a nearby flight or a runway countdown.
  for (const effect of state.effects) {
    if (!effect.text) continue
    const age = state.time - effect.at
    const w = (effect.text.length * 5.4 + 5) * k,
      h = 12 * k
    for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1], ...corners]) {
      const x = effect.x + dx * (w + 32 * k),
        y = effect.y + dy * (h + 32 * k)
      const box = { x, y, w, h }
      if (
        Math.abs(x - 500) + w >= chart.bounds.w ||
        Math.abs(y - 350) + h >= chart.bounds.h ||
        chart.occupied.some((q) => intersects(box, q))
      )
        continue
      chart.occupied.push(box)
      c.save()
      c.globalAlpha = Math.max(0, Math.min(1, 2.5 - age))
      c.fillStyle = pale
      c.fillRect(x - w, y - h, 2 * w, 2 * h)
      type(c, effect.text, 17 * k, ink, x, y)
      c.restore()
      break
    }
  }
  c.restore()
  return { labels: chart.labels, hits: chart.hits }
}

export function pickCivil(chart, pt, kind) {
  for (const box of chart.labels.values()) {
    if (Math.abs(pt.x - box.x) <= box.w && Math.abs(pt.y - box.y) <= box.h) return box[kind]
  }
  let best,
    nearest = Infinity
  for (const hit of chart.hits) {
    const d = distance(pt, hit)
    if (hit[kind] && d < nearest && d < hit.radius) {
      nearest = d
      best = hit[kind]
    }
  }
  return best
}
