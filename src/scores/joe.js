/** The pieces joe has, and asking it for more: see LEO_JOE in vite.config.js. */
import m from 'mithril'

const AT = new URL('../compared', location.href.split('#')[0]).href
const SILENT = 'joe is not answering.'
const POLLED = 2000 // milliseconds between looks, while joe is listening

/** Ask joe for something, as JSON. What it says went wrong is thrown. */
async function ask(path, options) {
  let answer
  try {
    answer = await fetch(AT + path, options)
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

export const joe = {
  /** Every piece, or null until joe has said. */
  pieces: null,
  /** Why it has not. */
  problem: '',
  /** What may be said of a piece, and the kinds of file it may be made of. */
  players: [''],
  lengths: [60],
  recordings: [],
  scores: [],
  /** How often each piece has been run while the page was open. */
  runs: {},

  /** Where something of a piece is, as it now is. */
  url: (piece, path) => `${AT}/${path}?run=${joe.runs[piece.name] || 0}`,

  /** Look at what joe has, and go on looking while it listens. */
  async look() {
    clearTimeout(looking)
    try {
      const said = await ask('')
      for (const one of said.pieces) {
        const was = joe.pieces?.find(({ name }) => name === one.name)
        if (was?.state && !one.state)
          joe.runs[one.name] = (joe.runs[one.name] || 0) + 1
      }
      Object.assign(joe, said, { problem: '' })
    } catch (error) {
      joe.problem = error.message
      joe.pieces ||= []
    }
    if (joe.pieces.some(({ state }) => state))
      looking = setTimeout(joe.look, POLLED)
    m.redraw()
  },

  /** Make a piece of a draft, and have joe listen to it; its name. */
  async add({ title, recording, score, players, seconds }) {
    const { name } = await post('', { title, file: recording.name }, recording)
    if (score) await joe.give(name, score)
    await joe.run(name, { players, seconds })
    return name
  },

  give: (name, score) => post(`/${name}/score`, { file: score.name }, score),

  async run(name, { players, seconds }) {
    const { state } = await post(`/${name}/run`, { players, seconds })
    const piece = joe.pieces?.find(one => one.name === name)
    if (piece) Object.assign(piece, { state: state || 'running' })
    await joe.look()
  },

  async remove(name) {
    await ask(`/${name}`, { method: 'DELETE' })
    await joe.look()
  },
}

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
