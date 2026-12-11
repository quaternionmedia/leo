/** Recordings of the same music, one heard at a time, each from where the last had got to. */
import m from 'mithril'

export const sound = {
  players: {},
  /** Which is being heard, or was last. */
  which: null,
  /** Seconds in. */
  at: 0,

  load(urls) {
    sound.stop()
    sound.at = 0
    sound.which = Object.keys(urls)[0]
    sound.players = Object.fromEntries(
      Object.entries(urls).map(([name, url]) => {
        const player = new Audio(url)
        player.preload = 'auto'
        player.onloadedmetadata = () => m.redraw()
        player.onended = () => m.redraw()
        return [name, player]
      }),
    )
  },

  get player() {
    return sound.players[sound.which]
  },

  get playing() {
    return !!sound.player && !sound.player.paused && !sound.player.ended
  },

  get length() {
    const lengths = Object.values(sound.players).map(player => player.duration)
    return Math.max(0, ...lengths.filter(Number.isFinite))
  },

  async hear(which) {
    sound.stop()
    sound.which = which
    if (sound.at > sound.player.duration - 0.5) sound.at = 0 // it was over
    sound.player.currentTime = sound.at
    try {
      await sound.player.play()
    } catch (error) {
      if (error.name !== 'AbortError') throw error // another was asked for
    }
    m.redraw()
    tick()
  },

  stop() {
    if (sound.playing) sound.at = sound.player.currentTime
    sound.player?.pause()
  },

  toggle() {
    if (sound.playing) sound.stop()
    else sound.hear(sound.which)
  },

  seek(seconds) {
    sound.at = seconds
    if (sound.player) sound.player.currentTime = seconds
  },
}

let ticking = null
function tick() {
  clearTimeout(ticking)
  if (!sound.playing) return
  sound.at = sound.player.currentTime
  m.redraw()
  ticking = setTimeout(tick, 100)
}
