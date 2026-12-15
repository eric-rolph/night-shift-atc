import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Watch, forecast, results, rewindSeconds, traffic } from '../docs/engine.js'
import { daily, ports, shifts, overtime } from '../docs/shifts.js'

// Two seconds from Boston on a direct route.
const { BOS } = ports
const flight = { id: 'A', at: 0, x: BOS.x + 100, y: BOS.y, speed: 50, tank: 12, dest: 'BOS', souls: 7 }
const watch = (options) => new Watch({ flights: [flight], goal: 1, storms: [], ...options })

// Replay one solution per shift to catch impossible fuel budgets or runway schedules.
// Unlisted flights go directly to their requested field as soon as they call.
const waypoints = [
  { NF42: [710, 160] },
  { TA31: [670, 240], DC24: [420, 290], ME09: [380, 360], AA72: [370, 380] },
  { SK11: [360, 560], OA59: [60, 110] },
  { PT84: [410, 610], TR71: [610, 610], FC02: [260, 160], NC52: [310, 460], DC74: [310, 60] },
  { NF13: [560, 260], TA83: [310, 310], SK12: [410, 510], PB01: [560, 360], AA51: [660, 160] },
  { PT03: [560, 560], OA17: [260, 260], AA74: [560, 260], ME41: [660, 310], ME09: [760, 260] },
]

for (const [index, shift] of shifts.entries()) {
  test(shift.name + ' can earn three stars without a rewind', () => {
    const game = new Watch(shift)
    for (let i = 0; i < 900 && !game.state.done; i++) {
      for (const plane of game.state.active) {
        if (plane.to) continue
        const [x, y] = waypoints[index][plane.id] || []
        game.assign(plane.id, x === undefined ? [] : [{ x, y }], plane.dest)
      }
      game.advance(0.1)
    }
    const count = shift.flights.length
    const people = shift.flights.reduce((sum, f) => sum + f.souls, 0)
    assert.equal(game.state.done, true)
    assert.deepEqual(results(shift, game.state), {
      won: true,
      all: true,
      home: count,
      landed: count,
      stars: 3,
      people,
    })
    assert.equal(
      game.state.score,
      game.state.log.reduce((sum, f) => sum + f.points, 0),
    )
  })
}

test('unanswered calls run out of fuel, and a finished shift stays finished', () => {
  const game = new Watch(shifts[0])
  game.advance(90)
  assert.equal(game.state.done, true)
  assert.deepEqual(results(game.shift, game.state), {
    won: false,
    all: false,
    home: 0,
    landed: 0,
    stars: 0,
    people: 0,
  })
  const end = structuredClone(game.state)
  assert.equal(game.assign('OA17', [], 'BOS'), false)
  game.advance(5)
  assert.deepEqual(game.state, end)
})

test('a longer route around moving weather can save fuel and avoid damage', () => {
  const options = { storms: [{ x: BOS.x + 50, y: BOS.y - 10, r: 25, dx: 0, dy: 10 }] }
  const game = watch(options)
  const [plane] = game.state.active
  const via = [{ x: BOS.x + 50, y: BOS.y - 55 }]
  const direct = forecast(game.shift, game.state, plane, [BOS], 'BOS')
  const detour = forecast(game.shift, game.state, plane, [...via, BOS], 'BOS')
  assert.ok(direct.storm && !detour.storm)
  assert.ok(detour.seconds > direct.seconds && detour.remaining > direct.remaining)
  assert.equal(game.assign('A', via, 'BOS'), true)
  via[0].x = -500 // Later pointer movement must not change an assigned route.
  game.advance(detour.seconds + 0.1)
  assert.equal(game.state.log[0].clean, true)

  const shortcut = watch(options)
  shortcut.assign('A', [], 'BOS')
  shortcut.advance(direct.seconds + 0.1)
  assert.equal(shortcut.state.incidents, 1)
  assert.ok(shortcut.state.score < game.state.score)
})

test('a closed runway costs fuel, and a holding flight can divert to save its passengers', () => {
  const options = { closures: [{ port: 'BOS', at: 1, until: 15, reason: 'Fog' }] }
  const game = watch(options)
  const plan = forecast(game.shift, game.state, game.state.active[0], [BOS], 'BOS')
  assert.equal(plan.wait, 13)
  assert.ok(plan.remaining < 0)
  game.assign('A', [], 'BOS')
  game.advance(3)
  assert.equal(game.state.active[0].holding, true)
  assert.equal(game.assign('A', [], 'XXX'), false)
  assert.equal(game.assign('A', [], 'JFK'), true)
  game.advance(12)
  assert.equal(game.state.log[0].port, 'JFK')
  const summary = results(game.shift, game.state)
  assert.ok(summary.won && summary.people === 7 && summary.home === 0)
  assert.equal(game.state.chain, 0)
  const stricter = results({ ...game.shift, minHome: 1 }, game.state)
  assert.equal(stricter.won, false)
  assert.equal(stricter.stars, 0)
})

test('one close pass charges both flights once, then the second waits for the runway', () => {
  const game = watch({ flights: [flight, { ...flight, id: 'B', x: flight.x + 30 }] })
  for (const id of ['A', 'B']) game.assign(id, [], 'BOS')
  game.advance(1)
  assert.equal(game.state.incidents, 1)
  for (const plane of game.state.active) assert.ok(Math.abs(plane.fuel - (flight.tank - 1 - 4)) < 1e-6)
  game.advance(4.9)
  assert.equal(game.state.log.length, 1)
  assert.equal(game.state.active[0].holding, true)
  game.advance(0.2)
  assert.equal(game.state.log.length, 2)
  assert.equal(game.state.incidents, 1)
})

test('rewinding rolls back arrivals, dispatch, score and radio without refunding tape', () => {
  const game = watch({ flights: [flight, { ...flight, id: 'B', at: 4 }] })
  const start = structuredClone(game.state)
  assert.equal(game.rewind(), false)
  game.assign('A', [], 'BOS')
  game.advance(5)
  assert.ok(game.state.score > 0 && game.state.busy.BOS > 5)
  assert.equal(game.rewind(), true)
  assert.deepEqual(game.state, start)
  assert.deepEqual(game.events, ['focus'])
  assert.equal(game.tapes, 1)
  game.advance(1)
  assert.equal(game.rewind(), true)
  game.advance(1)
  assert.equal(game.rewind(), false)
})

test('rewinding a long shift cannot spend the second tape on an empty history', () => {
  const game = watch()
  game.advance(rewindSeconds + 2)
  assert.equal(game.rewind(), true)
  assert.ok(Math.abs(game.state.time - 2) < 0.25)
  assert.equal(game.rewind(), false)
  assert.equal(game.tapes, 1)
})

test('a UTC daily deal is reproducible and independent of prior play', () => {
  const date = '2026-12-14'
  const original = daily(date)
  const game = new Watch(original)
  game.advance(65)
  assert.equal(game.state.done, true)
  assert.deepEqual(daily(date), original)
  assert.notDeepEqual(daily('2026-12-15').flights, original.flights)
  assert.equal(new Set(original.flights.map((f) => f.id)).size, original.flights.length)
})

test('a detour removes a projected conflict without changing committed routes', () => {
  const game = new Watch(shifts[1])
  game.assign('TA31', [], 'JFK')
  game.advance(1.1)
  const p = game.state.active[1]
  const before = structuredClone(game.state)
  const clash = traffic(game.state, p, [ports.YHZ], 12)
  assert.deepEqual(clash.ids, ['TA31', 'DC24'])
  assert.ok(Math.abs(clash.seconds - 7.5) < 0.2)
  assert.equal(traffic(game.state, p, [{ x: 455, y: 330 }, ports.YHZ], 12), null)
  assert.deepEqual(game.state, before)
  game.assign(p.id, [], 'YHZ')
  game.advance(clash.seconds + 0.1)
  assert.equal(game.state.incidents, 1)
})

test('daily stars permit a clean diversion only when both quotas are met', () => {
  const shift = daily('2026-12-14')
  const log = shift.flights.map((p, i) => ({ ...p, port: i < 4 ? p.dest : p.dest === 'JFK' ? 'BGR' : 'JFK' }))
  assert.equal(results(shift, { log, incidents: 0 }).stars, 3)
  assert.equal(results(shift, { log, incidents: 1 }).stars, 2)
  log[0].port = log[0].dest === 'BOS' ? 'JFK' : 'BOS'
  assert.equal(results(shift, { log, incidents: 0 }).stars, 0)
})

test('overtime carries a loss budget, with a choice between three bonuses', () => {
  const last = { losses: 2, wave: 2, people: 522, bank: 8900 }
  const regular = overtime(last, null, 33)
  const fuel = overtime(last, 'fuel', 33)
  assert.equal(regular.flights.length, 8)
  assert.equal(regular.goal, 8)
  assert.equal(regular.bank, 8900)
  assert.equal(regular.people, 522)
  assert.ok(fuel.flights.every((p, i) => p.tank === regular.flights[i].tank + 4))
  const scores = {}
  for (const bonus of [null, 'field', 'risk']) {
    const game = watch({ bonus })
    game.assign('A', [], 'BOS')
    game.advance(2.1)
    scores[bonus] = game.state.score
    assert.equal(game.tapes, bonus === 'risk' ? 0 : 2)
    assert.ok(Math.abs(game.state.busy.BOS - (bonus === 'field' ? 3 : 6)) < 0.1)
  }
  assert.equal(scores.risk, scores.null * 2)
  assert.equal(scores.field, scores.null)
})
