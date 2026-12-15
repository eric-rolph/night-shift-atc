import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Center, canClear, eta, fieldWait, grade, predict, routeInfo } from '../docs/control.js'
import { ports } from '../docs/shifts.js'

const { BOS } = ports
// At 200 knots this approach takes five game seconds.
const inbound = {
  id: 'OA17',
  at: 0,
  type: 'CV-440',
  souls: 35,
  tank: 45,
  knots: 200,
  x: BOS.x + 100,
  y: BOS.y,
  dest: 'BOS',
  alt: 3000,
  required: 3000,
}
const outbound = {
  ...inbound,
  id: 'PM11',
  x: BOS.x,
  originCode: 'BOS',
  dest: 'YHZ',
  alt: 0,
  required: 9000,
}
const center = (flights, options = {}) =>
  new Center({ flights, goal: 1, closures: [], storms: [], ...options })

test('rejected instructions leave the flight and runway untouched', () => {
  const game = center([outbound])
  const start = structuredClone(game.state)
  assert.equal(game.order('NONE', 'route'), false)
  assert.equal(game.order(outbound.id, 'route', [{ x: -1, y: 90 }]), false)
  assert.equal(game.order(outbound.id, 'route', [{ x: 86, y: NaN }]), false)
  assert.equal(game.order(outbound.id, 'speed', 3), false)
  assert.equal(game.order(outbound.id, 'level', 4200), false)
  assert.deepEqual(game.state, start)
})

test('clearance requires both final altitude and an eight-second approach', () => {
  const game = center([{ ...inbound, x: BOS.x + 280, alt: 6000 }])
  const [p] = game.state.active
  assert.equal(game.order(p.id, 'clear'), false)
  game.order(p.id, 'route')
  game.order(p.id, 'level', 3000)
  game.advance(4)
  assert.equal(p.alt, 3000)
  assert.ok(eta(p) > 8)
  assert.equal(game.order(p.id, 'clear'), false)
  game.advance(2.5)
  assert.equal(canClear(p), true)
  assert.equal(game.order(p.id, 'clear'), true)
  assert.equal(game.order(p.id, 'clear'), false)
  game.order(p.id, 'level', 6000)
  assert.equal(p.cleared, false)
  game.advance(1)
  assert.equal(game.order(p.id, 'clear'), false)
})

test('a missed clearance sends the flight around and a second approach can recover it', () => {
  const game = center([inbound])
  const [p] = game.state.active
  game.order(p.id, 'route')
  game.advance(5.2)
  assert.equal(p.misses, 1)
  assert.deepEqual(p.errors, ['No clearance'])
  assert.equal(game.state.log.length, 0)
  assert.ok(eta(p) > 8)
  game.advance(4)
  assert.equal(game.order(p.id, 'clear'), true)
  game.advance(9)
  assert.equal(game.state.done, true)
  assert.equal(game.state.log[0].reason, 'No clearance')
  assert.deepEqual(grade(game.shift, game.state), { served: 1, clean: 0, stars: 1, people: 35, passed: true })
})

test('landing reserves the runway, a waiting departure can set its climb but cannot roll', () => {
  const game = center([inbound, outbound])
  const s = game.state
  const departure = s.active[1]
  game.order(inbound.id, 'route')
  game.order(inbound.id, 'clear')
  game.advance(5.1)
  assert.equal(s.log[0].clean, true)
  assert.ok(fieldWait(game.shift, s, departure) > 4.8)
  assert.equal(game.order(departure.id, 'level', 9000), true)
  assert.equal(game.order(departure.id, 'route'), false)
  game.advance(5)
  assert.equal(departure.alt, 0)
  assert.equal(game.order(departure.id, 'route'), true)
  assert.equal(s.busy.BOS, s.time + 5)
  assert.equal(fieldWait(game.shift, s, departure), 0)
  game.advance(16)
  assert.equal(game.order(departure.id, 'clear'), true)
  game.advance(10)
  assert.equal(s.done, true)
  assert.equal(s.busy.YHZ, undefined) // Transfer, not a landing.
  assert.equal(grade(game.shift, s).stars, 3)
})

test('an exact five-second release leaves a usable runway', () => {
  const b = { ...outbound, id: 'PM12' }
  const game = center([outbound, b])
  game.order(outbound.id, 'route')
  game.advance(5)
  assert.equal(game.order(b.id, 'route'), true)
})

test('a short direct route or a resumed hold prompts a final radio call exactly once', () => {
  const game = center([inbound])
  game.order(inbound.id, 'route')
  game.advance(0.5)
  assert.equal(game.events.filter((e) => e.phrase === 'final').length, 1)
  game.order(inbound.id, 'hold')
  game.advance(0.5)
  game.order(inbound.id, 'hold')
  game.advance(0.5)
  assert.equal(game.events.filter((e) => e.phrase === 'final').length, 2)
})

test('a closure during final overrides an earlier clearance', () => {
  const game = center([inbound], {
    closures: [{ port: 'BOS', at: 3, until: 8, reason: 'Snow clearance' }],
  })
  const [p] = game.state.active
  assert.equal(routeInfo(game.shift, game.state, p).wait, 3)
  game.order(p.id, 'route')
  game.order(p.id, 'clear')
  game.advance(5.2)
  assert.deepEqual(p.errors, ['Runway busy'])
  assert.equal(p.cleared, false)
  assert.equal(game.state.busy.BOS, undefined)
})

test('prediction respects proposed turns and altitude changes without altering live flights', () => {
  const game = center([
    { ...inbound, x: BOS.x + 200 },
    { ...inbound, id: 'FN02', x: BOS.x, y: BOS.y + 200 },
  ])
  const s = game.state
  const [a, b] = s.active
  game.order(a.id, 'route')
  const before = structuredClone(s)
  assert.deepEqual(predict(s, b).ids, [a.id, b.id])
  assert.equal(predict(s, b, [{ x: BOS.x - 200, y: b.y }]), null)
  assert.deepEqual(s, before)
  game.order(b.id, 'route')
  game.order(b.id, 'level', 6000)
  assert.equal(predict(s), null)
  game.advance(4)
  game.order(b.id, 'level', 3000)
  const conflict = predict(s)
  assert.ok(conflict.seconds > 4 && conflict.seconds < 5)
  game.advance(conflict.seconds + 0.5)
  assert.equal(s.incidents, 1)
  assert.deepEqual(a.errors, ['Close pass'])
  assert.deepEqual(b.errors, ['Close pass'])
  assert.equal(predict(s), null)
})

test('holding cancels clearance and pauses progress until released', () => {
  const game = center([inbound])
  const [p] = game.state.active
  assert.equal(game.order(p.id, 'hold'), false)
  game.order(p.id, 'route')
  game.order(p.id, 'clear')
  game.order(p.id, 'hold')
  game.advance(7)
  assert.equal(game.state.done, false)
  assert.equal(p.cleared, false)
  assert.equal(p.misses, 0)
  assert.ok(p.fuel < inbound.tank)
  assert.equal(game.order(p.id, 'clear'), false)
  game.order(p.id, 'hold')
  assert.equal(game.order(p.id, 'clear'), true)
  game.advance(7)
  assert.equal(game.state.log[0].clean, true)
})

test('weather preview predicts the extra fuel and a crossing counts as one incident', () => {
  const game = center([inbound], {
    storms: [{ x: BOS.x + 50, y: BOS.y - 10, dx: 0, dy: 4, r: 20 }],
  })
  const [p] = game.state.active
  const direct = routeInfo(game.shift, game.state, p)
  const detour = routeInfo(game.shift, game.state, p, [{ x: BOS.x + 50, y: BOS.y - 50 }])
  assert.equal(direct.storm, true)
  assert.equal(detour.storm, false)
  assert.ok(detour.seconds > direct.seconds && detour.burn < direct.burn)
  game.order(p.id, 'route')
  game.order(p.id, 'clear')
  game.advance(6)
  assert.ok(Math.abs(p.tank - p.fuel - direct.burn) < 0.25)
  assert.equal(game.state.incidents, 1)
  assert.equal(game.state.log[0].clean, false)
})

test('a rewind restores the runway, dispatch queue, radio and score but consumes tape', () => {
  const game = center([inbound, { ...outbound, at: 4 }])
  const start = structuredClone(game.state)
  assert.equal(game.rewind(), false)
  game.order(inbound.id, 'route')
  game.order(inbound.id, 'clear')
  game.advance(6)
  assert.ok(game.state.busy.BOS > 6 && game.state.score > 0)
  assert.equal(game.rewind(), true)
  assert.equal(game.tapes, 1)
  assert.deepEqual(game.state, start)
  assert.deepEqual(game.events, [{ cue: 'focus' }])
  game.advance(11)
  assert.equal(game.rewind(), true)
  assert.ok(Math.abs(game.state.time - 3) < 0.25)
  game.advance(2)
  assert.equal(game.rewind(), false)
})

test('the second star requires everyone served and enough clean flights', () => {
  const shift = { goal: 2, flights: [inbound, outbound, { ...inbound, id: 'FN02' }] }
  const good = { success: true, clean: true, souls: 30 }
  const late = { success: true, clean: false, souls: 12 }
  const diverted = { success: false, clean: false, souls: 28 }
  const stars = (...log) => grade(shift, { log }).stars
  assert.equal(stars(good, diverted, diverted), 0)
  assert.equal(stars(good, good, diverted), 1)
  assert.equal(stars(good, late, late), 1)
  assert.equal(stars(good, good, late), 2)
  assert.equal(stars(good, good, good), 3)
})

test('unanswered flights eventually divert, and a finished watch stops advancing', () => {
  const game = center([inbound, { ...outbound, at: 2 }])
  game.advance(110)
  const end = structuredClone(game.state)
  assert.equal(end.done, true)
  assert.equal(end.log.length, 2)
  assert.ok(end.log.every((f) => f.reason === 'Unanswered' && f.points === 0))
  assert.equal(grade(game.shift, end).people, 0)
  assert.equal(game.order(inbound.id, 'route'), false)
  game.advance(3)
  assert.deepEqual(game.state, end)
})
