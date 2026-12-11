import assert from 'node:assert/strict'
import { test } from 'node:test'
import { barAt, barsWith, drafted, titled } from '../src/scores/music.mjs'

const bars = (...seconds) => seconds.map(second => ({ second }))
const files = (...names) => names.map(name => ({ name }))
const taken = { recordings: ['.mp3', '.wav'], scores: ['.mxl', '.mid'] }
const told = drafts =>
  drafts.map(({ recording, score }) => [recording.name, score?.name])

test('the bar being heard is the last that has begun', () => {
  assert.equal(barAt(bars(1, 3, 5), 0), 0)
  assert.equal(barAt(bars(1, 3, 5), 2.9), 0)
  assert.equal(barAt(bars(1, 3, 5), 2.96), 1)
  assert.equal(barAt(bars(1, 3, 5), 99), 2)
})

test('bars that begin together go together, near enough', () => {
  const score = bars(0, 2, 4, 6, 8)
  assert.deepEqual(barsWith(bars(0.1, 1.9, 4.1, 6, 8.1), score, [1, 2]), [1, 2])
})

test('bars of another length are those that sound meanwhile', () => {
  const score = bars(0, 2, 4, 6, 8)
  assert.deepEqual(barsWith(bars(0, 4, 8), score, [1, 2]), [0, 1])
  assert.deepEqual(barsWith(bars(0, 1, 2, 3, 4, 5, 6), score, [1, 1]), [2, 3])
})

test('the last bars go with whatever is left', () => {
  const score = bars(0, 2)
  assert.deepEqual(barsWith(bars(0, 1, 2, 3, 4), score, [1, 1]), [2, 4])
  assert.deepEqual(barsWith(bars(0), score, [1, 1]), [0, 0])
})

test('a file’s name is its title', () => {
  assert.equal(
    titled({ name: 'Clair_de  lune.final.mp3' }),
    'Clair de lune.final',
  )
})

test('a score goes with the recording named as it is', () => {
  const { drafts, left } = drafted(
    [],
    files('b.mxl', 'a.mp3', 'B.wav', 'a.mid'),
    taken,
  )
  assert.deepEqual(told(drafts), [
    ['a.mp3', 'a.mid'],
    ['B.wav', 'b.mxl'],
  ])
  assert.deepEqual(left, [])
})

test('a score of another name goes with the only recording that has none', () => {
  const one = drafted([], files('a.mp3', 'the score.mxl'), taken)
  assert.deepEqual(told(one.drafts), [['a.mp3', 'the score.mxl']])
  const two = drafted([], files('a.mp3', 'b.mp3', 'the score.mxl'), taken)
  assert.deepEqual(told(two.drafts), [
    ['a.mp3', undefined],
    ['b.mp3', undefined],
  ])
  assert.deepEqual(two.left, files('the score.mxl'))
})

test('files come in any order, and a file that is neither is left', () => {
  const first = drafted([], files('a.mp3', 'notes.pdf'), taken)
  assert.deepEqual(first.left, files('notes.pdf'))
  const then = drafted(first.drafts, files('a.mxl'), taken)
  assert.deepEqual(told(then.drafts), [['a.mp3', 'a.mxl']])
})
