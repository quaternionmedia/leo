/** Each piece of a set beside a transcription of it: to hear, and to read. */
import m from 'mithril'
import { Sheet } from './Sheet'
import { sound } from './sound'
import { feedback, VERDICTS } from './feedback'
import { shelf } from './shelf'
import { Edition, out } from './Edition'
import { Line, Page } from './Page'

/** Where the set is served from: see LEO_COMPARE in vite.config.js. */
const SET = new URL('../compared/', location.href.split('#')[0]).href
const SIZES = {
  solo: 'Solo',
  'small ensemble': 'Small ensembles',
  'medium ensemble': 'Medium ensembles',
  'large ensemble': 'Large ensembles',
}
const SECONDS_SHOWN = 8 // of music on a sheet, when no one has said otherwise

let pieces = null
let problem = ''
let piece = null
/** The first bar on show, how many are, and whether they turn as the music plays. */
let first = 0
let count = 4
let following = true
let copied = false
/** Whether the score is a printed edition. */
let printed = false

async function load() {
  if (pieces) return
  try {
    const answer = await fetch(`${SET}baseline.json`)
    if (!answer.ok) throw new Error('There is no set to compare.')
    pieces = (await answer.json()).pieces
  } catch {
    pieces = []
    problem = 'There is no set to compare here.'
  }
  m.redraw()
}

function open(name) {
  const next = pieces.find(one => one.name === name) || pieces[0]
  if (!next || next === piece) return
  piece = next
  first = 0
  const lasts = piece.bars.at(-1).second / Math.max(1, piece.bars.length - 1)
  count = Math.min(8, Math.max(2, Math.round(SECONDS_SHOWN / (lasts || 2))))
  sound.load({
    recording: SET + piece.recording,
    joe: SET + piece.joe.audio,
  })
}

/** The bar the music has got to. */
const barNow = () =>
  Math.max(
    0,
    piece.bars.findLastIndex(bar => bar.second <= sound.at + 0.05),
  )

const turnTo = bar =>
  (first = Math.min(Math.max(0, bar), Math.max(0, piece.bars.length - 1)))

/** Go to a bar: show it, and play on from it. */
function goTo(bar) {
  turnTo(Math.floor(bar / count) * count)
  sound.seek(Math.max(0, piece.bars[bar].second))
}

function turn(by) {
  goTo(Math.min(piece.bars.length - 1, Math.max(0, first + by * count)))
}

function onkey(event) {
  if (!piece || /^(input|textarea|select)$/i.test(event.target.tagName)) return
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
const clock = seconds =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

const Pieces = {
  view: () =>
    Object.entries(SIZES).map(([size, label]) => {
      const these = pieces.filter(one => one.size === size)
      return (
        these.length > 0 &&
        m('section', [
          m('h2', label),
          these.map(one =>
            m(Line, {
              href: `/compare/${one.name}`,
              on: one === piece,
              title: one.title,
              under: feedback.of(one.name).verdict,
              score: Math.round(one.notes.f1 * 100),
              hint: 'How right its notes are, of 100',
            }),
          ),
        ])
      )
    }),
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
      m('div', [m('h3', title), m('p', under)]),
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

/** The whole excerpt, a cell a bar, as full as joe's notes in it are right. */
const Bars = {
  view: () =>
    m(
      '.bars',
      { 'aria-label': 'Bars, the fuller the better' },
      piece.bars.map((bar, place) => {
        const all = bar.due + bar.found
        const share = all ? (2 * bar.right) / all : 1
        return m(
          'button.bars__one',
          {
            key: place,
            class: [
              place >= first && place < first + count ? 'shown' : '',
              place === barNow() ? 'now' : '',
            ].join(' '),
            title: `Bar ${bar.number}: joe has ${bar.right} of its ${bar.due} notes, and ${bar.found - bar.right} that are not in it`,
            'aria-label': `Bar ${bar.number}, ${percent(share)} right`,
            onclick: () => goTo(place),
          },
          m('span', { style: { height: percent(share) } }),
        )
      }),
    ),
}

const Turning = {
  view: () => {
    const last = Math.min(first + count, piece.bars.length) - 1
    const shown = [piece.bars[first].number, piece.bars[last].number]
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
          disabled: last === piece.bars.length - 1,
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
          disabled: !feedback.text(pieces),
          onclick: async () => {
            await navigator.clipboard.writeText(feedback.text(pieces))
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

const Piece = {
  view: () => {
    const last = Math.min(first + count, piece.bars.length) - 1
    const now = barNow()
    const sheet = {
      bars: [first, last],
      scale: piece.size === 'large ensemble' ? 30 : 40,
      now,
    }
    const { f1, precision, recall } = piece.notes
    return [
      m('header', [
        m('h1', piece.title),
        m('p', [
          `joe finds ${percent(recall)} of the notes, and ${percent(precision)} of what it writes is right: `,
          m(
            'strong',
            { title: 'Their harmonic mean, F1' },
            `${Math.round(f1 * 100)} of 100`,
          ),
          '.',
        ]),
      ]),
      m('.side-by-side', [
        m(Listen, {
          which: 'recording',
          title: 'The recording',
          under: [piece.by, ', ', out(piece.page, piece.licence)],
        }),
        m(Listen, {
          which: 'joe',
          title: 'joe’s MIDI',
          under: 'the same minute, as joe wrote it down',
          also: m(
            'a.listen__get',
            { href: SET + piece.joe.midi, download: `${piece.name}.mid` },
            '.mid',
          ),
        }),
      ]),
      m(Transport),
      m(Bars),
      m(Turning),
      m('.side-by-side', [
        m(Score, { ...sheet, place: 'score', url: SET + piece.score }),
        m('figure', [
          m('figcaption', 'What joe heard'),
          m(Sheet, { ...sheet, place: 'joe', url: SET + piece.joe.score }),
        ]),
      ]),
      m(
        'p.small',
        'Both are at the pitch they sound. joe hears notes but no beat, so the bars of its sheet are the score’s, and a held note is cut at the next one on its stave.',
      ),
      m(Feedback),
    ]
  },
}

export const Compare = {
  oninit: () => {
    load()
    shelf.load()
  },
  oncreate: () => addEventListener('keydown', onkey),
  onremove: () => {
    removeEventListener('keydown', onkey)
    sound.stop()
  },
  view: ({ attrs }) => {
    if (!pieces) return m(Page, m('p.word', 'Opening the set…'))
    if (!pieces.length) {
      return m(
        Page,
        m('.word', [
          m('p', problem),
          m('p', [
            'Start Leo with ',
            m('code', 'LEO_COMPARE'),
            ' naming the folder that holds one.',
          ]),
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
