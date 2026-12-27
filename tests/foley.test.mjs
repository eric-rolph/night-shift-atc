import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Foley } from '../docs/foley.js'

test('a missing recording always leaves the original cue available', async () => {
  const bank = new Foley({}, {})
  assert.equal(await bank.ready, false)
  assert.equal(bank.play('click'), false)
})

test('a busy desk rotates takes and leaves warnings alone, then stops on mute', () => {
  let stopped = 0
  const starts = []
  const node = () => ({ connect() {}, disconnect() {} })
  const ctx = {
    state: 'running', currentTime: 1,
    createGain: () => ({ ...node(), gain: {} }),
    createBufferSource: () => ({
      ...node(), playbackRate: {},
      start(time, offset) { starts.push(offset) },
      stop() { stopped++ },
    }),
  }
  const bank = new Foley(ctx, {})
  bank.buffer = {}
  assert.equal(bank.play('click'), true)
  assert.equal(bank.play('click'), false)
  ctx.currentTime += .20
  assert.equal(bank.play('click'), true)
  assert.notEqual(starts[0], starts[1])
  assert.equal(bank.play('warning'), false)
  assert.equal(bank.play('toString'), false)
  bank.stop()
  assert.equal(stopped, 2)
  assert.equal(bank.active.size, 0)
  ctx.state = 'suspended'
  assert.equal(bank.play('radio'), false)
})
