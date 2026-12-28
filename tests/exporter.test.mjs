import test from 'node:test'
import assert from 'node:assert/strict'
import { pickMime } from '../src/engine/exporter.ts'

test('exporter media MIME candidates are deterministic', () => {
  assert.equal(typeof pickMime, 'function')
  // Node has no MediaRecorder; browser integration owns codec selection.
  assert.equal(pickMime('webm'), null)
  assert.equal(pickMime('mp4'), null)
})
