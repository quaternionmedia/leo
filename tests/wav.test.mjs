import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wav } from '../src/scores/wav.mjs'

const text = (view, at, length) =>
  String.fromCharCode(...new Uint8Array(view.buffer, at, length))

test('a WAV file says what it holds, and holds each channel by turns', () => {
  const view = new DataView(wav([new Float32Array([0, 1]), new Float32Array([-1, 0.5])], 48000))
  assert.equal(view.byteLength, 44 + 2 * 2 * 2)
  assert.equal(text(view, 0, 4), 'RIFF')
  assert.equal(view.getUint32(4, true), view.byteLength - 8)
  assert.equal(text(view, 8, 8), 'WAVEfmt ')
  assert.equal(view.getUint16(20, true), 1) // PCM
  assert.equal(view.getUint16(22, true), 2) // two channels
  assert.equal(view.getUint32(24, true), 48000)
  assert.equal(view.getUint32(28, true), 48000 * 4)
  assert.equal(view.getUint16(32, true), 4)
  assert.equal(view.getUint16(34, true), 16)
  assert.equal(text(view, 36, 4), 'data')
  assert.equal(view.getUint32(40, true), 8)
  const samples = [0, 1, 2, 3].map(i => view.getInt16(44 + i * 2, true))
  assert.deepEqual(samples, [0, -32768, 32767, 16384])
})

test('a sample past full scale is held to it', () => {
  const view = new DataView(wav([new Float32Array([2, -3])], 8000))
  assert.deepEqual([view.getInt16(44, true), view.getInt16(46, true)], [32767, -32768])
})

test('a recording of nothing is a file of nothing', () => {
  const view = new DataView(wav([new Float32Array(0)], 44100))
  assert.equal(view.byteLength, 44)
  assert.equal(view.getUint32(40, true), 0)
})
