import { ports } from './shifts.js'
import { eta, pathFor } from './control.js'

// Seconds from now. Each interval ends just before the next slot can start.
// Include only the selected hypothetical route and flights already released.
export function slots(game, candidate, via = []) {
  const { state: s, shift: m } = game
  const lanes = Object.fromEntries(Object.keys(ports).map((code) => [code, []]))
  for (const [code, t] of Object.entries(s.busy)) {
    if (t > s.time + 1e-8) lanes[code].push({ at: 0, end: t - s.time, kind: 'busy', name: 'Busy' })
  }
  for (const c of m.closures) {
    if (c.until <= s.time) continue
    lanes[c.port].push({
      at: Math.max(0, c.at - s.time),
      end: c.until - s.time,
      kind: 'closed',
      name: 'Closed',
    })
  }
  for (const p of s.active) {
    const draft = candidate === p && (!p.to || via.length)
    if (!draft && (!p.to || p.manualHold)) continue
    if (p.originCode && p.to) continue
    const at = p.originCode ? 0 : eta(p, draft ? pathFor(p, via) : p.route)
    const slot = { at, end: at + 5, name: p.id, kind: draft ? 'draft' : p.cleared ? 'cleared' : 'pending' }
    const lane = lanes[p.originCode || p.dest]
    for (const other of lane) {
      if (other.at < slot.end - 1e-8 && other.end > slot.at + 1e-8) {
        if (other.kind === 'closed' && slot.at < other.at) continue
        slot.conflict = true
        if (!['closed', 'busy'].includes(other.kind)) other.conflict = true
      }
    }
    lane.push(slot)
  }
  for (const lane of Object.values(lanes)) lane.sort((a, b) => a.at - b.at)
  return lanes
}

export function timeline(game, candidate, via) {
  const lanes = slots(game, candidate, via)
  const scale = '<div class="ruler"><span>Now</span><span>+10</span><span>+20</span><span>+30s</span></div>'
  const rows = Object.entries(lanes)
    .map(([code, blocks]) => {
      const bars = blocks
        .filter((b) => b.at < 30)
        .map((b) => {
          const start = (b.at / 30) * 100,
            width = ((Math.min(b.end, 30) - b.at) / 30) * 100
          const style = 'left:' + start.toFixed(2) + '%;width:' + width.toFixed(2) + '%'
          return (
            '<i class="slot ' +
            b.kind +
            (b.conflict ? ' overlap' : '') +
            '" style="' +
            style +
            '" title="' +
            b.name +
            ' in ' +
            Math.ceil(b.at) +
            's">' +
            (width >= 14 ? b.name : '') +
            '</i>'
          )
        })
        .join('')
      return '<div class="runway"><b>' + code + '</b><div>' + bars + '</div></div>'
    })
    .join('')
  return '<div class="timeline"><div class="rulerTitle">Runways</div>' + scale + rows + '</div>'
}
