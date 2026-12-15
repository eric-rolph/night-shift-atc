import { drawCoast } from './coast.js'
import { ports } from './shifts.js'
import { distance, weather, delay } from './engine.js'
import { reduce } from './art.js'
import { drawCivil, pickCivil } from './civil.js'

const amber = '#ff9b49',
  bright = '#ffce88',
  dim = '#c67638',
  tau = Math.PI * 2
const jet = new Path2D(
  'M18 0 Q17 -2 12 -2 L5 -2 -3 -14 -6 -14 -3 -2 -12 -1.5 -15 -6 -17 -6 -16 0 -17 6 -15 6 -12 1.5 -3 2 -6 14 -3 14 5 2 12 2 Q17 2 18 0',
)
function line(c, points, color = amber, width = 1, dash = []) {
  c.strokeStyle = color
  c.lineWidth = width
  c.setLineDash(dash)
  c.beginPath()
  for (const p of points) c.lineTo(p.x, p.y)
  c.stroke()
  c.setLineDash([])
}
function ring(c, p, r, color, width = 1, fill = false) {
  c.beginPath()
  c.arc(p.x, p.y, r, 0, tau)
  if (fill) {
    c.fillStyle = color
    c.fill()
  } else {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
}
function label(c, string, x, y, size, color = amber, align = 'center') {
  c.font = '500 ' + size + 'px Mono,monospace'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineWidth = 4
  c.strokeStyle = '#160e08de'
  c.strokeText(string, x, y)
  c.fillStyle = color
  c.fillText(string, x, y)
}
function glow(c, n) {
  c.shadowColor = '#ff7b16'
  c.shadowBlur = n
}

function backdrop(c, w, h) {
  const grad = c.createRadialGradient(500, 350, 80, 500, 350, 720)
  grad.addColorStop(0, '#21170f')
  grad.addColorStop(1, '#0f0b0a')
  c.fillStyle = grad
  c.fillRect(500 - w / 2, 350 - h / 2, w, h)
  c.beginPath()
  for (let x = -500; x < 1500; x += 50) {
    c.moveTo(x, -300)
    c.lineTo(x, 1000)
  }
  for (let y = -300; y < 1000; y += 50) {
    c.moveTo(-500, y)
    c.lineTo(1500, y)
  }
  c.lineWidth = 1
  c.strokeStyle = '#ff984317'
  c.stroke()
  c.save()
  c.beginPath()
  c.rect(0, 0, 1000, 700)
  c.clip()
  drawCoast(c)
  c.restore()
  const center = { x: 500, y: 350 }
  for (let i = 1; i <= 6; i++) ring(c, center, 110 * i, '#ff98432b', 1.3)
  for (let n = 0; n < 120; n++) {
    const a = (n * tau) / 120,
      at = (r) => ({ x: 500 + Math.cos(a) * r, y: 350 + Math.sin(a) * r })
    line(c, [at(n % 10 ? 325 : 310), at(330)], '#ff984349', 1.3)
    if (n % 15 === 0) line(c, [at(0), at(620)], '#ff98432e', 1.2, [3, 7])
  }
  ring(c, center, 4, amber, 1)
  // A light afterimage reaches across the full width of the glass.
  const shade = c.createRadialGradient(500, 350, 300, 500, 350, Math.max(w / 2, 540))
  shade.addColorStop(0, '#110a0500')
  shade.addColorStop(1, '#0b080596')
  c.fillStyle = shade
  c.fillRect(500 - w / 2, 350 - h / 2, w, h)
}

function cell(c, s, t, k) {
  c.save()
  c.translate(s.x, s.y)
  const center = { x: 0, y: 0 }
  ring(c, center, s.r, '#ff732517', 1, true)
  c.save()
  c.beginPath()
  c.arc(0, 0, s.r, 0, tau)
  c.clip()
  for (let a = -s.r * 2; a < s.r * 2; a += 11)
    line(
      c,
      [
        { x: a - s.r, y: s.r },
        { x: a + s.r, y: -s.r },
      ],
      '#ff82265e',
      2,
    )
  for (let i = 0; i < 3; i++) {
    const pts = []
    for (let j = 0; j <= 84; j++) {
      const a = (j * tau) / 84
      const r =
        s.r * (0.87 - i * 0.13 + 0.068 * Math.sin(a * 7 + t * 0.7 + i) + 0.055 * Math.cos(a * 13 - t * 0.4))
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r })
    }
    line(c, pts, '#ff873468', 1.6)
  }
  c.restore()
  c.setLineDash([7, 6])
  ring(c, center, s.r, '#ff994dde', 1.85)
  c.setLineDash([])
  c.save()
  c.rotate(Math.atan2(s.dy, s.dx))
  if (Math.hypot(s.dx, s.dy) > 1.4) {
    c.translate(s.r + 9, 0)
    line(
      c,
      [
        { x: 0, y: -7 },
        { x: 8, y: 0 },
        { x: 0, y: 7 },
      ],
      amber,
      2.5,
    )
  }
  c.restore()
  c.fillStyle = '#251308ea'
  c.fillRect(-42 * k, -14 * k, 84 * k, 28 * k)
  label(c, 'STORM', 0, 0, 17 * k)
  c.restore()
}

function airport(c, code, p, focus, busy, t, k) {
  c.save()
  c.translate(p.x, p.y)
  c.scale(k, k)
  const center = { x: 0, y: 0 },
    color = focus ? bright : amber
  if (focus) {
    const wave = (t % 1.45) / 1.45
    c.globalAlpha = 1 - wave
    ring(c, center, 28 + wave * 26, amber, 2.2)
    c.globalAlpha = 1
    glow(c, 7)
    ring(c, center, 25, bright, 2)
  }
  ring(c, center, 18, '#23160d', 1, true)
  ring(c, center, 18, color, 2.5)
  if (busy) label(c, Math.ceil(busy) + '', 0, 0, 18, color)
  else {
    c.rotate(-0.65)
    c.fillStyle = color
    c.fillRect(-4, -11, 8, 22)
    c.fillStyle = '#23160d'
    for (let y = -9; y < 9; y += 6) c.fillRect(-1, y, 2, 3)
    c.rotate(0.65)
  }
  const y = focus ? 43 : 37
  label(c, code, 0, y, focus ? 23 : 20, color)
  if (busy) label(c, 'HOLD', 0, y + 20, 15)
  c.restore()
}

function aircraft(c, p, selected, t, k, boxes) {
  c.save()
  c.translate(p.x, p.y)
  c.scale(k, k)
  const center = { x: 0, y: 0 }
  const flash = reduce.matches ? 1 : 0.5 + 0.5 * Math.cos((t * tau) / 2.5)
  if (p.warning || p.low) {
    c.setLineDash([4, 5])
    ring(c, center, 33, bright, 2)
    c.setLineDash([])
    label(c, '!', 0, -45, 23, bright)
  }
  if (selected) {
    glow(c, 7)
    for (let i = 0; i < 4; i++) {
      const u = 24 + flash * 3
      line(
        c,
        [
          { x: -u, y: -u + 10 },
          { x: -u, y: -u },
          { x: -u + 10, y: -u },
        ],
        bright,
        2.4,
      )
      c.rotate(tau / 4)
    }
  }
  c.save()
  c.rotate(p.angle)
  c.fillStyle = selected ? '#ffe7ae' : amber
  c.lineWidth = 3
  c.strokeStyle = '#21150d'
  c.stroke(jet)
  glow(c, 4 + flash * 5)
  c.fill(jet)
  c.restore()
  // Keep callsigns away from occupied runways and neighbouring traffic.
  const candidates = [
    [86, 0],
    [-86, 0],
    [0, 60],
    [0, -66],
    [78, -55],
    [-78, -55],
    [78, 55],
    [-78, 55],
  ]
  const cost = ([x, y]) => {
    const cx = p.x + k * x,
      cy = p.y + k * y
    return (
      (cx < 55 * k || cx > 1000 - 55 * k || cy < 55 || cy > 645 ? 10 : 0) +
      boxes.reduce(
        (n, q) => n + (Math.abs(cx - q.x) < (q.w + 50) * k && Math.abs(cy - q.y) < (q.h + 21) * k ? 1 : 0),
        0,
      )
    )
  }
  const [x, y] = candidates.reduce((best, next) => (cost(next) < cost(best) ? next : best))
  boxes.push({ x: p.x + k * x, y: p.y + k * y, w: 50, h: 21, flight: p.id })
  if (y)
    line(
      c,
      [
        { x: x * 0.45, y: y * 0.45 },
        { x: x * 0.8, y: y * 0.64 },
      ],
      dim,
      1.5,
    )
  label(c, p.id, x, y - 8, 20, selected ? bright : amber)
  label(c, '› ' + (p.to || p.dest) + '  ' + Math.max(0, Math.ceil(p.fuel)) + 's', x, y + 14, 15, amber)
  c.restore()
}

export class Scope {
  constructor(el) {
    this.el = el
    this.base = document.createElement('canvas')
    this.resize()
    new ResizeObserver(() => this.resize()).observe(el)
    document.fonts.ready.then(() => this.resize())
  }
  resize() {
    const w = this.el.clientWidth,
      h = this.el.clientHeight
    if (!w || !h) return
    const dpi = Math.min(2, devicePixelRatio)
    this.el.width = this.base.width = Math.round(w * dpi)
    this.el.height = this.base.height = Math.round(h * dpi)
    // Keep the chart circular over ordinary aspect ratios. Compress only the
    // empty margins on very short or narrow glass.
    this.sx = Math.min(w / 1000, h / 625)
    this.sy = Math.min(h / 700, w / 850)
    this.k = Math.max(1, Math.min(1.7, 0.88 / Math.min(this.sx, this.sy)))
    this.dx = (w - this.sx * 1000) / 2
    this.dy = (h - this.sy * 700) / 2
    this.transform = [this.sx * dpi, 0, 0, this.sy * dpi, this.dx * dpi, this.dy * dpi]
    const ctx = this.base.getContext('2d')
    ctx.setTransform(...this.transform)
    backdrop(ctx, w / this.sx, h / this.sy)
  }
  point(ev) {
    const box = this.el.getBoundingClientRect()
    return { x: (ev.clientX - box.left - this.dx) / this.sx, y: (ev.clientY - box.top - this.dy) / this.sy }
  }
  hitPort(pt) {
    if (this.civil) return pickCivil(this.civil, pt, 'port')
    return Object.keys(ports).find(
      (k) =>
        distance(ports[k], pt) < 38 * this.k ||
        distance({ x: ports[k].x, y: ports[k].y + 36 * this.k }, pt) < 31 * this.k,
    )
  }
  hitPlane(s, pt) {
    if (this.civil) {
      const id = pickCivil(this.civil, pt, 'flight')
      return s.active.find((p) => p.id === id)
    }
    const nearest = [...s.active].sort((a, b) => distance(a, pt) - distance(b, pt))
    const hit = this.labels?.find(
      (q) => Math.abs(pt.y - q.y) < 23 * this.k && Math.abs(pt.x - q.x) < 50 * this.k,
    )
    return nearest.find((p) => distance(p, pt) < 35 * this.k) || nearest.find((p) => p.id === hit?.flight)
  }
  paint(game, selected, via, tip, time, ready, clash) {
    const s = game.state,
      k = this.k,
      t = reduce.matches ? 0.3 : time
    const c = this.el.getContext('2d')
    c.resetTransform()
    c.drawImage(this.base, 0, 0)
    c.setTransform(...this.transform)
    c.lineJoin = c.lineCap = 'round'
    c.save()
    c.translate(500, 350)
    c.rotate((t * tau) / 9)
    const sweep = c.createConicGradient(0, 0, 0)
    sweep.addColorStop(0, '#ff8b2600')
    sweep.addColorStop(0.85, '#ff8b2600')
    sweep.addColorStop(1, '#ff8b261f')
    c.fillStyle = sweep
    c.fillRect(-1100, -900, 2200, 1800)
    line(
      c,
      [
        { x: 0, y: 0 },
        { x: 950, y: 0 },
      ],
      '#ffad5a44',
      1.5,
    )
    c.restore()
    const storms = weather(game.shift, s.time)
    for (const w of storms) cell(c, w, t, k)
    const current = s.active.find((p) => p.id === selected)
    const civil = game.shift.atc
    for (const p of s.active) {
      p.trail.forEach((q, i) => ring(c, q, (1 + i * 0.19) * k, '#ffa95e85', 1, true))
      if (p.route.length)
        line(
          c,
          [p, ...p.route],
          p === current ? (via.length ? dim : bright) : civil ? '#ffaf657c' : amber,
          (civil && p !== current ? 1.55 : 2.3) * k,
          [9, 6],
        )
    }
    if (current) {
      const route = [current, ...via]
      if (tip) {
        route.push(tip)
        ring(c, tip, 8 * k, bright, 2.2)
        line(c, [tip, ports[current.dest]], dim, 2 * k, [5, 6])
      } else if (!current.to || via.length) route.push(ports[current.dest])
      if (route.length > 1) line(c, route, tip ? bright : '#ffc782bf', 2 * k, [3, 7])
      for (const pt of via) ring(c, pt, 4 * k, bright, 1, true)
      if (ready && !via.length && !tip && !reduce.matches) {
        const dst = ports[current.dest],
          v = (t % 1.7) / 1.7
        ring(
          c,
          { x: current.x + (dst.x - current.x) * v, y: current.y + (dst.y - current.y) * v },
          5 * k,
          bright,
          1,
          true,
        )
      }
    }
    if (clash) {
      c.save()
      c.translate(clash.x, clash.y)
      c.scale(k, k)
      const center = { x: 0, y: 0 }
      ring(c, center, 17, '#180c04', 1, true)
      ring(c, center, 18 + 3 * Math.sin(t * 5), bright, 2)
      glow(c, 6)
      line(
        c,
        [
          { x: -8, y: -8 },
          { x: 8, y: 8 },
        ],
        bright,
        4,
      )
      line(
        c,
        [
          { x: -8, y: 8 },
          { x: 8, y: -8 },
        ],
        bright,
        4,
      )
      c.restore()
    }
    if (!civil) {
      this.civil = null
      for (const [code, p] of Object.entries(ports))
        airport(c, code, p, current?.dest === code, delay(game.shift, s, code), t, k)
      const boxes = Object.values(ports).map((p) => ({ x: p.x, y: p.y + 12 * k, w: 30, h: 41 }))
      for (const p of s.active) boxes.push({ ...p, w: 28, h: 28 })
      if (clash) boxes.push({ ...clash, w: 22, h: 22 })
      if (current) aircraft(c, current, true, t, k, boxes)
      for (const p of s.active) if (p !== current) aircraft(c, p, false, t, k, boxes)
      this.labels = boxes.filter((q) => q.flight)
    }
    for (const e of s.effects) {
      const age = s.time - e.at
      if (!age) continue
      c.save()
      c.globalAlpha = Math.max(0, 1 - age / 2.5)
      if (!reduce.matches) ring(c, e, (22 + age * 26) * k, amber, 2)
      if (e.text && !civil) label(c, e.text, e.x, e.y - (40 + age * 10) * k, 23 * k, bright)
      c.restore()
    }
    if (civil) this.civil = drawCivil(c, this, game, current, via, tip, t, clash, storms)
  }
}
