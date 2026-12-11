/** Recordings given to joe to listen to, each with its score when there is one. */
import m from 'mithril'
import { Choice, joe, Silent } from './joe'
import { drafted } from './music.mjs'
import { Page } from './Page'

/** Pieces that are yet to be given to joe. */
let drafts = []
/** Files that could not be used, or why. */
let problem = ''
/** Whether files are being given to joe. */
let giving = false
let over = false

function take(files) {
  const found = drafted(drafts, files, joe)
  drafts = found.drafts.map(one => ({ players: '', seconds: 60, ...one }))
  problem = found.left.length
    ? `Of no use here, or of which recording is not clear: ${found.left
        .map(({ name }) => name)
        .join(', ')}.`
    : ''
}

/** Give joe every draft, in turn, and go to the first of them. */
async function give() {
  giving = true
  problem = ''
  let first = ''
  try {
    while (drafts.length) {
      const name = await joe.add(drafts[0])
      first ||= name
      drafts.shift()
      m.redraw()
    }
  } catch (error) {
    problem = error.message
  }
  giving = false
  if (first && !problem) m.route.set(`/compare/${first}`)
  else m.redraw()
}

const Draft = {
  view: ({ attrs: { draft, place } }) =>
    m('fieldset.draft', { disabled: giving }, [
      m('label.draft__title', [
        'Title',
        m('input[type=text]', {
          value: draft.title,
          maxlength: 200,
          oninput: event => (draft.title = event.target.value),
        }),
      ]),
      m('p', ['Recording: ', m('strong', draft.recording.name)]),
      m('p', [
        'Score: ',
        draft.score
          ? m('strong', draft.score.name)
          : 'none, so joe is not marked',
        ' ',
        m('label.file', [
          draft.score ? 'change it' : 'add one',
          m('input[type=file]', {
            accept: joe.scores.join(),
            onchange: event => {
              draft.score = event.target.files[0] || draft.score
              event.target.value = ''
            },
          }),
        ]),
      ]),
      m('.draft__said', [
        m(Choice, {
          label: 'Played by',
          of: joe.players,
          value: draft.players,
          on: players => (draft.players = players),
        }),
        m(Choice, {
          label: 'Listen to',
          of: joe.lengths,
          value: draft.seconds,
          on: seconds => (draft.seconds = seconds),
        }),
        m(
          'button[type=button]',
          { onclick: () => drafts.splice(place, 1) },
          'Leave it out',
        ),
      ]),
    ]),
}

export const Add = {
  oninit: joe.look,
  view: () => {
    if (!joe.pieces) return m(Page, m('p.word', 'Asking joe…'))
    if (!joe.recordings.length) return m(Page, m(Silent))
    const ready = drafts.length > 0 && drafts.every(one => one.title.trim())
    return m(Page, [
      m('header', [
        m('h1', 'Add pieces'),
        m(
          'p',
          'joe listens to each recording, and writes its notes down to hear and to read. With its score, joe’s notes are marked against it.',
        ),
      ]),
      m(
        'label.add',
        {
          class: over ? 'over' : '',
          ondragover: event => {
            event.preventDefault()
            event.redraw = !over
            over = true
          },
          ondragleave: () => (over = false),
          ondrop: event => {
            event.preventDefault()
            over = false
            take([...event.dataTransfer.files])
          },
        },
        [
          m('span', 'Drop recordings and their scores here, or choose them'),
          m(
            'p.small',
            `Recordings are ${joe.recordings.join(' ')}, scores MusicXML or MIDI (${joe.scores.join(' ')}). A score goes with the recording named as it is.`,
          ),
          m('input[type=file][multiple]', {
            accept: [...joe.recordings, ...joe.scores].join(),
            onchange: event => {
              take([...event.target.files])
              event.target.value = ''
            },
          }),
        ],
      ),
      problem && m('p.problem[role=alert]', problem),
      drafts.map((draft, place) =>
        m(Draft, { key: draft.recording.name + place, draft, place }),
      ),
      drafts.length > 0 &&
        m(
          'p',
          m(
            'button.give',
            { disabled: giving || !ready, onclick: give },
            giving ? 'Giving them to joe…' : 'Have joe listen',
          ),
        ),
    ])
  },
}
