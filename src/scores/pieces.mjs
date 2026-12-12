/** Which pieces are which: what a search finds, and how a piece now is. */

const plain = text =>
  String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

/** The pieces whose title or composer has every word searched for, in their order. */
export function found(pieces, search) {
  const words = plain(search).split(/\s+/).filter(Boolean)
  if (!words.length) return pieces
  return pieces.filter(one => {
    const said = plain(`${one.title} ${one.by}`)
    return words.every(word => said.includes(word))
  })
}

/**
 * A short word for all that is said of a piece, which changes when any of it
 * does, but not as it waits or runs.
 */
export function stamp(piece) {
  // eslint-disable-next-line no-unused-vars
  const { state, asked, ...said } = piece
  let hash = 0
  for (const char of JSON.stringify(said))
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0
  return (hash >>> 0).toString(36)
}

/** The first of those, at most, and how many more there are. */
export const atMost = (pieces, most) => ({
  shown: pieces.slice(0, most),
  more: Math.max(0, pieces.length - most),
})
