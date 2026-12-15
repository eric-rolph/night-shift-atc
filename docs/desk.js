import { shifts, ports, daily, overtime, bonuses } from './shifts.js'
import { distance, Watch, forecast, results, traffic } from './engine.js'
import { Scope } from './scope.js'
import { decorate, icon, rain, reduce } from './art.js'
import { Sound } from './sound.js'

const $ = (id) => document.getElementById(id)
const action = (id) => document.querySelector('[data-action="' + id + '"]')
const pad = (n, width = 2) => String(n).padStart(width, '0')
const html = (el, value) => {
  if (el.dataset.last !== value) {
    el.innerHTML = value
    el.dataset.last = value
  }
}
const write = (el, value) => {
  if (el.textContent !== String(value)) el.textContent = value
}
const sound = new Sound(),
  chart = new Scope($('map')),
  panel = $('panel')
const keys = { JFK: 'J', BOS: 'B', BGR: 'G', YHZ: 'Y' }
const storeKey = 'sage.night.1'
let saved = { records: {}, audio: true }
try {
  const data = JSON.parse(localStorage.getItem(storeKey))
  if (data?.records && typeof data.records === 'object') saved = data
} catch {}
function persist() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(saved))
  } catch {}
}
const idOf = (shift) => shift.date || String(shifts.indexOf(shift))
const best = (shift) => saved.records[idOf(shift)] || { score: 0, stars: 0 }
const nextShift = () => shifts.find((shift) => !best(shift).stars) || shifts[0]
const stars = (n) =>
  '<span class="stars" aria-label="' +
  n +
  ' stars">' +
  [1, 2, 3].map((j) => '<i class="' + (n >= j ? 'earned' : '') + '">' + icon('medal') + '</i>').join('') +
  '</span>'

let game = null,
  selected = null,
  via = [],
  tip = null,
  drag = null,
  started = false,
  speed = 1
let panelName = '',
  previousPanel = '',
  lastRadio = null,
  feedbackTimer,
  lastFrame = performance.now(),
  lastUi = 0
let pendingDaily,
  conflict = null,
  preview = null,
  slowUntil = 0,
  previousPair = ''
const current = () => game?.state.active.find((p) => p.id === selected)
const plotting = () => via.length && conflict?.ids.includes(selected)
const playing = () => game && !panel.open && !game.state.done
const danger = () => game?.state.active.reduce((n, p) => Math.max(n, p.warning ? 1 : 1 - p.fuel / 10), 0) || 0
const sync = () => sound.sync({ enabled: saved.audio, playing: Boolean(playing()), danger: danger() })

function audioButtons() {
  for (const b of document.querySelectorAll('[data-action="sound"]')) {
    b.innerHTML = icon(saved.audio ? 'speaker' : 'mute')
    const text = saved.audio ? 'Mute audio' : 'Enable audio'
    b.title = text + ' (M)'
    b.setAttribute('aria-label', text)
  }
  sync()
}
function home() {
  game = null
  dismiss()
  $('title').hidden = false
  $('desk').hidden = true
  write(
    action('start').querySelector('span'),
    shifts.every((s) => best(s).stars) ? 'Overtime' : nextShift() === shifts[0] ? 'Start shift' : 'Continue',
  )
  clearDrawing()
}
function feedback(text) {
  clearTimeout(feedbackTimer)
  write($('feedback'), text)
  $('feedback').hidden = false
  feedbackTimer = setTimeout(() => ($('feedback').hidden = true), 1800)
}
function clearDrawing() {
  via = []
  tip = null
  drag = null
  preview = null
}
function pick(id, manual = false) {
  clearDrawing()
  selected = id
  if (manual) sound.cue('select')
  lastUi = 0
}
function start(shift) {
  game = new Watch(shift)
  conflict = null
  slowUntil = 0
  previousPair = ''
  speed = 1
  started = false
  lastRadio = null
  $('feedback').hidden = true
  $('title').hidden = true
  $('desk').hidden = false
  $('flights').replaceChildren()
  $('watchNo').textContent = shift.wave
    ? 'Wave ' + pad(shift.wave)
    : shift.date || 'Shift ' + pad(shifts.indexOf(shift) + 1)
  $('watchName').textContent = shift.name
  $('homeGoal').hidden = !shift.minHome
  pick(game.state.active[0].id)
  dismiss()
  chart.resize()
  window.scrollTo(0, 0)
  sound.cue('start')
  update()
}
function route(to) {
  const p = current()
  if (!playing() || !p) return
  if (!game.assign(selected, via, to)) return
  started = true
  pick(game.state.active.find((f) => !f.to)?.id || null)
  update()
}
function rewind() {
  if (!game?.rewind()) return
  conflict = null
  slowUntil = 0
  previousPair = ''
  dismiss()
  speed = 1
  started = game.state.time > 0
  pick((game.state.active.find((f) => !f.to) || game.state.active[0])?.id)
  feedback('REWOUND  /  ' + game.tapes + ' LEFT')
  if (!reduce.matches)
    $('map').animate(
      [
        { filter: 'brightness(1.8) contrast(1.3)', transform: 'translateY(-1%)' },
        { filter: 'brightness(.75)', transform: 'translateY(1%)' },
        { filter: 'brightness(1.4)', transform: 'translateY(-0.5%)' },
        { filter: 'none', transform: 'none' },
      ],
      { duration: 430 },
    )
  update()
}
function dismiss() {
  if (panel.open) panel.close()
  panelName = ''
  lastFrame = performance.now()
  sync()
}
function sheet(name, overline, title, content, closable = true) {
  drag = null
  tip = null
  previousPanel = panelName
  panelName = name
  panel.innerHTML =
    (closable
      ? '<button data-action="close" class="close" aria-label="Close">' + icon('close') + '</button>'
      : '') +
    '<label>' +
    overline +
    '</label><h2 id="panelTitle">' +
    title +
    '</h2>' +
    content
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  panel.querySelector('.primary, .shiftRow')?.focus({ preventScroll: true })
  sync()
}
function button(a, text, primary = false) {
  return (
    '<button data-action="' +
    a +
    '" class="' +
    (primary ? 'primary' : 'secondary') +
    '">' +
    text +
    '</button>'
  )
}
const actions = (...buttons) => '<div class="actions">' + buttons.join('') + '</div>'
function choose() {
  sheet(
    'shifts',
    'Boston Center  /  1963',
    'Shift select',
    shifts
      .map((shift, i) => {
        const r = best(shift)
        return `<button class="shiftRow" data-shift="${i}"><span>${pad(i + 1)}</span>
      <span>${shift.name}<small>${shift.time} · ${shift.flights.length} flights${r.score ? ' · ' + Number(r.score) + ' pts' : ''}</small></span>
      ${stars(r.stars)}</button>`
      })
      .join('') +
      '<button class="shiftRow overtime" data-action="overtime"><span>∞</span><span>Overtime<small>Endless waves · Best ' +
      Number(saved.endless || 0) +
      ' pts</small></span></button>',
  )
}
function overtimeBrief() {
  sheet(
    'overtime',
    'Endless mode',
    'Overtime',
    '<p>How long can you keep the airspace open? Each wave brings a new storm front and less time between calls.</p>' +
      '<p>Lose <b>three flights</b> across the entire run or miss a wave’s requested-field target and the watch ends. Pick a bonus after each wave.</p>' +
      '<div class="award">Best ' +
      Number(saved.endless || 0) +
      ' pts</div>' +
      actions(button('run', 'Begin wave 1', true)),
  )
}
function waveReport(r, canRecover) {
  const { shift, state: s } = game
  const bank = shift.bank + s.score
  const people = shift.people + r.people
  const losses = shift.losses + shift.flights.length - r.landed
  const high = bank > (saved.endless || 0)
  if (high) {
    saved.endless = bank
    persist()
  }
  const choices = Object.entries(bonuses)
    .map(
      ([k, [name, description]]) =>
        '<button class="shiftRow" data-bonus="' +
        k +
        '"><span>' +
        name +
        '<small>' +
        description +
        '</small></span></button>',
    )
    .join('')
  const reason =
    losses >= 3 ? 'Three flights lost.' : 'You needed ' + shift.minHome + ' at their requested fields.'
  sheet(
    'end',
    'Overtime  /  Wave ' + shift.wave,
    r.won ? 'Wave clear' : 'Watch over',
    '<div class="award">' +
      bank +
      ' pts' +
      (high ? ' · New best' : '') +
      '</div>' +
      '<p><b>' +
      people +
      ' people safe</b> · ' +
      losses +
      ' of 3 flights lost</p>' +
      (r.won
        ? '<p>Choose a bonus for wave ' + (shift.wave + 1) + '. It lasts for one wave.</p>' + choices
        : '<p>' + reason + '</p>') +
      actions(
        r.won ? '' : button('run', 'New run', true),
        canRecover ? button('rewind', 'Rewind last 8 seconds') : '',
        button('menu', 'Main menu'),
      ),
    false,
  )
  sound.cue(r.won ? 'win' : 'fail')
}
function nextWave(bonus) {
  const { shift, state: s } = game,
    r = results(shift, s)
  start(
    overtime(
      {
        wave: shift.wave,
        bank: shift.bank + s.score,
        people: shift.people + r.people,
        losses: shift.losses + shift.flights.length - r.landed,
      },
      bonus,
    ),
  )
}
function dailyBrief() {
  pendingDaily = daily()
  const r = best(pendingDaily)
  sheet(
    'daily',
    pendingDaily.date + '  /  UTC',
    'Daily challenge',
    '<p>' +
      pendingDaily.brief +
      '</p><p>Save <b>10 of 12</b> flights. At least <b>4</b> must reach their requested field. Save all twelve without storm or traffic incidents for three stars.</p>' +
      '<div class="award">Best ' +
      Number(r.score) +
      stars(r.stars) +
      '</div>' +
      actions(button('deal', 'Start challenge', true)),
  )
}
function goal(shift) {
  return (
    'Save ' +
    shift.goal +
    ' of ' +
    shift.flights.length +
    (shift.minHome ? ' · ' + shift.minHome + ' at requested fields' : ' flights')
  )
}
function pause() {
  if (!playing()) return
  const shift = game.shift
  sheet(
    'pause',
    shift.name,
    'Paused',
    '<p>' +
      shift.brief +
      '</p><p><b>' +
      goal(shift) +
      '</b></p>' +
      actions(
        button('close', 'Resume', true),
        button('guide', 'How to play'),
        shift.wave ? button('run', 'New run') : button('retry', 'Restart shift'),
        button('menu', 'Main menu'),
      ),
  )
}
function guide() {
  sheet(
    'guide',
    'Operator handbook',
    'How to play',
    `<p><b>1 &nbsp; Pick a flight.</b> Tap a plane or its strip. The brackets show your selection. Its requested airport pulses.</p>
    <p><b>2 &nbsp; Plot a route.</b> Tap a runway for a direct flight. Tap empty space first to add turns, or drag a path from the plane to a runway. Tap the plane again to start over.</p>
    <p><b>3 &nbsp; Watch the fuel.</b> The clock starts with your first route. Drawing slows time. Each airport button estimates arrival time or warns of trouble. Divert to another airport if needed.</p>
    <p>Storms burn fuel 4.5× faster. An X warns of a crossing. Reroute either flight or both crews lose 4 seconds. Runways take 4 seconds to clear. A number in the circle means a wait.</p>
    <p><b>Rewind</b> restores up to eight seconds, twice a shift. Earn one star for meeting the goal, two for saving everyone, three for a clean run to every requested field. Daily runs allow clean diversions.</p>
    <p class="fine"><kbd>1–9</kbd> Select &nbsp; <kbd>J B G Y</kbd> Airports &nbsp; <kbd>Esc</kbd> Clear<br>
    <kbd>Arrows</kbd> Adjust a turn &nbsp; <kbd>Enter</kbd> Set it<br>
    <kbd>R</kbd> Rewind &nbsp; <kbd>X</kbd> Speed &nbsp; <kbd>Space</kbd> Pause<br>
    <kbd>M</kbd> Sound &nbsp; <kbd>F</kbd> Full screen &nbsp; <kbd>?</kbd> Help</p>
    <p class="fine">A fictional civil rescue watch inspired by the AN/FSQ-7 SAGE console.</p>` +
      actions(button('close', game ? 'Back' : 'Got it', true)),
  )
}
function closePanel() {
  if (panelName === 'end') return
  if (panelName === 'guide' && previousPanel === 'pause') {
    dismiss()
    pause()
    return
  }
  dismiss()
}
function debrief() {
  const { shift, state: s } = game,
    i = shifts.indexOf(shift),
    r = results(shift, s)
  const canRecover =
    game.tapes &&
    s.time - game.history[0].time >= 0.5 &&
    (s.log.slice(game.history[0].log.length).some((f) => !f.port || f.port !== f.dest) ||
      s.incidents > game.history[0].incidents)
  if (shift.wave) return waveReport(r, canRecover)
  const record = best(shift),
    high = s.score > record.score
  saved.records[idOf(shift)] = {
    score: Math.max(s.score, record.score),
    stars: Math.max(r.stars, record.stars),
  }
  persist()
  const next = r.won && i >= 0 && i < shifts.length - 1
  const ending = r.won && i === shifts.length - 1
  const lost = s.log.filter((f) => !f.port)
  let summary = shift.ending
  if (lost.length) {
    const f = lost[0]
    const tip =
      f.reason === 'Storm'
        ? 'Add a turn outside the storm before choosing a runway.'
        : f.reason === 'Runway delay'
          ? 'A holding flight still burns fuel. Send it to an open field.'
          : 'When fuel runs low, divert to the closest clear runway.'
    summary = 'Contact lost with ' + lost.map((f) => f.id).join(', ') + '. ' + tip
  } else if (!r.won)
    summary =
      'Everyone is safe, but ' +
      shift.minHome +
      ' flights needed to reach their requested field. Try routing around the storm.'
  else if (ending && s.log.find((f) => f.id === 'ME09')?.port === 'BOS')
    summary += ' June leaves two coffees at the desk. One is for you.'
  if (r.stars === 2)
    summary +=
      ' For the third star, ' +
      (s.incidents ? 'avoid storms and close passes.' : 'reach every requested field.')
  const items = s.log
    .map(
      (f) =>
        `<div class="ticket"><span>${f.id}</span><span>${f.port ? (f.port === f.dest ? 'Landed ' : 'Diverted ') + f.port : f.reason}</span><b class="${f.port ? '' : 'lost'}">${f.port ? '+' + f.points : 'Lost'}</b></div>`,
    )
    .join('')
  sheet(
    'end',
    shift.name + '  /  ' + (high ? 'Personal best' : 'Shift report'),
    !r.won ? 'Shift failed' : ending ? 'Daybreak' : 'Shift complete',
    `<div class="award">${pad(s.score, 6)} pts${stars(r.stars)}</div>
     <p><b>${r.people} people safe</b> on ${r.landed} of ${shift.flights.length} flights. ${r.home} reached their requested field.</p>
     <p>${summary}</p><div class="records">${items}</div>` +
      actions(
        next ? button('next', 'Next shift', true) : ending ? button('overtime', 'Overtime', true) : '',
        button('retry', 'Replay shift', !next && !ending),
        canRecover && r.stars < 3 ? button('rewind', 'Rewind last 8 seconds') : '',
        button('menu', 'Main menu'),
      ),
    false,
  )
  sound.cue(lost.length ? 'fail' : r.won ? 'win' : 'radio')
}
function flightStrips(s) {
  const container = $('flights')
  for (const b of [...container.children]) if (!s.active.some((p) => p.id === b.dataset.flight)) b.remove()
  for (const [index, p] of s.active.entries()) {
    let b = container.querySelector('[data-flight="' + p.id + '"]')
    if (!b) {
      b = document.createElement('button')
      b.dataset.flight = p.id
      container.append(b)
    }
    const crossing = conflict?.ids.includes(p.id)
    const danger = p.low || p.warning || crossing
    const state =
      p.warning ||
      (crossing
        ? 'Crossing in ' + Math.ceil(conflict.seconds) + 's'
        : p.to
          ? p.to === p.dest
            ? 'En route'
            : 'Diverted to ' + p.to
          : 'Awaiting route')
    const seconds = Math.max(0, Math.ceil(p.fuel))
    b.className = 'strip' + (danger ? ' alert' : '')
    html(
      b,
      `<em>${index + 1}</em><strong>${p.id} ${icon('arrow')} ${p.dest}</strong>
      <span class="timer">${seconds}s</span><small>${state}</small><small>${p.souls} aboard</small>
      <span class="bar" style="width:${Math.round((100 * seconds) / p.tank)}%"></span>`,
    )
    if (b.getAttribute('aria-pressed') !== String(selected === p.id)) {
      b.setAttribute('aria-pressed', selected === p.id)
      if (selected === p.id) {
        container.scrollLeft = Math.max(0, b.offsetLeft - container.offsetLeft - 12)
        container.scrollTop = Math.max(0, b.offsetTop - container.offsetTop - 12)
      }
    }
  }
}

function update() {
  const { shift, state: s } = game
  if (!current() && !drag) pick(s.active.find((f) => !f.to)?.id || null)
  for (const cue of game.events) {
    sound.cue(cue)
    if (cue === 'spawn' && s.time > 0) sound.cue('radio')
  }
  game.events.length = 0
  const p = current(),
    r = results(shift, s)
  conflict = traffic(s)
  preview = p && (!p.to || via.length) ? traffic(s, p, [...via, ports[p.dest]], 12) : null
  const pair = conflict?.ids.join('/') || ''
  if (pair && previousPair !== pair) {
    slowUntil = s.time + 1.2
    sound.cue('warning')
  }
  previousPair = pair
  if (!pair) slowUntil = 0
  sync()
  const progress = (n, goal) => (n >= goal ? n + ' ✓' : n + '/' + goal)
  write($('count'), progress(r.landed, shift.goal))
  write($('homeCount'), progress(r.home, shift.minHome))
  write($('score'), pad(s.score + (shift.bank || 0), 6))
  const elapsed = Math.floor(s.time)
  write(
    $('clock'),
    shift.time.slice(0, 3) +
      pad(Number(shift.time.slice(-2)) + Math.floor(elapsed / 60)) +
      ':' +
      pad(elapsed % 60),
  )
  write(
    $('status'),
    !started
      ? 'STANDBY'
      : drag || via.length || tip
        ? 'PLOTTING  ¼×'
        : slowUntil > s.time
          ? 'TRAFFIC  ½×'
          : s.chain > 1
            ? 'CLEAN ×' + s.chain
            : 'ON AIR',
  )
  const next = shift.flights[s.next]
  write($('next'), next ? 'NEXT IN ' + Math.ceil(next.at - s.time) + 's' : 'FINAL WAVE')
  write($('total'), s.active.length + ' active')
  write($('rate'), speed + '×')
  write($('tapes'), shift.bonus === 'risk' ? 'Off' : game.tapes + '/2')
  action('rewind').disabled = !game.tapes || s.time - game.history[0].time < 0.5
  action('speed').disabled = !started
  $('undo').hidden = !via.length || Boolean(drag)
  flightStrips(s)
  const incoming = shift.flights.slice(s.next, s.next + 2)
  $('incoming').hidden = !incoming.length || s.active.length >= 3
  html(
    $('incoming'),
    '<label>Inbound</label>' +
      incoming
        .map(
          (f) => '<div><span>' + f.id + ' → ' + f.dest + '</span> in ' + Math.ceil(f.at - s.time) + 's</div>',
        )
        .join(''),
  )
  if (lastRadio !== s.radio[0]) {
    lastRadio = s.radio[0]
    $('radio').innerHTML = s.radio
      .map(({ id, text }, index) => {
        const portrait =
          ports[id] || id === 'Tower'
            ? 3
            : id.startsWith('ME')
              ? 1
              : id.startsWith('OA') || id.startsWith('TA')
                ? 0
                : 2
        return (
          '<p>' +
          (index ? '' : '<i class="face face' + portrait + '"></i>') +
          '<strong>' +
          id +
          '</strong>' +
          text +
          '</p>'
        )
      })
      .join('')
    $('radio').scrollTop = 0
  }
  let note = goal(shift),
    warn = false,
    prompt = 'Select a flight on the map or a strip to change its route.'
  if (!s.active.length) prompt = 'Sector clear. Waiting for the next call.'
  if (shift.minHome && started)
    note = r.home + ' / ' + shift.minHome + ' at requested fields · ' + r.people + ' people safe'
  if (!shift.minHome && started) note = r.people + ' people safe · ' + r.home + ' at requested fields'
  if (shift.wave && started)
    note =
      shift.losses +
      s.log.length -
      r.landed +
      '/3 lost · ' +
      (shift.bonus ? bonuses[shift.bonus][0] : 'Overtime')
  const alert = s.active.find((f) => f.warning || f.low)
  if (alert) {
    warn = true
    note =
      alert.id +
      ' · ' +
      (alert.warning === 'Traffic'
        ? 'Too close. Separate flights.'
        : alert.inStorm
          ? 'In storm. Reroute now.'
          : alert.low
            ? 'Low fuel. Divert if needed.'
            : alert.warning)
  }
  for (const [code, port] of Object.entries(ports)) {
    const b = $('port' + code)
    b.disabled = !p
    const plan = p && forecast(shift, s, p, [...via, port], code)
    const cross = code === p?.dest && preview
    const risk = plan && (plan.remaining <= 0 || plan.storm || cross)
    const status = !plan
      ? ''
      : plan.remaining <= 0
        ? 'No fuel'
        : plan.storm
          ? 'Storm'
          : cross
            ? 'Traffic'
            : plan.wait
              ? 'Hold'
              : Math.ceil(plan.seconds) + 's'
    b.className = (code === p?.dest ? 'wanted ' : '') + (risk ? 'risk' : '')
    b.title =
      port.city +
      ' (' +
      keys[code] +
      ')' +
      (plan
        ? ' · ' + Math.ceil(plan.seconds) + 's to land · ' + Math.floor(plan.remaining) + 's fuel left'
        : '')
    html(b, code + '<small>' + status + '</small>')
    if (p?.dest === code) {
      prompt =
        !started && !via.length
          ? 'Tap ' + code + ' on the map to guide ' + p.id + ' to ' + port.city + '.'
          : via.length
            ? 'Turn set. Add another or tap a runway to finish.'
            : p.to
              ? 'Plot a new route for ' + p.id + ' or pick another flight.'
              : 'Guide ' + p.id + ' to ' + port.city + ' (' + code + '). Tap the map to add turns.'
      if (risk && !p.to && (plan.storm || plan.remaining <= 0)) {
        prompt = plan.storm
          ? 'Tap around the storm, then tap ' + code + '.'
          : 'Short on fuel for ' + code + '. Try a closer field.'
        warn = true
        note = plan.storm ? 'Storm on path · 4.5× fuel burn' : 'Insufficient fuel · Divert ' + p.id
      }
    }
  }
  if (plotting() && !preview) {
    note = 'New path clear of traffic · Tap ' + p.dest + ' to send'
    warn = false
  } else if (conflict || preview) {
    warn = true
    const clash = conflict || preview
    note = clash.ids.join(' + ') + ' · Crossing in ' + Math.ceil(clash.seconds) + 's'
    if (preview && !conflict) prompt = 'Traffic ahead. Add a turn to keep the paths apart.'
    if (conflict && !p) prompt = 'Pick either flight. Plot a turn clear of the X, then tap its runway.'
  }
  if (p && Object.values(ports).every((port) => distance(p, port) / p.speed >= p.fuel))
    prompt = game.tapes
      ? 'No field within reach. Rewind now.'
      : 'No field within reach. Help the other crews.'
  write($('prompt'), prompt)
  write($('advice'), started ? note : goal(shift))
  $('advice').classList.toggle('warn', started && warn)
}

function fullScreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  else document.documentElement.requestFullscreen?.().catch(() => {})
}
function toggleAudio() {
  saved.audio = !saved.audio
  audioButtons()
  persist()
  sound.cue('click')
}
function pace() {
  if (started && playing()) {
    speed = speed === 1 ? 2 : 1
    update()
  }
}
const handlers = {
  sound: toggleAudio,
  fullscreen: fullScreen,
  guide,
  shifts: choose,
  close: closePanel,
  pause,
  menu: home,
  rewind,
  speed: pace,
  start: () => (shifts.every((s) => best(s).stars) ? overtimeBrief() : start(nextShift())),
  daily: dailyBrief,
  deal: () => start(pendingDaily),
  overtime: overtimeBrief,
  run: () => start(overtime()),
  retry: () => start(game.shift),
  next: () => start(shifts[shifts.indexOf(game.shift) + 1]),
  undo: () => {
    via.pop()
    tip = null
    update()
  },
}
document.addEventListener('click', (event) => {
  const b = event.target.closest('button')
  if (!b || b.disabled) return
  sound.unlock()
  const { action, shift, flight, port } = b.dataset
  if (action !== 'sound') sound.cue('click')
  if (action) handlers[action]()
  if (b.dataset.bonus) nextWave(b.dataset.bonus)
  if (shift !== undefined) start(shifts[Number(shift)])
  if (flight) pick(flight, true)
  if (port) route(port)
})
document.addEventListener('fullscreenchange', () => {
  const b = action('fullscreen')
  b.innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand')
  b.title = document.fullscreenElement ? 'Exit full screen (F)' : 'Full screen (F)'
  b.setAttribute('aria-label', b.title)
})
panel.addEventListener('cancel', (e) => {
  e.preventDefault()
  closePanel()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing() && started) pause()
})
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || (e.repeat && !e.key.startsWith('Arrow'))) return
  const key = e.key.toLowerCase()
  sound.unlock()
  if (key === 'm') toggleAudio()
  if (key === 'f') fullScreen()
  if (panel.open) {
    if (key === ' ' && panelName === 'pause') {
      e.preventDefault()
      dismiss()
    }
    return
  }
  if (key === '?') return guide()
  if (!game) {
    if (key === 'enter' && document.activeElement === document.body) handlers.start()
    return
  }
  if (key.startsWith('arrow') && current() && !drag) {
    e.preventDefault()
    const a = via.at(-1) || current(),
      b = ports[current().dest]
    if (!tip) tip = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const step = e.shiftKey ? 8 : 28
    tip.x = Math.min(976, Math.max(24, tip.x + step * ((key === 'arrowright') - (key === 'arrowleft'))))
    tip.y = Math.min(676, Math.max(24, tip.y + step * ((key === 'arrowdown') - (key === 'arrowup'))))
    return
  }
  if (key === 'enter' && tip && !drag) {
    e.preventDefault()
    via.push(tip)
    tip = null
    sound.cue('select')
    update()
    return
  }
  if (key === ' ') {
    e.preventDefault()
    pause()
  }
  if (key === 'escape') {
    if (via.length || drag || tip) {
      clearDrawing()
      sound.cue('clear')
    } else pause()
  }
  if (key === 'backspace') {
    e.preventDefault()
    via.pop()
    tip = null
  }
  if (key === 'r') rewind()
  if (key === 'x') pace()
  const p = game.state.active[Number(key) - 1]
  if (p) pick(p.id, true)
  const dest = Object.keys(keys).find((id) => keys[id] === key.toUpperCase())
  if (dest) route(dest)
})

const map = $('map')
map.addEventListener('pointerdown', (e) => {
  if (!playing() || drag || e.button !== 0) return
  sound.unlock()
  const pt = chart.point(e),
    target = chart.hitPort(pt),
    p = chart.hitPlane(game.state, pt)
  const picked = Boolean(p && (!target || !current()))
  if (picked) pick(p.id, true)
  if (!current()) {
    feedback('Select a flight first')
    return
  }
  map.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, origin: pt, last: pt, moved: false, plane: picked, initial: via.length }
  tip = null
})
map.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return
  const pt = chart.point(e)
  if (distance(pt, drag.origin) > 10) drag.moved = true
  if (!drag.moved) return
  tip = pt
  if (distance(pt, drag.last) > 27 && !chart.hitPort(pt) && via.length < 90) {
    via.push(pt)
    drag.last = pt
  }
})
map.addEventListener('pointerup', (e) => {
  if (!drag || e.pointerId !== drag.id) return
  const pt = chart.point(e),
    target = chart.hitPort(pt),
    was = drag
  drag = null
  tip = null
  if (!current() || !playing()) return
  if (was.plane && !was.moved) return
  if (target) {
    route(target)
    return
  }
  if (!was.moved || distance(was.last, pt) > 10) via.push(pt)
  sound.cue('select')
  update()
})
map.addEventListener('pointercancel', () => {
  if (drag) via.length = drag.initial
  drag = null
  tip = null
})
map.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  clearDrawing()
  sound.cue('clear')
})

let lastRain = 0
function frame(now) {
  const dt = Math.min(0.15, (now - lastFrame) / 1000)
  lastFrame = now
  if (!game && !panel.open && now - lastRain > 40) {
    rain($('rain'), now / 1000)
    lastRain = now
  }
  if (playing()) {
    if (started)
      game.advance(dt * (drag || via.length || tip ? 0.25 : slowUntil > game.state.time ? 0.5 : speed))
    if (now - lastUi >= 90 || game.events.length || game.state.done) {
      update()
      lastUi = now
    }
    chart.paint(game, selected, via, tip, now / 1000, !started, plotting() ? preview : conflict || preview)
    if (game.state.done) debrief()
  }
  requestAnimationFrame(frame)
}

decorate()
if (!document.fullscreenEnabled) action('fullscreen').hidden = true
$('airports').innerHTML = Object.keys(ports)
  .map((k) => '<button id="port' + k + '" data-port="' + k + '"></button>')
  .join('')
audioButtons()
home()
requestAnimationFrame(frame)
