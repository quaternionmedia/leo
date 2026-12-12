/** The pieces joe has, and asking it for more: see LEO_JOE in vite.config.js. */
import m from 'mithril'
import { feedback } from './feedback.js'
import { stamp } from './pieces.mjs'
import { wav } from './wav.mjs'

const AT = new URL('../compared', location.href.split('#')[0]).href
/** joe's Library, the recordings on joe's own page. */
const RECORDED = new URL('../recorded', location.href.split('#')[0]).href
const SILENT = 'joe is not answering.'
const POLLED = 2000 // milliseconds between looks, while joe is listening
const IDLE = 15000 // and while it is not, for what is added elsewhere
const WATCHED = 500 // between looks at what joe has of the piece it is watched at

/** Ask joe for something, as JSON. What it says went wrong is thrown. */
async function ask(path, options, at = AT) {
  let answer
  try {
    answer = await fetch(at + path, options)
  } catch {
    throw new Error(SILENT)
  }
  if (answer.ok) return answer.status === 204 ? null : answer.json()
  const said = await answer.json().catch(() => null)
  throw new Error(typeof said?.detail === 'string' ? said.detail : SILENT)
}

const post = (path, params, body) =>
  ask(`${path}?${new URLSearchParams(params)}`, { method: 'POST', body })

let looking = null
/** How many times the list has been asked for: an older answer that comes late is not taken. */
let asking = 0
/** The piece watched, when joe last said what it has of it, and whether it has. */
let watched = { name: '' }

/** See what joe has of the piece watched, and go on seeing. */
async function glance() {
  const mine = watched
  let next = WATCHED
  if (!document.hidden) {
    try {
      // What has not changed comes from the browser's own copy, by its ETag.
      const answer = await fetch(`${AT}/${mine.name}/so-far`)
      if (mine !== watched) return
      if (answer.status === 200) {
        const tag = answer.headers.get('ETag')
        if (!tag || tag !== mine.tag) {
          const said = await answer.json()
          if (mine !== watched) return
          Object.assign(mine, { tag, had: true })
          joe.soFar = { ...said, name: mine.name }
          m.redraw()
        }
      } else if (answer.status === 404) {
        // joe is not listening to it, or is a joe that does not say what it
        // has: the list says what came of it, and no more is asked.
        joe.look()
        return
      } else if (answer.status !== 204) {
        next = POLLED
      } else if (mine.had) {
        // joe has stopped saying: it is nearly over.
        mine.had = false
        joe.look()
      }
    } catch {
      // joe.look says when joe is not answering.
      next = POLLED
    }
  }
  if (mine === watched) mine.timer = setTimeout(glance, next)
}

export const joe = {
  /** Every piece, without its bars, or null until joe has said. */
  pieces: null,
  /** Why it has not. */
  problem: '',
  /** What may be said of a piece, and the kinds of file it may be made of. */
  players: [''],
  lengths: [60],
  recordings: [],
  scores: [],
  /** All that is said of each piece opened, bars and all, as it was when it was. */
  wholes: {},

  /** What joe has so far of the piece it is watched at: see `watch`. */
  soFar: null,

  /**
   * Watch joe listen to a piece: what it has of it is asked for over and
   * over, until another is watched, or, with no name, none.
   */
  watch(name = '') {
    if (name === watched.name) return
    clearTimeout(watched.timer)
    watched = { name, timer: null, tag: '', had: false }
    joe.soFar = null
    if (name) glance()
  },

  /** Where something of a piece is, as it now is. */
  url: (piece, path) => `${AT}/${path}?as=${stamp(piece)}`,

  /**
   * All that is said of a piece of the list, bars and all, or null until joe
   * has said. It is asked for again whenever the piece changes.
   */
  whole(piece) {
    const now = stamp(piece)
    const kept = (joe.wholes[piece.name] ||= {})
    if (kept.stamp !== now) {
      Object.assign(kept, { stamp: now, record: null, problem: '' })
      ask(`/${piece.name}`).then(
        record => kept.stamp === now && ((kept.record = record), m.redraw()),
        error => {
          if (kept.stamp !== now) return
          // Said, and asked again a little later, not at every redraw.
          kept.problem = error.message
          setTimeout(() => kept.stamp === now && (kept.stamp = ''), 10000)
          m.redraw()
        },
      )
    }
    return kept.record
  },

  /** What went wrong asking for all of a piece, if anything did. */
  wholeProblem: piece => joe.wholes[piece.name]?.problem || '',

  /**
   * Look at what joe has, and go on looking: often while it listens, and now
   * and then for what is added elsewhere. A list that has not changed is not
   * sent again, and nothing is asked while the page is out of sight.
   */
  async look() {
    clearTimeout(looking)
    if (!document.hidden || !joe.pieces) {
      const mine = ++asking
      try {
        const said = await ask('')
        if (mine !== asking) return
        Object.assign(joe, said, { problem: '' })
      } catch (error) {
        if (mine !== asking) return
        joe.problem = error.message
        joe.pieces ||= []
      }
      m.redraw()
    }
    const busy = joe.pieces.some(({ state }) => state)
    looking = setTimeout(joe.look, busy ? POLLED : IDLE)
  },

  /** Make a piece of a draft, and have joe listen to it; its name. */
  async add({ title, recording, score, players, seconds }) {
    const { name } = await post('', { title, file: recording.name }, recording)
    try {
      if (score) await joe.give(name, score)
      await joe.run(name, { players, seconds })
    } catch (error) {
      // A piece joe was not asked to listen to is taken away again, so the
      // draft, given again, is one piece and not two.
      await ask(`/${name}`, { method: 'DELETE' }).catch(() => {})
      throw error
    }
    return name
  },

  give: (name, score) => post(`/${name}/score`, { file: score.name }, score),

  async run(name, { players, seconds }) {
    const { state } = await post(`/${name}/run`, { players, seconds })
    const piece = joe.pieces?.find(one => one.name === name)
    if (piece) Object.assign(piece, { state: state || 'running' })
    await joe.look()
  },

  /** The recordings in joe's Library, newest first: name, size and mtime. */
  library: () => ask('/files', undefined, RECORDED),

  /**
   * A recording in joe's Library, as a file to make a piece of. One of a kind
   * joe makes no piece of, such as the .webm joe's page records, is read by
   * this browser and given as a WAV: joe reads a piece's recording itself,
   * and only the kinds it lists.
   */
  async recorded(name) {
    let answer
    try {
      answer = await fetch(`${RECORDED}/${encodeURIComponent(name)}`)
    } catch {
      throw new Error(SILENT)
    }
    if (!answer.ok) throw new Error(`joe did not give ${name} (HTTP ${answer.status}).`)
    const blob = await answer.blob()
    const dot = name.lastIndexOf('.')
    if (joe.recordings.includes(name.slice(dot).toLowerCase()))
      return new File([blob], name, { type: blob.type })
    let sound
    try {
      // At 48 kHz, as joe's page records: read as it is, not made over.
      sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await blob.arrayBuffer())
    } catch {
      throw new Error(`This browser cannot read ${name}, so it cannot be made a piece of here.`)
    }
    const channels = Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i))
    return new File([wav(channels, sound.sampleRate)], `${dot > 0 ? name.slice(0, dot) : name}.wav`, {
      type: 'audio/wav',
    })
  },

  async remove(name) {
    await ask(`/${name}`, { method: 'DELETE' })
    // joe may give its name to the next piece of the same title.
    feedback.forget(name)
    await joe.look()
  },
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && joe.pieces) joe.look()
})

const SAID = { '': 'joe decides', 0: 'all of it', 60: 'the first minute' }

/** A choice of those joe offers, in words. attrs: label, of, value, on. */
export const Choice = {
  view: ({ attrs: { label, of, value, on } }) =>
    m('label', [
      `${label} `,
      m(
        'select',
        { value, onchange: event => on(of[event.target.selectedIndex]) },
        of.map(one =>
          m(
            'option',
            { value: one },
            SAID[one] || (+one ? `the first ${one / 60} minutes` : one),
          ),
        ),
      ),
    ]),
}

/** What to do when joe is not there. */
export const Silent = {
  view: () =>
    m('.word', [
      m('p', joe.problem),
      m('p', [
        'Start joe on this machine, with its library on and this page let in: ',
        m('code', `JOE_ALLOWED_ORIGINS=${location.origin}`),
        ' and ',
        m('code', 'uv run joe backend --allow library'),
        '.',
      ]),
      m('button', { onclick: joe.look }, 'Look again'),
    ]),
}
