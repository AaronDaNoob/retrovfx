import test from 'node:test'
import assert from 'node:assert/strict'
import { computeExportWindow, evaluateTimelineAt, splitClipAt } from '../src/engine/timelineEngine.ts'

test('synthetic 30-minute timeline stays bounded and evaluates consistently', () => {
  const duration = 30 * 60
  const clips = [{
    id: 'long-video', name: 'Long source', start: 0, duration, type: 'video', track: 0,
    keyframes: [{ id: 'a', time: 0, value: 0 }, { id: 'b', time: duration / 2, value: 1 }, { id: 'c', time: duration, value: 0 }],
    speedMode: '1.0x', transition: 'none',
  }]
  assert.deepEqual(computeExportWindow(clips, duration), { startTime: 0, endTime: duration })
  for (let i = 0; i <= 1800; i += 1) {
    const state = evaluateTimelineAt(clips, i)
    assert.equal(state.activeVideoClip?.id, 'long-video')
    assert.ok(state.keyframeValue >= 0 && state.keyframeValue <= 1)
  }
  const split = splitClipAt(clips, 'long-video', 900)
  assert.equal(split.length, 2)
  assert.equal(split[0].duration + split[1].duration, duration)
})

test('repeated split/undo-equivalent replacement does not mutate source arrays', () => {
  const base = [{ id: 'v', name: 'v', start: 0, duration: 1800, type: 'video', track: 0 }]
  let current = base
  for (let i = 1; i < 100; i++) {
    current = splitClipAt(current, current[0].id, Math.min(1799, i * 10))
    current = current.filter((c) => c.id !== current[c.length - 1]?.id || current.length > 1)
  }
  assert.equal(base.length, 1)
  assert.equal(base[0].duration, 1800)
  assert.ok(current.length >= 1)
})
