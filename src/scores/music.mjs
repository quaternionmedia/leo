/** Which bars of one sheet of music go with another's, and which files with which. */

/** How near, in seconds, two bars begin together. */
const NEAR = 0.15

/** The bar that has begun by a second, of bars that each say when they begin. */
export const barAt = (bars, second) =>
  Math.max(
    0,
    bars.findLastIndex(bar => bar.second <= second + 0.05),
  )

/**
 * The first and last of some bars that sound while others do: those from
 * `first` to `last` of `shown`.
 */
export function barsWith(bars, shown, [first, last]) {
  const begins = shown[first].second
  const ends = shown[last + 1]?.second ?? Infinity
  const from = Math.max(
    0,
    bars.findLastIndex(bar => bar.second <= begins + NEAR),
  )
  const to = bars.findLastIndex(bar => bar.second < ends - NEAR)
  return [from, Math.max(from, to)]
}

/**
 * Phrases over the bars of a sheet: each from the bar that has begun when it
 * does to the one the next begins in, and at least a bar long. Of two that
 * begin in one bar the first is kept. `passages` are those that begin a
 * passage.
 */
export function phrasesOver(phrases, passages, bars) {
  const begun = new Set(passages.map(one => one.name))
  const over = []
  for (const one of phrases) {
    const from = barAt(bars, one.second)
    if (over.length && over.at(-1).from === from) continue
    if (over.length) over.at(-1).to = from
    over.push({ ...one, passage: begun.has(one.name), from, to: bars.length })
  }
  return over
}

/** The phrase that has begun by a second, of those over some bars, or -1. */
export const phraseAt = (over, second) =>
  over.findLastIndex(one => one.second <= second + 0.05)

const suffix = file => /\.[^.]*$/.exec(file.name)?.[0].toLowerCase() || ''
const stem = file => file.name.replace(/\.[^.]*$/, '')

/** A file's name, as a title. */
export const titled = file =>
  stem(file)
    .replace(/[_\s]+/g, ' ')
    .trim()

/**
 * Files put with those already there: a draft of a piece for each recording,
 * and each score with the recording named as it is, or else with the only one
 * that has none. `taken` has the suffixes of recordings and of scores.
 * Returns the drafts, and the files that are neither or go with none.
 */
export function drafted(drafts, files, taken) {
  const kept = [...drafts]
  const left = []
  for (const file of files) {
    if (taken.recordings.includes(suffix(file)))
      kept.push({ title: titled(file), recording: file, score: null })
    else if (!taken.scores.includes(suffix(file))) left.push(file)
  }
  for (const file of files) {
    if (!taken.scores.includes(suffix(file))) continue
    const named = kept.findIndex(
      one => stem(one.recording).toLowerCase() === stem(file).toLowerCase(),
    )
    const without = kept.flatMap((one, place) => (one.score ? [] : [place]))
    const place = named >= 0 ? named : without.length === 1 ? without[0] : -1
    if (place < 0) left.push(file)
    else kept[place] = { ...kept[place], score: file }
  }
  return { drafts: kept, left }
}
