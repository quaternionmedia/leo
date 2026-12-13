/** A recording as a WAV file: 16-bit PCM, its channels interleaved. */

/**
 * channels: one Float32Array a channel, each as long as the others, of samples
 * from -1 to 1; rate: samples a second. The file's bytes, in an ArrayBuffer.
 */
export function wav(channels, rate) {
  const count = channels.length
  const length = channels[0]?.length ?? 0
  const data = length * count * 2
  const bytes = new ArrayBuffer(44 + data)
  const view = new DataView(bytes)
  const text = (at, word) =>
    [...word].forEach((letter, i) => view.setUint8(at + i, letter.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + data, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true) // the size of what follows, for PCM
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, count, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * count * 2, true) // bytes a second
  view.setUint16(32, count * 2, true) // bytes a frame
  view.setUint16(34, 16, true) // bits a sample
  text(36, 'data')
  view.setUint32(40, data, true)
  let at = 44
  for (let i = 0; i < length; i++) {
    for (const channel of channels) {
      const sample = Math.max(-1, Math.min(1, channel[i]))
      view.setInt16(at, Math.round(sample < 0 ? sample * 0x8000 : sample * 0x7fff), true)
      at += 2
    }
  }
  return bytes
}
