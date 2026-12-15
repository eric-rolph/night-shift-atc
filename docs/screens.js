import { ports } from './shifts.js'
import { timeline } from './runways.js'
import { delay } from './engine.js'
import { roster, dailyWatch } from './schedule.js'
import { icon } from './art.js'
import { grade, eta } from './control.js'

export const pad = (n, d = 2) => String(n).padStart(d, '0')
export const number = (n) => n.toLocaleString('en-US')
export const sequence = (s) => roster.findIndex((m) => s.id === m.id)
export function clock(shift, t) {
  const [h, m] = shift.time.split(':').map(Number)
  const n = h * 3600 + m * 60 + Math.floor(t)
  return [Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60].map((v) => pad(v)).join(':')
}
export const stars = (n) =>
  '<span class="stars" aria-label="' +
  n +
  ' stars">' +
  [1, 2, 3].map((k) => '<i class="' + (k <= n ? 'earned' : '') + '">' + icon('medal') + '</i>').join('') +
  '</span>'
export const btn = (act, text, main = false, value = '') =>
  '<button class="' +
  (main ? 'primary' : 'secondary') +
  '" data-act="' +
  act +
  '" data-value="' +
  value +
  '">' +
  text +
  '</button>'
export const actions = (...buttons) => '<div class="actions split">' + buttons.join('') + '</div>'
export const ticket = (name, value, bad = false) =>
  '<div class="ticket"><span>' +
  name +
  '</span><b class="' +
  (bad ? 'lost' : '') +
  '">' +
  value +
  '</b></div>'
export const record = (stats, m) => stats[m.id] || { stars: 0, score: 0 }
export const title = (m) =>
  sequence(m) < 0
    ? m.date
      ? 'Daily · ' + m.date
      : 'Custom · ' + m.seed
    : 'Watch ' + pad(sequence(m) + 1) + ' · Dec ' + m.date.slice(-2)
export function rank(stats) {
  const n = roster.reduce((sum, m) => sum + record(stats, m).stars, 0)
  const grades = [
    [0, 'Trainee'],
    [2, 'Assistant controller'],
    [5, 'Controller'],
    [9, 'Senior controller'],
    [14, 'Watch supervisor'],
    [18, 'Chief controller'],
    [21, 'Boston legend'],
  ]
  const at = grades.findLastIndex(([v]) => n >= v)
  return { n, name: grades[at][1], next: grades[at + 1]?.[1], left: grades[at + 1]?.[0] - n }
}
export function rosterPage(stats) {
  const badge = rank(stats)
  return (
    '<p class="medal">' +
    badge.name +
    ' · ' +
    badge.n +
    ' / 21 stars' +
    (badge.next ? '<br>' + badge.left + ' more for ' + badge.next : '') +
    '</p>' +
    roster
      .map(
        (m, i) =>
          '<button class="shiftRow" data-act="brief" data-value="' +
          i +
          '"><span>' +
          pad(i + 1) +
          '</span><span>' +
          m.name +
          '<small>Dec ' +
          m.date.slice(-2) +
          ' · ' +
          m.flights.length +
          ' flights' +
          (stats[m.id] ? ' · ' + number(stats[m.id].score) + ' pts' : '') +
          '</small></span>' +
          stars(record(stats, m).stars) +
          '</button>',
      )
      .join('') +
    '<p class="fine">Play in any order. Best scores and stars are saved in this browser.</p>'
  )
}

export function briefing(m, stats) {
  const best = record(stats, m)
  return (
    '<p>' +
    m.brief +
    '</p><p class="medal">' +
    m.lesson +
    '</p>' +
    ticket('Start time', m.time) +
    ticket('Handle at least', m.goal + ' of ' + m.flights.length) +
    (m.minClean
      ? ticket('Including clean flights', m.minClean) +
        '<p class="fine">A clean flight avoids storms, close passes and missed clearances.</p>'
      : '') +
    ticket('Departures', m.flights.filter((f) => f.originCode).length) +
    ticket('Weather', m.storms.length ? 'Storm cells · ' + m.storms.length : 'Clear scope') +
    m.closures
      .map((c) => ticket(c.port + ' · ' + c.reason, clock(m, c.at) + ' – ' + clock(m, c.until), true))
      .join('') +
    (best.score ? ticket('Best', number(best.score) + ' pts') : '') +
    actions(btn('begin', 'Take the desk', true))
  )
}
function option(name, label, values, selected) {
  return (
    '<div class="pair"><label for="' +
    name +
    '">' +
    label +
    '</label><select id="' +
    name +
    '">' +
    values
      .map(
        ([k, v]) => '<option value="' + k + '" ' + (k === selected ? 'selected' : '') + '>' + v + '</option>',
      )
      .join('') +
    '</select></div>'
  )
}
export function customPage(stats, form) {
  const daily = dailyWatch()
  const count = [5, 8, 12, 16].map((n) => [n, n + ' flights'])
  return (
    '<button class="shiftRow" data-act="daily"><span>' +
    icon('calendar') +
    '</span><span>Daily watch<small>' +
    daily.date +
    ' · 10 flights</small></span>' +
    stars(record(stats, daily).stars) +
    '</button><h3>Build a watch</h3>' +
    option('size', 'Traffic', count, form.count) +
    option(
      'interval',
      'Pace',
      [
        [14, 'Leisurely'],
        [10, 'Standard'],
        [6, 'Rush hour'],
      ],
      form.spacing,
    ) +
    option(
      'conditions',
      'Conditions',
      [
        [0, 'Clear'],
        [1, 'Storms'],
        [2, 'Storms + plow'],
      ],
      form.weather,
    ) +
    '<div class="pair"><label for="seed">Schedule no.</label><input id="seed" type="number" inputmode="numeric" min="1" max="999999" value="' +
    form.seed +
    '"></div>' +
    '<p class="fine">Use the same settings and schedule number to replay the same traffic.</p>' +
    actions(btn('deal', 'Review schedule', true))
  )
}

export function fieldBoard(game, p, via) {
  const { shift: m, state: s } = game
  return (
    '<p>' +
    m.lesson +
    '</p>' +
    timeline(game, p, via) +
    '<p class="fine">Each bar reserves five seconds. Amber previews your order. Green means cleared. Red shows overlapping requests or a closed field.</p><h3>Runway board</h3>' +
    Object.entries(ports)
      .map(([id, a]) => {
        const wait = delay(m, s, id)
        const inbound = s.active
          .filter((f) => f.to === id && !f.originCode && !f.manualHold)
          .sort((a, b) => eta(a) - eta(b))
        return ticket(
          id + ' · ' + a.city,
          wait
            ? 'Busy ' + Math.ceil(wait) + 's'
            : inbound.length
              ? inbound.map((f) => f.id + ' ' + Math.ceil(eta(f)) + 's').join(' / ')
              : 'Open',
          !!wait,
        )
      })
      .join('') +
    m.closures
      .filter((c) => s.time < c.until)
      .map((c) => ticket(c.port + ' · ' + c.reason, clock(m, c.at) + ' – ' + clock(m, c.until), true))
      .join('') +
    '<h3>Scheduled calls</h3>' +
    (m.flights
      .slice(s.next)
      .map((f) =>
        ticket(
          clock(m, f.at) + ' · ' + f.id,
          (f.originCode || 'Arr') + ' → ' + f.dest + ' · ' + number(f.required) + ' ft',
        ),
      )
      .join('') || '<p>All crews have called in.</p>') +
    actions(btn('close', 'Back to the scope', true))
  )
}
export function handbook() {
  return (
    '<p>Bring arrivals to their fields and send departures to the next controller. The first route starts the clock. Opening this manual or the runway board freezes play.</p>' +
    '<h3>01 &nbsp; Choose a strip</h3><p>Blue strips are arrivals. Red strips are departures. The top line gives the call sign, height in feet and time left to fuel reserve. A crew at reserve diverts out of your sector.</p>' +
    '<h3>02 &nbsp; Give the flight a route</h3><p>Set the highlighted altitude and send the flight direct. For a detour, tap turns on the map or draw a path, then tap the destination or send the route. Directions can change in flight. A new route replaces the old clearance.</p>' +
    '<h3>03 &nbsp; Answer the final call</h3><p>When a plane is at the requested altitude with eight seconds or less to go, <b>clear it to land</b> or <b>hand it off</b>. A missed call, wrong level or busy runway sends the plane around again. Departures use the runway when released and leave at their handoff level.</p>' +
    '<h3>04 &nbsp; Make room</h3><p>Adjust speed or hold to give the runway five seconds between uses. Tap the runway board under the strips to see field closures and upcoming flights. Change altitude or draw around an X to prevent a close pass. Storms triple fuel use. A hold keeps burning fuel and cancels clearance.</p>' +
    '<h3>Earn your wings</h3><p>One star for meeting the handled and clean targets. Two for serving every flight with at least the handled target number clean. Three for an entirely clean watch. Avoid storms, close passes and missed calls. Clean streaks and fuel left add points.</p>' +
    '<h3>Keyboard</h3><p>1–9 select a strip. A / S / D / F set 3 / 6 / 9 / 12 thousand feet. Z / C / V set speed. H holds or resumes. Arrows and Enter add turns. Backspace undoes. E sends the current command. R rewinds. X changes time. Space pauses. M mutes. ? opens this guide.</p>' +
    '<p class="fine">This fictional civil ATC game compresses time, geography, flight behavior, communications and spacing. It is designed for entertainment only.</p>' +
    actions(btn('close', 'Got it', true))
  )
}
export function report(game, stats, promoted) {
  const { shift: m, state: s } = game,
    r = grade(m, s),
    i = sequence(m)
  const reasons = {
    Thunderstorm: 'Draw a route around the shaded cells. Check the forecast before sending.',
    'Close pass': 'Keep one aircraft higher at a crossing. Descend once the paths separate.',
    'Runway busy': 'Slow the second arrival to leave five seconds after the first.',
    'No clearance': 'Select the green strip and answer the last call before the aircraft arrives.',
    'Wrong height': 'Issue the requested level earlier. Watch the actual height catch up.',
    'Held too long': 'Release the hold as soon as a gap opens.',
    Unanswered: 'Choose the waiting strips first. Try half speed with X.',
    'Fuel reserve': 'Watch the reserve clock and shorten the route.',
  }
  const reason = s.log.find((p) => !p.clean)?.reason
  const next = i >= 0 && i < roster.length - 1 && r.passed
  return (
    '<div class="award">' +
    number(s.score) +
    ' pts' +
    stars(r.stars) +
    '</div>' +
    (promoted ? '<p class="medal">Promoted to ' + rank(stats).name + '</p>' : '') +
    '<p>' +
    (r.passed
      ? m.ending
      : 'Your relief takes the next watch. You needed ' +
        m.goal +
        ' flights' +
        (m.minClean ? ', including ' + m.minClean + ' clean' : '') +
        ' to pass.') +
    '</p>' +
    ticket('Handled', r.served + ' / ' + m.flights.length, r.served < m.goal) +
    ticket('Clean flights', r.clean + ' / ' + m.flights.length, r.clean < m.minClean) +
    ticket('People through', number(r.people)) +
    (reason ? '<p><b>' + reason + '</b> · ' + reasons[reason] + '</p>' : '') +
    '<details><summary>Flight log</summary>' +
    s.log
      .map((p) =>
        ticket(
          p.id + ' · ' + p.dest,
          p.success
            ? (p.reason || (p.originCode ? 'Handed off' : 'Landed')) + ' +' + p.points
            : 'Diverted · ' + p.reason,
          !p.clean,
        ),
      )
      .join('') +
    '</details>' +
    actions(
      next ? btn('brief', 'Next watch', true, i + 1) : btn('retry', 'Fly it again', true),
      next ? btn('retry', 'Retry') : btn(i < 0 ? 'custom' : 'roster', i < 0 ? 'New schedule' : 'Duty roster'),
      btn('menu', 'Main menu'),
    )
  )
}
