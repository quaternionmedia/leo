import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  clock,
  doing,
  EDGE,
  has,
  named,
  noteAt,
  playing,
  roll,
  STEPS,
  told,
} from '../src/scores/soFar.mjs'

const heard = {
  step: 'pitches',
  through: 91,
  of: 319,
  settled: false,
  notes: [
    [0, 1, 60, 127, ''],
    [45.5, 50, 67, 64, ''],
  ],
  bars: [],
}
const all = {
  step: 'score',
  through: 60,
  of: 60,
  settled: true,
  notes: [
    [0, 30, 60, 127, 'woodwinds'],
    [30, 60, 36, 64, 'strings'],
    [30, 60, 91, 64, 'strings'],
  ],
  bars: [0, 20, 40],
}
const WIDE = EDGE.left + EDGE.right + 600
const HIGH = EDGE.top + EDGE.bottom + 244 // four pixels a key, from C2 to C7

test('what joe is doing is said at each step it says it takes', () => {
  for (const step of Object.keys(STEPS))
    assert.match(doing({ step }), /^joe is \w.*…$/)
  assert.equal(doing(heard), 'joe is hearing its pitches…')
  assert.equal(doing({ step: 'instruments' }), 'joe is downloading the instruments it plays its notes on, the first time only…')
  assert.equal(doing({ step: 'a step of a later joe' }), 'joe is listening…')
})

test('how much it has is said as far as it has heard, and then of all of it', () => {
  assert.equal(has({ ...heard, notes: [], through: 0 }), '')
  assert.equal(has({ ...heard, notes: [] }), 'no notes yet')
  assert.equal(has(heard), '2 notes, as far as 1:31 of 5:19')
  assert.equal(has({ ...all, bars: [] }), '3 notes')
  assert.equal(has(all), '3 notes, 3 bars')
  assert.equal(has({ ...all, phrases: [0, 40] }), '3 notes, 3 bars, 2 phrases')
  assert.equal(
    has({ ...all, notes: Array(1621).fill(all.notes[0]), bars: [0] }),
    '1,621 notes, 1 bar',
  )
})

test('those who play are named once joe has told them apart, in one order', () => {
  assert.deepEqual(playing(heard), [])
  assert.deepEqual(playing(all), ['strings', 'woodwinds'])
})

test('a pitch has a name, and a second a place on a clock', () => {
  assert.deepEqual([21, 60, 61, 70, 108].map(named), [
    'A0',
    'C4',
    'C♯4',
    'B♭4',
    'C8',
  ])
  assert.deepEqual([0, 59.9, 60, 754].map(clock), [
    '0:00',
    '0:59',
    '1:00',
    '12:34',
  ])
  assert.equal(told(all.notes[0]), 'C4, from 0.0 to 30.0 seconds, woodwinds')
  assert.equal(told(heard.notes[1]), 'G4, from 45.5 to 50.0 seconds')
})

test('a roll is as long as what joe listens to, and shows where it has got to', () => {
  const drawn = roll(heard, WIDE, HIGH)
  assert.deepEqual(drawn.plot, {
    left: EDGE.left,
    top: EDGE.top,
    wide: 600,
    tall: 244,
  })
  assert.ok(Math.abs(drawn.heard - (EDGE.left + (91 / 319) * 600)) < 1e-9)
  assert.ok(drawn.notes.every(note => note.x + note.wide <= drawn.heard))
  assert.equal(roll(all, WIDE, HIGH).heard, null)
  assert.deepEqual(
    drawn.times.map(one => one.name),
    ['0:00', '1:00', '2:00', '3:00', '4:00', '5:00'],
  )
})

test('with no notes it is two octaves about middle C, and it grows by octaves', () => {
  const empty = roll(
    { ...heard, notes: [] },
    WIDE,
    EDGE.top + EDGE.bottom + 250,
  )
  assert.deepEqual(
    empty.octaves.map(one => one.name),
    ['C3', 'C4', 'C5'],
  )
  assert.equal(empty.key, 10)
  const drawn = roll(all, WIDE, HIGH)
  assert.deepEqual(
    drawn.octaves.map(one => one.name),
    ['C2', 'C3', 'C4', 'C5', 'C6', 'C7'],
  )
  assert.equal(drawn.key, 4)
  // The lowest C is the row at the foot of the roll, and the highest the one at its head.
  assert.equal(drawn.octaves[0].y, EDGE.top + 244)
  assert.equal(drawn.octaves.at(-1).y, EDGE.top + 4)
})

test('the top of a piano does not add an octave no key of it is in', () => {
  const top = roll({ ...all, notes: [[0, 1, 108, 80, '']] }, WIDE, HIGH)
  assert.equal(top.octaves.at(-1).name, 'C8')
  assert.equal(top.notes[0].y, EDGE.top)
})

test('each note is where it sounds and as high as it is, the loud ones loud', () => {
  const [first, low, high] = roll(all, WIDE, HIGH).notes
  assert.deepEqual(
    [first.x, first.wide, first.loud, first.section],
    [EDGE.left, 300, 1, 'woodwinds'],
  )
  assert.equal(low.x, EDGE.left + 300)
  assert.equal(low.y, EDGE.top + 244 - 4) // C2 is the lowest key shown
  assert.equal(high.y, EDGE.top + (96 - 91) * 4)
  assert.ok(low.loud > 0.4 && low.loud < 0.6)
  assert.deepEqual(roll(all, WIDE, HIGH).bars, [
    EDGE.left,
    EDGE.left + 200,
    EDGE.left + 400,
  ])
})

test('of many bars only so many are ruled as can be told apart', () => {
  const many = count => ({
    ...all,
    bars: Array.from({ length: count }, (_, place) => (place * 60) / count),
  })
  assert.equal(roll(many(60), WIDE, HIGH).bars.length, 60)
  const ruled = roll(many(122), WIDE, HIGH).bars
  assert.equal(ruled.length, 31) // one in four
  assert.ok(ruled[1] - ruled[0] >= 10)
})

test('a note too brief to see is still a pixel wide', () => {
  const brief = { ...all, of: 1800, notes: [[900, 900.05, 60, 80, '']] }
  assert.equal(roll(brief, WIDE, HIGH).notes[0].wide, 1)
})

test('the note pointed at is found, the last drawn first, and none where none is', () => {
  const drawn = roll(all, WIDE, HIGH)
  const at = note => [note.x + note.wide / 2, note.y + note.tall / 2]
  assert.equal(noteAt(drawn, ...at(drawn.notes[0])), 0)
  assert.equal(noteAt(drawn, ...at(drawn.notes[2])), 2)
  assert.equal(noteAt(drawn, EDGE.left + 100, EDGE.top + 60), -1)
  const twice = roll(
    { ...all, notes: [all.notes[0], all.notes[0]] },
    WIDE,
    HIGH,
  )
  assert.equal(noteAt(twice, ...at(twice.notes[0])), 1)
})

test('where a phrase begins is ruled, and where a passage does, each once', () => {
  const drawn = roll(
    { ...all, phrases: [0, 20, 40], passages: [0, 40] },
    WIDE,
    HIGH,
  )
  assert.deepEqual(drawn.phrases, [EDGE.left + 200])
  assert.deepEqual(drawn.passages, [EDGE.left, EDGE.left + 400])
})

test('a joe that hears no phrases has none ruled', () => {
  const drawn = roll(all, WIDE, HIGH)
  assert.deepEqual([drawn.phrases, drawn.passages], [[], []])
})
