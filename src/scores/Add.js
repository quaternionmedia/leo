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
/** joe's Library: its recordings once asked for, or why they could not be. */
let library = { files: null, problem: '' }
/** The recording being taken from it. */
let taking = ''

async function seeLibrary() {
  try {
    library = { files: await joe.library(), problem: '' }
  } catch (error) {
    library = { files: library.files, problem: error.message }
  }
  m.redraw()
}

/** A recording in joe's Library, made a draft as a file dropped is. */
async function takeFrom(name) {
  taking = name
  problem = ''
  try {
    take([await joe.recorded(name)])
  } catch (error) {
    problem = error.message
  }
  taking = ''
  m.redraw()
}

const kilobytes = bytes =>
  bytes >= 2 ** 20 ? `${(bytes / 2 ** 20).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`

/** The recordings on joe's own page, any of them to be a piece. */
const FromLibrary = {
  oninit: seeLibrary,
  view: () =>
    m('section.from-library', { 'aria-labelledby': 'from-library' }, [
      m('h2#from-library', 'From joe’s Library'),
      m(
        'p.small',
        'The recordings on joe’s own page, made there or put in its Data/Audio. One taken is a draft here, as a file dropped is.',
      ),
      library.problem
        ? m('p.problem', { role: 'status' }, [
            library.problem,
            ' ',
            m('button[type=button]', { onclick: seeLibrary }, 'Ask again'),
          ])
        : !library.files
          ? m('p.word', 'Asking joe…')
          : !library.files.length
            ? m('p.small', 'joe’s Library has no recordings.')
            : m(
                'ul.from-library__list',
                library.files.map(({ name, size }) =>
                  m('li', { key: name }, [
                    m('span.from-library__name', { title: name }, name),
                    m('span.small', kilobytes(size)),
                    m(
                      'button[type=button]',
                      {
                        disabled: !!taking || giving,
                        'aria-label': `Take ${name}`,
                        onclick: () => takeFrom(name),
                      },
                      taking === name ? 'Taking…' : 'Take it',
                    ),
                  ]),
                ),
              ),
    ]),
}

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
      m(FromLibrary),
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
