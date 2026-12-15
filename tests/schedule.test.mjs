import { test } from 'node:test'
import assert from 'node:assert/strict'
import { roster, dailyWatch, charter } from '../docs/schedule.js'
import { Center, canClear, grade } from '../docs/control.js'
import { ports } from '../docs/shifts.js'

function checkSchedule(shift) {
  assert.ok(shift.atc && shift.name.length <= 20)
  assert.ok(shift.goal > 0 && shift.goal <= shift.flights.length)
  assert.equal(shift.flights[0].at, 0)
  assert.equal(new Set(shift.flights.map((f) => f.id)).size, shift.flights.length)
  for (const [i, f] of shift.flights.entries()) {
    assert.match(f.id, /^[A-Z]{2}[0-9]{2}$/)
    assert.ok(i === 0 || f.at > shift.flights[i - 1].at)
    assert.ok(f.call && f.reply && f.souls > 0 && f.type)
    assert.ok(f.knots >= 180 && f.knots <= 420)
    assert.ok(f.x > 0 && f.x < 1000 && f.y > 0 && f.y < 700)
    if (f.originCode) {
      const field = ports[f.originCode]
      assert.deepEqual([f.x, f.y, f.alt], [field.x, field.y, 0])
      assert.notEqual(f.originCode, f.dest)
      assert.ok([9000, 12000].includes(f.required))
    } else {
      assert.ok([3000, 6000, 9000, 12000].includes(f.alt))
      assert.equal(f.required, 3000)
    }
    const target = ports[f.dest]
    const seconds = Math.hypot(target.x - f.x, target.y - f.y) / (f.knots / 10)
    assert.ok(seconds >= Math.abs(f.required - f.alt) / 1000 + 3, f.id + ' needs a clearance window')
    assert.ok(f.tank >= seconds + 15, f.id + ' needs room to maneuver')
    for (const storm of shift.storms) {
      const dx = f.x - storm.x - storm.dx * f.at,
        dy = f.y - storm.y - storm.dy * f.at
      assert.ok(Math.hypot(dx, dy) > storm.r, f.id + ' must enter in clear air')
    }
  }
}

test('the week begins with a simple arrival and adds departures, weather and runway closures', () => {
  assert.equal(roster.length, 7)
  assert.equal(new Set(roster.map((w) => w.id)).size, 7)
  for (const shift of roster) {
    checkSchedule(shift)
    assert.match(shift.date, /^1963-12-(2[6-9]|3[01])$/)
    assert.ok(shift.brief && shift.lesson && shift.ending)
  }
  assert.ok(roster[0].flights.every((f) => !f.originCode))
  assert.ok(roster[1].flights.some((f) => f.originCode))
  assert.equal(
    roster.findIndex((s) => s.storms.length > 0),
    4,
  )
  assert.equal(
    roster.findIndex((s) => s.closures.length > 0),
    5,
  )
  const first = roster[0].flights[0]
  assert.deepEqual([first.id, first.dest, first.alt], ['OA17', 'BOS', 6000])
})

test('daily play changes at UTC midnight and each player gets an independent copy', () => {
  const a = dailyWatch(new Date('2026-12-14T17:15:00-07:00'))
  const b = dailyWatch(new Date('2026-12-15T23:59:59Z'))
  assert.equal(a.date, '2026-12-15')
  assert.deepEqual(a, b)
  a.flights[0].alt = -1
  assert.deepEqual(dailyWatch(b.date), b)
  assert.notDeepEqual(dailyWatch('2026-12-16').flights, b.flights)
})

test('all charter settings deal playable schedules and weather leaves the flight manifest unchanged', () => {
  for (const count of [5, 8, 12, 16])
    for (const spacing of [6, 10, 14]) {
      const options = { count, spacing, seed: count * spacing }
      const clear = charter({ ...options, weather: 0 })
      for (const weather of [0, 1, 2]) {
        const shift = charter({ ...options, weather })
        checkSchedule(shift)
        assert.equal(shift.flights.length, count)
        assert.deepEqual(shift.flights, clear.flights)
        assert.ok(shift.flights.every((f, i) => f.at === i * spacing))
        assert.equal(shift.storms.length, Number(weather > 0))
        assert.equal(shift.closures.length, Number(weather === 2))
      }
    }
  assert.notDeepEqual(charter().flights, charter({ seed: 2 }).flights)
})

// These are player inputs. Set the final level and fly direct unless the
// plan asks for a delayed release, later descent, speed change or waypoint.
const plans = {
  'two-way-street': { FN02: { descend: 10 } },
  'last-bus': { HW14: { rate: 1.2 }, FN51: { rate: 0.8 }, OA52: { rate: 1.2 }, MB08: { rate: 0.8 } },
  'squall-line': {
    OA17: { via: [535, 190] },
    FN22: { via: [716, 467] },
    PM04: { wait: 15, via: [684, 494] },
  },
  'plow-crew': { FN19: { hold: 7 }, OA10: { wait: 9 }, PM21: { wait: 7 }, GW13: { wait: 6 } },
  midnight: {
    PM31: { via: [445, 200] },
    FN02: { via: [733, 479] },
    MB91: { wait: 7 },
    HW06: { via: [490, 172] },
    HW47: { wait: 5 },
    PM12: { wait: 6, via: [765, 518] },
    FN37: { wait: 8 },
    OA17: { via: [680, 560] },
  },
}

function fly(shift, plan = {}) {
  const game = new Center(shift)
  const s = game.state
  while (!s.done && s.time < 180) {
    for (const p of s.active) {
      const { wait = 0, rate = 1, descend = 0, via, hold = 0 } = plan[p.id] || {}
      const age = s.time - p.at
      if (age < wait) continue
      if (age >= descend && p.target !== p.required) game.order(p.id, 'level', p.required)
      if (!p.to) {
        if (rate !== p.rate) game.order(p.id, 'speed', rate)
        game.order(p.id, 'route', via ? [{ x: via[0], y: via[1] }] : [])
        if (hold) game.order(p.id, 'hold')
      }
      if (p.manualHold && age >= hold) game.order(p.id, 'hold')
      if (canClear(p)) game.order(p.id, 'clear')
    }
    game.advance(0.25)
  }
  assert.equal(s.done, true)
  return s
}

for (const shift of roster) {
  test(shift.name + ' allows three stars without a rewind', () => {
    const s = fly(shift, plans[shift.id])
    const failed = s.log.filter((f) => !f.clean).map((f) => f.id + ' ' + f.reason)
    assert.deepEqual(failed, [])
    assert.equal(grade(shift, s).stars, 3)
    assert.equal(s.log.length, shift.flights.length)
  })
}

test('immediate descent of both crossing flights leads to a preventable close pass', () => {
  const baseline = fly(roster[2])
  assert.ok(baseline.log.some((f) => f.reason === 'Close pass'))
  assert.equal(grade(roster[2], baseline).passed, false)
})
