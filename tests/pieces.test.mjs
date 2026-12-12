import assert from 'node:assert/strict'
import { test } from 'node:test'
import { atMost, found, stamp } from '../src/scores/pieces.mjs'

const pieces = [
  { name: 'a', title: 'Schubert, Erlkönig', by: '' },
  { name: 'b', title: 'Bach, Flute Partita', by: 'Elizabeth Daily' },
  { name: 'c', title: 'Bach, Toccata and Fugue', by: '' },
]
const names = some => some.map(one => one.name)

test('a search finds the pieces with every word of it, however written', () => {
  assert.deepEqual(names(found(pieces, 'bach')), ['b', 'c'])
  assert.deepEqual(names(found(pieces, ' FUGUE   bach ')), ['c'])
  assert.deepEqual(names(found(pieces, 'erlkonig')), ['a'])
  assert.deepEqual(names(found(pieces, 'daily')), ['b'])
  assert.deepEqual(names(found(pieces, 'mahler')), [])
})

test('nothing searched for finds them all', () => {
  assert.equal(found(pieces, '  '), pieces)
})

test('a piece is stamped anew when what is said of it changes', () => {
  const piece = { name: 'a', title: 'x', lasts: 60, notes: { f1: 0.5 } }
  assert.equal(stamp(piece), stamp({ ...piece }))
  assert.notEqual(stamp(piece), stamp({ ...piece, notes: { f1: 0.6 } }))
})

test('and not as it waits or runs', () => {
  const piece = { name: 'a', title: 'x', lasts: 60 }
  assert.equal(stamp(piece), stamp({ ...piece, state: 'running', asked: 7 }))
})

test('so many are shown at most, and how many more there are is said', () => {
  assert.deepEqual(atMost([1, 2, 3], 2), { shown: [1, 2], more: 1 })
  assert.deepEqual(atMost([1], 2), { shown: [1], more: 0 })
})
