/** What joe has of a piece while it listens to it: in words, and as a piano roll. */

/** What joe does at each step of listening, in the order it takes them. */
export const STEPS = {
  instruments: 'downloading the instruments it plays its notes on, the first time only',
  recording: 'reading the recording',
  spectrum: 'looking at its sound',
  pitches: 'hearing its pitches',
  sections: 'telling who plays what',
  beats: 'counting its beats, bars and phrases',
  score: 'lining the score up with it',
  sound: 'making its sound',
  sheet: 'writing its sheet music',
}

/** Who may play a note, in the order they are named. */
export const SECTIONS = ['strings', 'woodwinds', 'brass', 'piano', 'organ']

/** The least of the keyboard a roll shows: C3 to C5. */
const LOWEST = 48
const HIGHEST = 72
/** Room around the roll, in pixels: for the names of pitches, and for times. */
export const EDGE = { left: 30, top: 4, right: 4, bottom: 18 }
/** Seconds apart the times under a roll may be, and how many there are at most. */
const APART = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800]
const TIMES = 8
/** How near one another, in pixels, the bars ruled may be: of many, some are. */
const BARS_APART = 10
/** How near a note, in pixels, counts as on it. */
const NEAR = 3

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']

/** A second of a recording, as a clock shows it. */
export const clock = seconds =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

/** A pitch, by name: 60 is C4. */
export const named = pitch =>
  `${NAMES[((pitch % 12) + 12) % 12]}${Math.floor(pitch / 12) - 1}`

const counted = (count, one) =>
  `${count.toLocaleString('en')} ${one}${count === 1 ? '' : 's'}`

/** What joe is doing. */
export const doing = soFar => `joe is ${STEPS[soFar.step] || 'listening'}…`

/** How much joe has. A joe that hears no phrases says none. */
export function has({ notes, bars, phrases = [], through, of, settled }) {
  if (!notes.length) return through ? 'no notes yet' : ''
  const count = counted(notes.length, 'note')
  if (!settled) return `${count}, as far as ${clock(through)} of ${clock(of)}`
  return [
    count,
    bars.length && counted(bars.length, 'bar'),
    phrases.length && counted(phrases.length, 'phrase'),
  ]
    .filter(Boolean)
    .join(', ')
}

/** Who plays among the notes joe has, in the order they are named. */
export function playing({ notes }) {
  const there = new Set(notes.map(note => note[4]))
  return SECTIONS.filter(section => there.has(section))
}

/**
 * Where everything of a roll goes, in a picture so many pixels wide and high:
 * time across, as long as what joe listens to, and the keyboard up, from a C
 * under the notes to a C over them. Where a phrase begins, and where a
 * passage does, is ruled as well as the bars are.
 */
export function roll(
  { notes, bars, phrases = [], passages = [], through, of },
  width,
  height,
) {
  let low = LOWEST
  let high = HIGHEST
  for (const [, , pitch] of notes) {
    if (pitch < low) low = pitch
    if (pitch > high) high = pitch
  }
  low = Math.floor(low / 12) * 12
  high = Math.ceil(high / 12) * 12
  const lasts = Math.max(of, through, 1)
  const left = EDGE.left
  const top = EDGE.top
  const wide = Math.max(1, width - EDGE.left - EDGE.right)
  const tall = Math.max(1, height - EDGE.top - EDGE.bottom)
  const key = tall / (high - low + 1)
  const across = second => left + (Math.min(second, lasts) / lasts) * wide
  /** The top of a pitch's row. */
  const up = pitch => top + (high - pitch) * key
  const every =
    2 ** Math.max(0, Math.ceil(Math.log2((bars.length * BARS_APART) / wide)))
  const apart = APART.find(one => lasts / one <= TIMES) || APART.at(-1)
  return {
    plot: { left, top, wide, tall },
    key,
    notes: notes.map(([start, end, pitch, velocity, section]) => ({
      x: across(start),
      y: up(pitch),
      wide: Math.max(1, across(end) - across(start)),
      tall: Math.max(1, key >= 4 ? key - 1 : key),
      loud: Math.min(1, Math.max(0, velocity / 127)),
      section,
    })),
    /** Each C: the foot of its row, where a rule goes, and its name. */
    octaves: Array.from({ length: (high - low) / 12 + 1 }, (_, place) => ({
      y: up(low + place * 12) + key,
      name: named(low + place * 12),
    })),
    bars: bars.filter((_, place) => place % every === 0).map(across),
    /** A passage begins with a phrase, and is ruled as a passage. */
    phrases: phrases.filter(second => !passages.includes(second)).map(across),
    passages: passages.map(across),
    times: Array.from(
      { length: Math.floor(lasts / apart) + 1 },
      (_, place) => ({
        x: across(place * apart),
        name: clock(place * apart),
      }),
    ),
    /** Where joe has got to, when it is not yet the end. */
    heard: through < lasts ? across(through) : null,
  }
}

/**
 * Which note of those drawn is at a point of the picture, the last drawn
 * first, or -1.
 */
export function noteAt(drawn, x, y) {
  return drawn.notes.findLastIndex(
    note =>
      x >= note.x - NEAR &&
      x <= note.x + note.wide + NEAR &&
      y >= note.y - NEAR &&
      y <= note.y + note.tall + NEAR,
  )
}

/** A note, in words. */
export const told = ([start, end, pitch, , section]) =>
  `${named(pitch)}, from ${start.toFixed(1)} to ${end.toFixed(1)} seconds${section ? `, ${section}` : ''}`
