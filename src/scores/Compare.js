/** Each piece of a set beside a transcription of it: to hear, and to read. */
import m from 'mithril'
import { Choice, joe, Silent } from './joe'
import { barAt, barsWith, phraseAt, phrasesOver } from './music.mjs'
import { atMost, found, stamp } from './pieces.mjs'
import { Sheet } from './Sheet'
import { sound } from './sound'
import { feedback, VERDICTS } from './feedback'
import { shelf } from './shelf'
import { Edition, out } from './Edition'
import { Line, Page } from './Page'
import { Live } from './Live'
import { clock, doing } from './soFar.mjs'

const SIZES = {
  added: 'Added',
  solo: 'Solo',
  'small ensemble': 'Small ensembles',
  'medium ensemble': 'Medium ensembles',
  'large ensemble': 'Large ensembles',
}
const SECONDS_SHOWN = 8 // of music on a sheet, when no one has said otherwise
const LISTED = 100 // pieces of each size at most, beside the one open

let piece = null
/** Which piece is open, and which run of it. */
let opened = ''
/** Its bars: the score's, or joe's where there is no score. */
let bars = []
/** The first bar on show, how many are, and whether they turn as the music plays. */
let first = 0
let count = 4
let following = true
let copied = false
/** Whether the score is a printed edition. */
let printed = false

function open(name) {
  const listed = joe.pieces.find(one => one.name === name) || joe.pieces[0]
  const whole = joe.whole(listed)
  piece = whole ? { ...whole, state: listed.state } : listed
  joe.watch(piece.state === 'running' ? piece.name : '')
  bars = piece.bars || piece.joe?.bars || []
  const now = `${piece.name} ${stamp(piece)} ${bars.length}`
  if (now === opened) return
  opened = now
  error = ''
  removing = false
  asked = { players: piece.players, seconds: piece.seconds }
  first = 0
  sound.load(
    bars.length
      ? {
          recording: joe.url(piece, piece.recording),
          joe: joe.url(piece, piece.joe.audio),
        }
      : {},
  )
  if (!bars.length) return
  const lasts = bars.at(-1).second / Math.max(1, bars.length - 1)
  count = Math.min(8, Math.max(2, Math.round(SECONDS_SHOWN / (lasts || 2))))
}

/** The bar the music has got to. */
const barNow = () => barAt(bars, sound.at)

const turnTo = bar =>
  (first = Math.min(Math.max(0, bar), Math.max(0, bars.length - 1)))

/** Go to a bar: show it, and play on from it. */
function goTo(bar) {
  turnTo(Math.floor(bar / count) * count)
  sound.seek(Math.max(0, bars[bar].second))
}

function turn(by) {
  goTo(Math.min(bars.length - 1, Math.max(0, first + by * count)))
}

function onkey(event) {
  if (!bars.length || /^(input|textarea|select)$/i.test(event.target.tagName))
    return
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const other = sound.which === 'joe' ? 'recording' : 'joe'
  const does = {
    // A button answers to the space bar itself.
    ' ': event.target.tagName === 'BUTTON' ? null : sound.toggle,
    x: () => sound.hear(other),
    ArrowLeft: () => turn(-1),
    ArrowRight: () => turn(1),
  }[event.key]
  if (!does) return
  event.preventDefault()
  does()
  m.redraw()
}

const percent = share => `${Math.round(share * 100)}%`

const STATES = { waiting: 'Waiting its turn', running: 'joe is listening…' }

/** What is to be said of a piece, under its title. */
const under = one =>
  STATES[one.state] ||
  (one.problem
    ? 'could not be listened to'
    : one.joe
      ? feedback.of(one.name).verdict
      : 'not listened to yet')

/** What is searched for among the pieces. */
let search = ''

/** The pieces, by size, those added last first; so many of each, and the one open. */
const Pieces = {
  view: () => [
    joe.pieces.length > 12 &&
      m(
        '.search',
        m('input[type=search]', {
          'aria-label': 'Find a piece',
          placeholder: `Find one of ${joe.pieces.length} pieces`,
          value: search,
          oninput: event => (search = event.target.value),
        }),
      ),
    !found(joe.pieces, search).length &&
      m('p.small', 'No piece has that in its title.'),
    Object.entries(SIZES).map(([size, label]) => {
      const these = found(
        joe.pieces.filter(one => one.size === size),
        search,
      )
      if (size === 'added') these.reverse()
      const { shown, more } = atMost(these, LISTED)
      const chosen = these.find(one => one.name === piece.name)
      if (chosen && !shown.includes(chosen)) shown.push(chosen)
      return (
        these.length > 0 &&
        m('section', [
          m('h2', label),
          shown.map(one =>
            m(Line, {
              key: one.name,
              href: `/compare/${one.name}`,
              on: one.name === piece.name,
              title: one.title,
              under: under(one),
              score: one.notes && Math.round(one.notes.f1 * 100),
              hint: 'How right its notes are, of 100',
            }),
          ),
          more > 0 && m('p.small', `and ${more} more: find them by name`),
        ])
      )
    }),
  ],
}

const Listen = {
  view: ({ attrs: { which, title, under, also } }) => {
    const on = sound.which === which && sound.playing
    return m('.listen', { class: sound.which === which ? 'on' : '' }, [
      m(
        'button.listen__play',
        {
          'aria-label': `${on ? 'Pause' : 'Play'} ${title}`,
          onclick: () => (on ? sound.stop() : sound.hear(which)),
        },
        on ? '❚❚' : '▶',
      ),
      m('div', [
        m('h3', title),
        m('p', under),
        sound.which === which && sound.problem && m('p.problem', { role: 'status' }, sound.problem),
      ]),
      also,
    ])
  },
}

const Transport = {
  view: () =>
    m('.transport', [
      m('input[type=range]', {
        'aria-label': 'Where in the music',
        min: 0,
        max: sound.length || 60,
        step: 0.1,
        value: sound.at,
        oninput: event => {
          sound.seek(+event.target.value)
          if (following) turnTo(Math.floor(barNow() / count) * count)
        },
      }),
      m('output', `${clock(sound.at)} / ${clock(sound.length)}`),
    ]),
}

/** The phrases joe hears, over the bars each lasts: a passage's first has its letter. */
const Marks = {
  view: () => {
    const over = phrasesOver(
      piece.joe.phrases || [],
      piece.joe.passages || [],
      bars,
    )
    if (!over.length) return null
    const now = phraseAt(over, sound.at)
    return m(
      '.marks',
      {
        'aria-label': 'The phrases joe hears',
        style: {
          gridTemplateColumns: `repeat(${bars.length}, minmax(2px, 1fr))`,
        },
      },
      over.map((one, place) =>
        m(
          'button.marks__one',
          {
            key: one.name,
            class: [one.passage ? 'passage' : '', place === now ? 'now' : '']
              .join(' ')
              .trim(),
            style: { gridColumn: `${one.from + 1} / ${one.to + 1}` },
            title: `${one.passage ? 'Passage' : 'Phrase'} ${one.name}, from ${clock(one.second)}`,
            'aria-label': `${one.passage ? 'Passage' : 'Phrase'} ${one.name}`,
            onclick: () => {
              turnTo(Math.floor(one.from / count) * count)
              sound.seek(Math.max(0, one.second))
            },
          },
          one.name,
        ),
      ),
    )
  },
}

/** The whole excerpt, a cell a bar, as full as joe's notes in it are right. */
const Bars = {
  view: () =>
    m(
      '.bars',
      { 'aria-label': piece.bars ? 'Bars, the fuller the better' : 'Bars' },
      bars.map((bar, place) => {
        const all = bar.due + bar.found
        const share = all ? (2 * bar.right) / all : 1
        const judged = bar.due !== undefined
        return m(
          'button.bars__one',
          {
            key: place,
            class: [
              place >= first && place < first + count ? 'shown' : '',
              place === barNow() ? 'now' : '',
            ].join(' '),
            title: judged
              ? `Bar ${bar.number}: joe has ${bar.right} of its ${bar.due} notes, and ${bar.found - bar.right} that are not in it`
              : `Bar ${bar.number}`,
            'aria-label': judged
              ? `Bar ${bar.number}, ${percent(share)} right`
              : `Bar ${bar.number}`,
            onclick: () => goTo(place),
          },
          m('span', { style: { height: judged ? percent(share) : '20%' } }),
        )
      }),
    ),
}

const Turning = {
  view: () => {
    const last = Math.min(first + count, bars.length) - 1
    const shown = [bars[first].number, bars[last].number]
    return m('.turning', [
      m(
        'button',
        {
          disabled: first === 0,
          onclick: () => turn(-1),
          'aria-label': 'Earlier bars',
        },
        '◀',
      ),
      m(
        'strong',
        shown[0] === shown[1] ? `Bar ${shown[0]}` : `Bars ${shown.join('–')}`,
      ),
      m(
        'button',
        {
          disabled: last === bars.length - 1,
          onclick: () => turn(1),
          'aria-label': 'Later bars',
        },
        '▶',
      ),
      m('label', [
        'at a time ',
        m(
          'select',
          {
            value: count,
            onchange: event => (
              (count = +event.target.value),
              turnTo(Math.floor(first / count) * count)
            ),
          },
          [1, 2, 3, 4, 5, 6, 7, 8, 12, 16].map(n =>
            m('option', { value: n }, n),
          ),
        ),
      ]),
      m('label', [
        m('input[type=checkbox]', {
          checked: following,
          onchange: event => (following = event.target.checked),
        }),
        ' turn as it plays',
      ]),
      piece.score &&
        m('span.legend', [
          m('i.legend__right'),
          'joe has it',
          m('i.legend__wrong'),
          'missed, or not in the score',
        ]),
    ])
  },
}

const Feedback = {
  view: () => {
    const { verdict, note } = feedback.of(piece.name)
    return m('.feedback', [
      m('h3', 'How is it?'),
      m(
        '.feedback__verdicts',
        VERDICTS.map(one =>
          m(
            'button',
            {
              class: one === verdict ? 'on' : '',
              'aria-pressed': String(one === verdict),
              onclick: () =>
                feedback.give(piece.name, {
                  verdict: one === verdict ? '' : one,
                }),
            },
            one,
          ),
        ),
      ),
      m('textarea', {
        'aria-label': 'What is wrong with it, or right',
        placeholder: 'What is wrong with it, or right?',
        rows: 2,
        value: note,
        oninput: event =>
          feedback.give(piece.name, { note: event.target.value }),
      }),
      m(
        'button.feedback__copy',
        {
          disabled: !feedback.text(joe.pieces),
          onclick: async () => {
            await navigator.clipboard.writeText(feedback.text(joe.pieces))
            copied = true
            m.redraw()
            setTimeout(() => ((copied = false), m.redraw()), 2000)
          },
        },
        copied ? 'Copied' : 'Copy all feedback',
      ),
    ])
  },
}

/** The score, engraved or as an edition on the shelf has it. */
const Score = {
  view: ({ attrs }) =>
    m('figure', [
      m('figcaption', [
        'The score',
        piece.imslp &&
          m(
            '.kinds',
            ['Engraved', 'From IMSLP'].map((name, kind) =>
              m(
                'button',
                {
                  class: +printed === kind ? 'on' : '',
                  'aria-pressed': String(+printed === kind),
                  onclick: () => (printed = kind === 1),
                },
                name,
              ),
            ),
          ),
      ]),
      printed && piece.imslp
        ? m(Edition, { work: piece.imslp, place: piece.name })
        : m(Sheet, attrs),
    ]),
}

/** What joe is to be told, the next time it listens to this piece. */
let asked = { players: '', seconds: 60 }
/** Whether it is to be removed, when that is said again. */
let removing = false
let error = ''

/** Ask joe for something, and say what went wrong if anything did. */
async function have(does) {
  error = ''
  try {
    await does()
  } catch (problem) {
    error = problem.message
  }
  m.redraw()
}

/** Listening again to a piece that was added, or doing without it. */
const Again = {
  view: () =>
    m('fieldset.again', { disabled: !!piece.state }, [
      m(Choice, {
        label: 'Played by',
        of: joe.players,
        value: asked.players,
        on: players => (asked.players = players),
      }),
      m(Choice, {
        label: 'Listen to',
        of: joe.lengths,
        value: asked.seconds,
        on: seconds => (asked.seconds = seconds),
      }),
      m(
        'button',
        { onclick: () => have(() => joe.run(piece.name, asked)) },
        'Listen again',
      ),
      !piece.state &&
        m('label.file', [
          piece.score ? 'Another score' : 'Add its score',
          m('input[type=file]', {
            accept: joe.scores.join(),
            onchange: event => {
              const score = event.target.files[0]
              event.target.value = ''
              if (score)
                have(async () => {
                  await joe.give(piece.name, score)
                  await joe.run(piece.name, asked)
                })
            },
          }),
        ]),
      m(
        'button.again__remove',
        {
          onclick: () => {
            if (removing)
              have(async () => {
                await joe.remove(piece.name)
                m.route.set('/compare')
              })
            removing = !removing
          },
        },
        removing ? 'Remove it for good' : 'Remove',
      ),
    ]),
}

/** What joe has so far of the piece open, while it listens to it. */
const soFar = () =>
  piece.state === 'running' && joe.soFar?.name === piece.name ? joe.soFar : null

/** How right joe is, or how it is getting on. */
const Said = {
  view: () => {
    const { state, problem, notes, alike } = piece
    const said = []
    if (state)
      said.push(m('p[role=status]', soFar() ? doing(soFar()) : STATES[state]))
    else if (problem) said.push(m('p.problem[role=alert]', problem))
    if (error) said.push(m('p.problem[role=alert]', error))
    if (notes)
      said.push(
        m('p', [
          `joe finds ${percent(notes.recall)} of the notes, and ${percent(notes.precision)} of what it writes is right: `,
          m(
            'strong',
            { title: 'Their harmonic mean, F1' },
            `${Math.round(notes.f1 * 100)} of 100`,
          ),
          '.',
        ]),
      )
    if (alike === false)
      said.push(
        m(
          'p.problem',
          'The score does not look to be of this recording, so what is right and wrong means little.',
        ),
      )
    const unasked = joe.wholeProblem(piece)
    // Said over the page already when joe is not answering at all.
    if (unasked && !joe.problem)
      said.push(m('p.problem', { role: 'status' }, `joe did not say all of this piece: ${unasked}`))
    return said
  },
}

const Piece = {
  view: () => {
    const head = m('header', [
      m('h1', piece.title),
      m(Said),
      piece.size === 'added' && m(Again),
    ])
    const live = soFar() && m(Live, { soFar: soFar() })
    if (!bars.length) return [head, live]
    const shown = [first, Math.min(first + count, bars.length) - 1]
    const scale = piece.size === 'large ensemble' ? 30 : 40
    const credit = [piece.by, piece.page && out(piece.page, piece.licence)]
    return [
      head,
      live,
      m('.side-by-side', [
        m(Listen, {
          which: 'recording',
          title: 'The recording',
          under: credit
            .filter(Boolean)
            .flatMap((one, n) => (n ? [', ', one] : one)),
        }),
        m(Listen, {
          which: 'joe',
          title: 'joe’s MIDI',
          under: 'the same, as joe wrote it down',
          also: m(
            'a.listen__get',
            {
              href: joe.url(piece, piece.joe.midi),
              download: `${piece.name}.mid`,
            },
            '.mid',
          ),
        }),
      ]),
      m(Transport),
      m(Marks),
      m(Bars),
      m(Turning),
      m(piece.score ? '.side-by-side' : '.alone', [
        piece.score &&
          m(Score, {
            bars: shown,
            scale,
            now: barNow(),
            place: 'score',
            url: joe.url(piece, piece.score),
          }),
        m('figure', [
          m('figcaption', 'What joe heard'),
          m(Sheet, {
            bars: barsWith(piece.joe.bars, bars, shown),
            scale,
            now: barAt(piece.joe.bars, sound.at),
            place: 'joe',
            url: joe.url(piece, piece.joe.score),
          }),
        ]),
      ]),
      m(
        'p.small',
        piece.score
          ? 'Both are at the pitch they sound. joe’s is on the bars joe hears, which may not be the score’s, and shows those that sound meanwhile. A held note is cut at the next one on its stave.'
          : 'It is at the pitch it sounds, on the bars joe hears. A held note is cut at the next one on its stave.',
      ),
      m(Feedback),
    ]
  },
}

export const Compare = {
  oninit: () => {
    joe.look()
    shelf.load()
  },
  oncreate: () => addEventListener('keydown', onkey),
  onremove: () => {
    removeEventListener('keydown', onkey)
    sound.stop()
    joe.watch()
  },
  view: ({ attrs }) => {
    if (!joe.pieces) return m(Page, m('p.word', 'Asking joe…'))
    if (!joe.pieces.length) {
      return m(
        Page,
        joe.problem
          ? m(Silent)
          : m('p.word', [
              'joe has no pieces yet. ',
              m(m.route.Link, { href: '/add' }, 'Add one'),
              '.',
            ]),
      )
    }
    open(attrs.name)
    if (following && sound.playing) {
      const now = barNow()
      if (now < first || now >= first + count)
        turnTo(Math.floor(now / count) * count)
    }
    return m(Page, { list: m(Pieces) }, m(Piece))
  },
}
