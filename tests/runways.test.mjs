import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Center } from '../docs/control.js'
import { slots } from '../docs/runways.js'
import { ports } from '../docs/shifts.js'

const flight = {
  at: 0,
  x: ports.BOS.x + 200,
  y: ports.BOS.y,
  dest: 'BOS',
  alt: 3000,
  required: 3000,
  tank: 40,
  knots: 200,
  id: 'A',
}
const second = { ...flight, x: flight.x + 60, id: 'B' }
const open = { flights: [flight, second], closures: [], storms: [] }

test('a preview warns of overlapping runway time before the second route is sent', () => {
  const g = new Center(open)
  g.order('A', 'route')
  const b = g.state.active[1]
  const prior = structuredClone(g.state)
  const pair = slots(g, b).BOS
  assert.deepEqual(
    pair.map((f) => f.at),
    [10, 13],
  )
  assert.ok(pair.every((f) => f.conflict))
  assert.equal(pair[1].kind, 'draft')
  assert.deepEqual(prior, g.state)
  g.order('B', 'speed', 0.8)
  assert.ok(slots(g, b).BOS.every((f) => !f.conflict))
})

test('the board handles closures, release, holds and arrival reservations separately', () => {
  const departure = { ...second, x: ports.BGR.x, y: ports.BGR.y, originCode: 'BGR', required: 9000, alt: 0 }
  const g = new Center({
    ...open,
    flights: [flight, departure],
    closures: [{ port: 'BOS', at: 9, until: 12 }],
  })
  g.order('A', 'route')
  assert.ok(slots(g).BOS.find((f) => f.name === 'A').conflict)
  g.order('A', 'hold')
  assert.equal(slots(g).BOS.length, 1)
  assert.equal(slots(g, g.state.active[1]).BGR[0].kind, 'draft')
  g.order('B', 'route')
  assert.equal(slots(g).BGR[0].kind, 'busy')
  assert.equal(slots(g).BOS.length, 1)
  g.advance(5.1)
  assert.equal(slots(g).BGR.length, 0)
})
