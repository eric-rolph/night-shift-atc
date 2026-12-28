import { Center, canClear, eta, grade, levels, rates, predict, routeInfo, fieldWait } from './control.js'
import { ports } from './shifts.js'
import { distance } from './engine.js'
import { roster, dailyWatch, charter } from './schedule.js'
import { icon, rain, reduce, decorate } from './art.js'
import { Sound } from './sound.js'
import { RadioVoice } from './voices.js'
import { Scope } from './scope.js'
import { timeline } from './runways.js'
import {
  pad,
  number,
  clock,
  sequence,
  rank,
  btn,
  actions,
  ticket,
  title,
  briefing,
  customPage,
  rosterPage,
  fieldBoard,
  handbook,
  report,
} from './screens.js'

const $ = (id) => document.getElementById(id)
const text = (id, s) => {
  const e = $(id)
  if (e.textContent !== String(s)) e.textContent = s
}
const fill = (el, s) => {
  if (el.dataset.html !== s) {
    el.innerHTML = s
    el.dataset.html = s
  }
}
const map = $('map'),
  chart = new Scope(map),
  panel = $('panel')
const sound = new Sound(),
  voices = new RadioVoice(sound)
const storeKey = 'night.atc.1'
let prefs = { sound: true, voices: true, stats: {}, save: null, assist: true },
  volatile = false
try {
  const stored = JSON.parse(localStorage.getItem(storeKey))
  if (stored?.stats) prefs = { ...prefs, ...stored }
} catch {
  volatile = true
}
function store() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(prefs))
  } catch {
    volatile = true
  }
}
let game = null,
  pending = null,
  started = false,
  selected = null,
  via = [],
  drag = null,
  tip = null,
  rate = 1
let conflict = null,
  preview = null,
  slow = 0,
  oldPair = '',
  savedAt = 0,
  lastPaint = 0,
  last = performance.now(),
  lastRain = 0
let dialogName = '',
  timer,
  manualChoice = false
let options = { count: 8, spacing: 10, weather: 1, seed: Math.floor(Math.random() * 999999) + 1 }
let commands = []
const flying = () => game && !game.state.done && !panel.open
const plane = () => game?.state.active.find((p) => p.id === selected)
const speed = () =>
  via.length || tip || drag?.moved
    ? Math.min(0.25, rate)
    : slow > game.state.time
      ? Math.min(0.5, rate)
      : rate
const lead = (list) =>
  list.find((p) => p.ready) || list.find((p) => !p.to) || list.find((p) => !p.cleared) || list[0]
const unlock = () => {
  if (!prefs.sound) return
  sound.unlock()
  if (prefs.voices) voices.unlock()
}
function audio() {
  const danger = game?.state.active.some((p) => p.warning || p.low) ? 1 : conflict ? 0.75 : 0
  sound.sync({ enabled: prefs.sound, playing: Boolean(flying() && started), danger })
  if (!prefs.sound || !prefs.voices || panel.open || !game) voices.stop()
}
function soundButtons() {
  document.querySelectorAll('[data-act=sound]').forEach((b) => {
    b.innerHTML = icon(prefs.sound ? 'speaker' : 'mute')
    b.title = prefs.sound ? 'Mute audio (M)' : 'Enable audio (M)'
    b.setAttribute('aria-label', b.title)
  })
  audio()
}
function feedback(msg) {
  clearTimeout(timer)
  text('feedback', msg)
  $('feedback').hidden = false
  timer = setTimeout(() => ($('feedback').hidden = true), 1800)
}
function erase() {
  via = []
  tip = null
  drag = null
}
function pick(id, manual = false) {
  selected = id
  manualChoice = manual
  erase()
  if (manual) sound.cue('select')
}
function dismiss() {
  panel.close()
  dialogName = ''
  last = performance.now()
  audio()
}
function sheet(name, label, heading, body, closable = true) {
  dialogName = name
  if (drag) via.length = drag.initial
  drag = null
  tip = null
  panel.innerHTML =
    (closable
      ? '<button data-act="close" class="close" aria-label="Close">' + icon('close') + '</button>'
      : '') +
    '<label>' +
    label +
    '</label><h2 id="panelTitle">' +
    heading +
    '</h2>' +
    body
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  panel.querySelector('.primary,.shiftRow')?.focus({ preventScroll: true })
  audio()
}
function closePanel() {
  if (dialogName === 'result') return
  if (game?.state.done) return debrief(false)
  dismiss()
}
function showRoster() {
  sheet('roster', 'Boston Center · December 1963', 'Duty roster', rosterPage(prefs.stats))
}
function custom() {
  sheet('custom', 'Outside the roster', 'Free play & daily', customPage(prefs.stats, options))
}
function brief(m) {
  pending = m
  sheet(
    'brief',
    title(m),
    m.name,
    briefing(m, prefs.stats) +
      (prefs.save ? '<p class="fine">Starting this watch replaces your suspended watch.</p>' : ''),
  )
}
function guide() {
  sheet(
    'guide',
    'Night Shift · Boston Center',
    'Field manual',
    (game ? '<p class="medal">' + game.shift.lesson + '</p>' : '') + handbook(),
  )
}
function pause() {
  if (!flying()) return
  saveGame()
  const m = game.shift
  sheet(
    'pause',
    title(m),
    'Paused',
    '<p>' +
      m.brief +
      '</p><p class="medal">' +
      m.lesson +
      '</p>' +
      ticket('Flights needed', m.goal + ' of ' + m.flights.length) +
      (m.minClean ? ticket('Clean flights needed', m.minClean) : '') +
      '<p class="fine">' +
      (volatile
        ? 'Local storage unavailable. Progress is temporary.'
        : 'The current watch is saved on this device.') +
      '</p>' +
      actions(
        btn('close', 'Resume watch', true),
        btn('board', 'Runway board'),
        btn('guide', 'Field manual'),
        btn('assist', 'Auto slow · ' + (prefs.assist ? 'On' : 'Off')),
        btn('voices', 'Radio voice · ' + (prefs.voices ? 'On' : 'Off')),
        btn('restart', 'Restart watch'),
        btn('menu', 'Main menu'),
      ),
  )
}
function radio() {
  const s = game.state
  sheet(
    'radio',
    'Boston · Voice channel',
    'Radio log',
    s.radio
      .map((r) => '<p><b>' + clock(game.shift, r.at) + ' · ' + r.id + '</b><br>' + r.text + '</p>')
      .join('') +
      actions(
        btn('close', 'Resume', true),
        btn('voices', 'Radio voice · ' + (prefs.voices ? 'On' : 'Off')),
        btn('board', 'Runway board'),
      ),
  )
}
function saveGame() {
  if (!game || game.state.done) return
  const m = game.shift
  prefs.save = {
    id: m.id,
    date: m.date,
    seed: m.seed,
    count: m.count,
    spacing: m.spacing,
    weather: m.weather,
    time: game.state.time,
    tapes: game.tapes,
    selected,
    commands,
    started,
    rate,
  }
  savedAt = game.state.time
  store()
}
function resume() {
  const data = prefs.save
  const m = roster.find((f) => f.id === data.id) || (data.date ? dailyWatch(data.date) : charter(data))
  start(m, data)
}
function home() {
  saveGame()
  game = null
  erase()
  dismiss()
  $('title').hidden = false
  $('desk').hidden = true
  const m = roster.find((f) => !prefs.stats[f.id]?.stars)
  text(
    'startLabel',
    prefs.save ? 'Resume watch' : !m ? 'View career' : m === roster[0] ? 'Start watch' : 'Continue career',
  )
  window.scrollTo(0, 0)
}
function start(m, data) {
  voices.stop()
  game = new Center(m)
  commands = []
  if (data) {
    for (const cmd of data.commands) {
      game.advance(cmd.t - game.state.time)
      game.order(cmd.id, cmd.type, cmd.arg)
      commands.push(cmd)
    }
    game.advance(data.time - game.state.time)
    game.tapes = data.tapes
    game.events = []
  }
  rate = data?.rate || 1
  started = data?.started || false
  pick(data?.selected || lead(game.state.active)?.id)
  oldPair = ''
  slow = 0
  conflict = null
  preview = null
  $('title').hidden = true
  $('desk').hidden = false
  $('feedback').hidden = true
  $('rack').replaceChildren()
  text('watchNo', title(m))
  text('watchName', m.name)
  dismiss()
  chart.resize()
  window.scrollTo(0, 0)
  sound.cue('start')
  saveGame()
  update()
  draw(last)
}
function debrief(first = true) {
  const m = game.shift,
    s = game.state,
    r = grade(m, s),
    stats = prefs.stats,
    old = rank(stats).name
  if (first) {
    const prev = stats[m.id]
    stats[m.id] = { score: Math.max(s.score, prev?.score || 0), stars: Math.max(r.stars, prev?.stars || 0) }
    prefs.save = null
    store()
    sound.cue(r.passed ? 'win' : 'fail')
  }
  const won = roster.every((f) => stats[f.id]?.stars)
  const heading = !r.passed
    ? 'Watch incomplete'
    : won && sequence(m) === roster.length - 1
      ? 'Roster complete'
      : r.stars === 3
        ? 'Perfect watch'
        : 'Watch complete'
  sheet(
    'result',
    m.name + ' · ' + clock(m, s.time),
    heading,
    report(game, stats, old !== rank(stats).name),
    false,
  )
}
function rewind() {
  if (!game?.rewind()) return
  const s = game.state
  commands = commands.filter((c) => c.t < s.time - 1e-8)
  voices.stop()
  started = s.time > 0
  rate = 1
  slow = 0
  oldPair = ''
  pick(lead(s.active)?.id)
  if (panel.open) dismiss()
  feedback('TAPE REWOUND  /  ' + game.tapes + ' LEFT')
  if (!reduce.matches)
    map.animate([{ filter: 'brightness(1.8)' }, { filter: 'brightness(.65)' }, { filter: 'none' }], {
      duration: 430,
    })
  saveGame()
  update()
}
function transmit(type, arg) {
  const p = plane()
  if (!p || !flying()) return
  if (!game.order(p.id, type, arg)) {
    if (type === 'route') feedback('Runway occupied · stand by')
    return
  }
  commands.push({ t: game.state.time, id: p.id, type, arg })
  if (type === 'route') {
    started = true
    erase()
    manualChoice = false
  }
  if (type === 'hold') erase()
  if (type === 'clear') {
    const other = lead(game.state.active.filter((f) => f !== p && !f.cleared))
    pick(other?.id || p.id)
  }
  update()
  saveGame()
}
function send() {
  const p = plane()
  if (!p || $('send').disabled) return
  if (via.length || !p.to) transmit('route', via)
  else if (p.manualHold) transmit('hold')
  else if (canClear(p)) transmit('clear')
}
function click(act, value) {
  switch (act) {
    case 'start': {
      if (prefs.save) return resume()
      const m = roster.find((f) => !prefs.stats[f.id]?.stars)
      if (!m) return showRoster()
      return m === roster[0] ? start(m) : brief(m)
    }
    case 'roster':
      return showRoster()
    case 'brief':
      return brief(roster[Number(value)])
    case 'daily':
      return brief(dailyWatch())
    case 'custom':
      return custom()
    case 'deal':
      options = {
        count: Number($('size').value),
        spacing: Number($('interval').value),
        weather: Number($('conditions').value),
        seed: Math.max(1, Math.min(999999, Math.trunc(Number($('seed').value) || 1))),
      }
      return brief(charter(options))
    case 'begin':
      return start(pending)
    case 'menu':
      return home()
    case 'rescue':
      location.href = './rescue.html'
      break
    case 'restart':
      return sheet(
        'restart',
        game.shift.name,
        'Restart watch?',
        '<p>This resets this watch to its first call. Career scores stay on file.</p>' +
          actions(btn('retry', 'Restart', true), btn('close', 'Cancel')),
      )
    case 'retry':
      return start(game.shift)
    case 'close':
      return closePanel()
    case 'pause':
      return pause()
    case 'tune':
      return radio()
    case 'board':
      return sheet(
        'board',
        game.shift.name,
        clock(game.shift, game.state.time),
        fieldBoard(game, plane(), via),
      )
    case 'guide':
      return guide()
    case 'sound':
      prefs.sound = !prefs.sound
      unlock()
      store()
      return soundButtons()
    case 'voices':
    case 'assist':
      prefs[act] = !prefs[act]
      if (!prefs.assist) slow = 0
      if (act === 'voices' && prefs.voices) prefs.sound = true
      unlock()
      store()
      soundButtons()
      if (dialogName === 'radio') return radio()
      dismiss()
      return pause()
    case 'full':
      return document.fullscreenElement
        ? document.exitFullscreen().catch(() => {})
        : document.documentElement.requestFullscreen?.().catch(() => {})
    case 'flight':
      pick(value, true)
      return update()
    case 'level':
    case 'speed':
      return transmit(act, Number(value))
    case 'hold':
      return transmit('hold')
    case 'send':
      return send()
    case 'undo':
      via.pop()
      tip = null
      return update()
    case 'rewind':
      return rewind()
    case 'time':
      rate = rate === 1 ? 2 : rate === 2 ? 0.5 : 1
      slow = 0
      update()
      saveGame()
  }
}

function strips(s) {
  const rack = $('rack')
  for (const b of [...rack.children]) if (!s.active.some((p) => p.id === b.dataset.value)) b.remove()
  if (!s.active.length) {
    if (!rack.children.length) rack.innerHTML = '<p>Sector clear. Stand by for the next crew.</p>'
    return
  }
  s.active.forEach((p, i) => {
    let b = rack.querySelector('[data-value="' + p.id + '"]')
    if (!b) {
      b = document.createElement('button')
      b.dataset.act = 'flight'
      b.dataset.value = p.id
      rack.append(b)
    }
    const cross = conflict?.ids.includes(p.id)
    const trouble = p.warning || cross || p.low
    const ready = p.ready
    const remaining = Math.max(0, Math.ceil(p.fuel))
    const status =
      p.warning ||
      (cross
        ? 'Crossing ' + Math.ceil(conflict.seconds) + 's'
        : p.manualHold
          ? 'Holding'
          : !p.to
            ? p.originCode
              ? 'At ' + p.originCode
              : 'Await route'
            : ready
              ? p.originCode
                ? 'Hand off'
                : 'Clear to land'
              : p.cleared
                ? p.originCode
                  ? 'Handoff ✓'
                  : 'Cleared ✓'
                : p.alt !== p.target
                  ? p.alt < p.target
                    ? 'Climbing'
                    : 'Descending'
                  : 'En route')
    const highlighted = selected === p.id
    b.className = 'slip' + (p.originCode ? ' out' : '') + (trouble ? ' urgent' : '')
    const altitude = p.alt ? number(Math.round(p.alt / 100) * 100) + ' ft' : 'Ground'
    fill(
      b,
      '<span><b>' +
        p.id +
        '<i>' +
        (p.originCode ? 'DEP' : 'ARR') +
        '</i></b><small>' +
        p.type +
        ' → ' +
        p.dest +
        '</small></span>' +
        '<span>' +
        altitude +
        '<small class="' +
        (p.warning || cross ? 'issue' : ready ? 'request' : '') +
        '">' +
        status +
        '</small></span>' +
        '<span>' +
        remaining +
        's<small>' +
        p.knots +
        ' kt</small></span><i class="flag" style="transform:scaleX(' +
        Math.min(1, remaining / p.tank).toFixed(2) +
        ')"></i>',
    )
    if (b.getAttribute('aria-pressed') !== String(highlighted)) {
      b.setAttribute('aria-pressed', highlighted)
      if (highlighted) {
        const a = b.getBoundingClientRect(),
          c = rack.getBoundingClientRect()
        if (a.left < c.left || a.right > c.right) rack.scrollLeft += a.left - c.left - 9
        if (a.top < c.top || a.bottom > c.bottom) rack.scrollTop += a.top - c.top - 9
      }
    }
  })
}
function consoleKeys(p, s, m) {
  const disabled = !p
  const send = $('send'),
    hold = $('hold')
  for (const b of $('alt').children) {
    const value = Number(b.dataset.value)
    b.setAttribute('aria-pressed', value === p?.target)
    b.classList.toggle('goal', p?.required === value)
    b.disabled = disabled
  }
  for (const [i, b] of [...$('pace').children].entries()) {
    b.setAttribute('aria-pressed', rates[i] === p?.rate)
    b.disabled = disabled
    text('spd' + i, p ? Math.round(p.base * rates[i]) : '—')
  }
  hold.disabled = !p?.to
  hold.classList.toggle('held', Boolean(p?.manualHold))
  text('hold', p?.manualHold ? 'End hold' : 'Hold')
  send.disabled = true
  send.classList.remove('confirm')
  $('hint').className = ''
  text(
    'callsign',
    p ? p.id + '  /  ' + (p.originCode ? p.originCode : 'Arr') + '  →  ' + p.dest : 'Clearances',
  )
  text('model', p ? p.souls + ' aboard · ' + Math.ceil(p.fuel) + 's fuel' : 'No selection')
  text('need', p ? (p.originCode ? 'Handoff ' : 'Final ') + number(p.required) + ' ft' : '—')
  if (!p) {
    text('timing', '—')
    text('send', 'Stand by')
    return text('hint', 'Sector clear. Waiting for the next call.')
  }
  const info = routeInfo(m, s, p, via)
  const time = Math.ceil(info.seconds)
  const tag = p.originCode ? 'Hand off' : 'Clear to land'
  const level = number(p.required) + ' ft'
  const wait = p.originCode && !p.to && fieldWait(m, s, p)
  const plot = via.length || !p.to
  const cross = plot ? preview : conflict?.ids.includes(p.id) && conflict
  const actionable = canClear(p)
  let hint = '',
    kind = ''
  text('timing', p.manualHold && !via.length ? 'Holding' : p.dest + ' in ' + time + 's')
  if (plot) {
    send.disabled = Boolean(wait)
    text(
      'send',
      wait
        ? 'Busy · ' + Math.ceil(wait) + 's'
        : (p.originCode && !p.to ? 'Release' : via.length ? 'Send route' : 'Direct') + ' → ' + p.dest,
    )
    hint =
      p.target !== p.required
        ? 'Select ' +
          level +
          ', then ' +
          (p.originCode && !p.to ? 'release ' + p.id : 'send ' + p.id + ' to ' + p.dest) +
          '.'
        : 'Send ' + p.id + ' to ' + ports[p.dest].city + '. Tap the scope to add turns.'
    if (via.length) hint = 'Route set. Add turns or send the new course to ' + p.dest + '.'
    if (wait) hint = p.originCode + ' is occupied. Release when the runway clears.'
  } else if (p.manualHold) {
    text('send', 'Resume route')
    send.disabled = false
    hint = 'Holding at ' + number(Math.round(p.alt)) + ' ft. Resume before fuel runs low.'
  } else if (p.cleared) {
    text('send', p.originCode ? 'Handed off ✓' : 'Cleared ✓')
    hint =
      p.id +
      ' is cleared. ' +
      (s.active.some((f) => f !== p && !f.cleared)
        ? 'Select another flight strip.'
        : 'Stand by for the next call.')
  } else if (actionable) {
    text('send', tag + ' · ' + time + 's')
    send.disabled = false
    send.classList.add('confirm')
    hint = p.originCode
      ? 'Transfer ' + p.id + ' to the next controller before it reaches ' + p.dest + '.'
      : 'Confirm landing before ' + p.id + ' reaches ' + p.dest + '.'
    kind = 'good'
  } else {
    text(
      'send',
      p.target !== p.required
        ? 'Need ' + level
        : p.alt !== p.required
          ? p.target > p.alt
            ? 'Climbing'
            : 'Descending'
          : 'Call in ' + Math.ceil(info.seconds - 8) + 's',
    )
    hint =
      p.target !== p.required
        ? 'Assign ' + level + ' before ' + p.dest + '. Allow time for the level change.'
        : p.alt !== p.required
          ? 'Watch the altitude. ' + tag + ' at ' + level + ' in the last 8 seconds.'
          : tag + ' when ' + p.id + ' is within 8 seconds of ' + p.dest + '.'
  }
  if (!p.manualHold || via.length) {
    if (info.other) {
      hint = info.other + ' also needs ' + p.dest + '. Change speed to open a 5s gap.'
      kind = 'warn'
    }
    if (info.wait && !wait) {
      hint = 'Runway will be busy. Slow down or hold for ' + Math.ceil(info.wait) + 's.'
      kind = 'warn'
    }
    if (info.storm) {
      hint = 'Storm on course. Tap a turn outside the cell, then send the route.'
      kind = 'warn'
    }
    if (info.burn >= p.fuel) {
      hint = 'Fuel tight. Speed up or draw a shorter course.'
      kind = 'warn'
    }
  }
  if (cross) {
    hint = cross.ids.join(' + ') + ' cross in ' + Math.ceil(cross.seconds) + 's. Change level or add a turn.'
    kind = 'warn'
  } else if (p.warning === 'Traffic') {
    hint = 'Close pass. Change altitude or draw a new course.'
    kind = 'warn'
  }
  const urgent = s.active.find((f) => f !== p && f.ready && eta(f) < 5)
  if (urgent && !via.length && !actionable && !cross) {
    hint =
      urgent.id +
      ' needs ' +
      (urgent.originCode ? 'handoff' : 'landing clearance') +
      ' in ' +
      Math.ceil(eta(urgent)) +
      's. Select its strip.'
    kind = 'warn'
  }
  text('hint', hint)
  $('hint').className = kind
}
function update() {
  const { state: s, shift: m } = game
  if (
    !plane() ||
    (!drag && !manualChoice && !via.length && plane()?.cleared && s.active.some((f) => !f.cleared))
  )
    pick(lead(s.active)?.id)
  for (const e of game.events) {
    sound.cue(e.cue)
    if (e.phrase && prefs.voices && prefs.sound) {
      const speaker = sequence(m) < 0 && /^[A-Z]{2}\d{2}$/.test(e.id) ? 'custom-' + e.id : e.id
      voices.speak(speaker, e.phrase)
    }
    if (prefs.assist && (e.phrase === 'final' || e.phrase === 'handoff' || e.phrase === 'missed'))
      slow = Math.max(slow, s.time + 1.35)
  }
  game.events.length = 0
  const p = plane(),
    r = grade(m, s)
  conflict = predict(s)
  preview = p && (!p.to || via.length) ? predict(s, p, via, 13) : null
  const pair = conflict?.ids.join('/') || ''
  if (pair && pair !== oldPair) {
    if (prefs.assist) slow = Math.max(slow, s.time + 1.3)
    sound.cue('warning')
  }
  oldPair = pair
  text('count', r.served + ' / ' + m.goal)
  text('chain', m.minClean ? r.clean + ' / ' + m.minClean : '×' + s.chain)
  text('score', pad(s.score, 6))
  text('chainLabel', m.minClean ? 'Clean' : 'Streak')
  $('chain').parentElement.classList.toggle('required', !!m.minClean)
  text('clock', clock(m, s.time))
  text('rate', rate + '×')
  text(
    'status',
    !started
      ? 'STANDBY'
      : via.length || drag?.moved || tip
        ? 'PLOTTING ¼×'
        : slow > s.time
          ? 'ASSIST ½×'
          : conflict
            ? 'TRAFFIC'
            : 'ON AIR',
  )
  const next = m.flights[s.next]
  text('next', next ? 'NEXT IN ' + Math.ceil(next.at - s.time) + 's' : 'LAST CALL')
  text('tapes', game.tapes + '/2')
  $('tape').disabled = !game.tapes || s.time - game.history[0].time < 0.5
  text('total', s.active.length + ' active · ' + s.log.length + '/' + m.flights.length + ' done')
  $('undo').hidden = !via.length || !!drag
  strips(s)
  if ($('slots').offsetHeight) fill($('slots'), timeline(game, p, via))
  const forthcoming = m.closures.find((c) => c.until > s.time && c.at < s.time + 16)
  const arrival = next
    ? next.id + ' → ' + next.dest + ' in ' + Math.ceil(next.at - s.time) + 's'
    : 'All flights in'
  const board = forthcoming
    ? forthcoming.port +
      ' ' +
      (forthcoming.at > s.time
        ? 'closes in ' + Math.ceil(forthcoming.at - s.time)
        : 'reopens in ' + Math.ceil(forthcoming.until - s.time)) +
      's'
    : arrival
  fill($('forecast'), '<b>Runway board ↗</b><span>' + board + '</span>')
  const call = s.radio[0]
  if (call) {
    const id = call.id
    text('source', id + '   /   ' + clock(m, call.at) + '   ·   Radio log')
    text('msg', call.text)
    $('portrait').className =
      'face face' + (ports[id] || id === 'Center' ? 3 : id.startsWith('OA') ? 1 : id.startsWith('PM') ? 2 : 0)
  }
  consoleKeys(p, s, m)
  audio()
}
function draw(now) {
  chart.paint(
    game,
    selected,
    via,
    tip,
    now / 1000,
    !started,
    via.length && pinned() ? preview : conflict || preview,
  )
}
function pinned() {
  return conflict?.ids.includes(selected)
}
function frame(now) {
  const dt = Math.min(0.15, (now - last) / 1000)
  last = now
  if (!game && !panel.open && now - lastRain >= 40) {
    rain($('rain'), now / 1000)
    lastRain = now
  }
  if (flying()) {
    if (started) game.advance(dt * speed())
    if (now - lastPaint > 90 || game.events.length || game.state.done) {
      update()
      lastPaint = now
    }
    draw(now)
    if (game.state.done) debrief()
    else if (game.state.time - savedAt >= 3) saveGame()
  }
  requestAnimationFrame(frame)
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]')
  if (!b || b.disabled) return
  unlock()
  const { act, value } = b.dataset
  if (act !== 'sound') sound.cue('click')
  click(act, value)
})
document.addEventListener('fullscreenchange', () => {
  const b = document.querySelector('[data-act=full]')
  b.innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand')
  b.title = document.fullscreenElement ? 'Exit full screen (F)' : 'Full screen (F)'
  b.setAttribute('aria-label', b.title)
})
panel.addEventListener('cancel', (e) => {
  e.preventDefault()
  closePanel()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && flying() && started) pause()
})
window.addEventListener('pagehide', saveGame)
document.addEventListener('keydown', (e) => {
  if (
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.target.closest('select,input') ||
    (e.repeat && !e.key.startsWith('Arrow'))
  )
    return
  const key = e.key.toLowerCase()
  if (key === 'm') return click('sound')
  if (panel.open) {
    if (key === ' ' && dialogName === 'pause') {
      e.preventDefault()
      dismiss()
    }
    return
  }
  unlock()
  if (key === '?') return guide()
  if (!game) {
    if (key === 'f') click('full')
    if (key === 'enter' && document.activeElement === document.body) click('start')
    return
  }
  if (!flying()) return
  if (key === ' ') {
    e.preventDefault()
    pause()
    return
  }
  if (key === 'escape') {
    if (tip || via.length || drag) {
      erase()
      update()
    } else pause()
    return
  }
  if (key === 'r') return rewind()
  if (key === 'x') return click('time')
  if (key === 'h') return transmit('hold')
  if (key === 'e') return send()
  if (key === 'backspace') {
    e.preventDefault()
    return click('undo')
  }
  const index = 'asdf'.indexOf(key),
    pace = 'zcv'.indexOf(key)
  if (index !== -1) return transmit('level', levels[index])
  if (pace !== -1) return transmit('speed', rates[pace])
  const f = game.state.active[Number(key) - 1]
  if (f) return click('flight', f.id)
  const p = plane()
  if (!p || drag) return
  if (key.startsWith('arrow')) {
    e.preventDefault()
    const a = via.at(-1) || p,
      b = ports[p.dest]
    if (!tip) tip = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const step = e.shiftKey ? 8 : 28
    tip.x = Math.min(975, Math.max(25, tip.x + step * ((key === 'arrowright') - (key === 'arrowleft'))))
    tip.y = Math.min(665, Math.max(35, tip.y + step * ((key === 'arrowdown') - (key === 'arrowup'))))
  }
  if (key === 'enter' && tip) {
    e.preventDefault()
    if (via.length < 90) via.push(tip)
    tip = null
    update()
  }
})
function coords(e) {
  const p = chart.point(e)
  return { x: Math.max(0, Math.min(p.x, 1000)), y: Math.max(0, Math.min(p.y, 700)) }
}
map.addEventListener('pointerdown', (e) => {
  if (!flying() || drag || e.button !== 0) return
  unlock()
  const pt = coords(e),
    p = chart.hitPlane(game.state, pt),
    port = chart.hitPort(pt)
  const chosen = p && (!port || port !== plane()?.dest)
  if (chosen) pick(p.id, true)
  if (!plane()) return
  map.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, start: pt, last: pt, moved: false, picked: chosen, initial: via.length }
  tip = null
  update()
})
map.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return
  const pt = coords(e)
  if (distance(pt, drag.start) > 11) drag.moved = true
  if (!drag.moved) return
  tip = pt
  if (distance(pt, drag.last) > 28 && !chart.hitPort(pt) && via.length < 90) {
    via.push(pt)
    drag.last = pt
  }
})
map.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return
  const pt = coords(e),
    target = chart.hitPort(pt),
    was = drag
  drag = null
  tip = null
  const p = plane()
  if (!p || !flying() || (was.picked && !was.moved)) return
  if (target === p.dest) {
    if (p.to && !via.length && canClear(p)) return transmit('clear')
    if (!p.to || via.length || p.manualHold) return transmit('route', via)
    feedback('Already on course to ' + target)
  } else if (target) feedback(p.id + ' is bound for ' + p.dest)
  else if ((!was.moved || distance(was.last, pt) > 12) && via.length < 90) {
    via.push(pt)
    sound.cue('select')
  }
  update()
})
map.addEventListener('pointercancel', () => {
  if (drag) via.length = drag.initial
  drag = null
  tip = null
})
map.addEventListener('contextmenu', (e) => {
  e.preventDefault()
  erase()
  sound.cue('clear')
})
decorate()
$('alt').innerHTML = levels
  .map(
    (n, i) =>
      '<button data-act="level" class="secondary" data-value="' +
      n +
      '" title="Set ' +
      number(n) +
      ' ft (' +
      'ASDF'[i] +
      ')">' +
      number(n) +
      '</button>',
  )
  .join('')
$('pace').innerHTML = rates
  .map(
    (n, i) =>
      '<button data-act="speed" class="secondary" data-value="' +
      n +
      '" title="' +
      ['Slow', 'Cruise', 'Fast'][i] +
      ' (' +
      'ZCV'[i] +
      ')"><b>' +
      ['Slow', 'Cruise', 'Fast'][i] +
      '</b> <small id="spd' +
      i +
      '"></small></button>',
  )
  .join('')
$('hold').classList.add('secondary')
document.querySelector('[data-act=full]').hidden = !document.fullscreenEnabled
soundButtons()
home()
requestAnimationFrame(frame)
