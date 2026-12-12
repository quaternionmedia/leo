/** What joe has of a piece so far, as a piano roll that fills in as it listens. */
import m from 'mithril'
import { has, noteAt, playing, roll, told } from './soFar.mjs'

/** The colours of scores.css, by name, as a canvas takes them. */
function inks(canvas) {
  const style = getComputedStyle(canvas)
  const ink = name => style.getPropertyValue(`--c-${name}`).trim()
  return {
    plot: ink('roll'),
    ahead: ink('roll-ahead'),
    rule: ink('roll-rule'),
    bar: ink('roll-bar'),
    phrase: ink('roll-phrase'),
    passage: ink('roll-passage'),
    word: ink('roll-word'),
    here: ink('roll-here'),
    '': ink('unjudged'),
    strings: ink('strings'),
    woodwinds: ink('woodwinds'),
    brass: ink('brass'),
    piano: ink('piano'),
    organ: ink('organ'),
    font: `11px ${style.fontFamily}`,
  }
}

/** Draw a roll on a canvas, sharp on any screen; where everything went. */
function paint(canvas, soFar) {
  const { width, height } = canvas.getBoundingClientRect()
  const sharp = window.devicePixelRatio || 1
  canvas.width = Math.round(width * sharp)
  canvas.height = Math.round(height * sharp)
  const drawn = roll(soFar, width, height)
  const pen = canvas.getContext('2d')
  const ink = inks(canvas)
  const { left, top, wide, tall } = drawn.plot
  pen.scale(sharp, sharp)
  pen.clearRect(0, 0, width, height)
  pen.fillStyle = ink.plot
  pen.fillRect(left, top, wide, tall)
  if (drawn.heard !== null) {
    pen.fillStyle = ink.ahead
    pen.fillRect(drawn.heard, top, left + wide - drawn.heard, tall)
  }

  pen.font = ink.font
  pen.textBaseline = 'middle'
  pen.textAlign = 'right'
  for (const { y, name } of drawn.octaves) {
    pen.fillStyle = ink.rule
    pen.fillRect(left, Math.round(y) - 1, wide, 1)
    pen.fillStyle = ink.word
    pen.fillText(
      name,
      left - 6,
      Math.max(top + 5, y - Math.max(5, drawn.key / 2)),
    )
  }
  pen.fillStyle = ink.bar
  for (const x of drawn.bars) pen.fillRect(Math.round(x), top, 1, tall)
  pen.fillStyle = ink.phrase
  for (const x of drawn.phrases) pen.fillRect(Math.round(x), top, 1, tall)
  pen.fillStyle = ink.passage
  for (const x of drawn.passages) pen.fillRect(Math.round(x) - 1, top, 2, tall)

  for (const note of drawn.notes) {
    pen.globalAlpha = 0.55 + 0.45 * note.loud
    pen.fillStyle = ink[note.section] || ink['']
    pen.fillRect(note.x, note.y, note.wide, note.tall)
  }
  pen.globalAlpha = 1
  if (drawn.heard !== null) {
    pen.fillStyle = ink.here
    pen.fillRect(Math.round(drawn.heard) - 1, top, 2, tall)
  }

  pen.fillStyle = ink.word
  pen.textBaseline = 'alphabetic'
  drawn.times.forEach(({ x, name }, place) => {
    pen.textAlign = place ? 'center' : 'left'
    if (x + 14 <= left + wide) pen.fillText(name, x, height - 4)
  })
  return drawn
}

/** attrs: soFar, what joe says it has. */
export const Live = () => {
  let canvas = null
  let drawn = null
  let painted = null
  let sized = null
  /** The note pointed at, among those of what was painted. */
  let pointed = -1

  function repaint(soFar) {
    drawn = paint(canvas, soFar)
    painted = soFar
    pointed = -1
  }

  return {
    oncreate: ({ dom, attrs }) => {
      canvas = dom.querySelector('canvas')
      repaint(attrs.soFar)
      sized = new ResizeObserver(() => painted && repaint(painted))
      sized.observe(canvas)
    },
    onupdate: ({ attrs }) => attrs.soFar !== painted && repaint(attrs.soFar),
    onremove: () => sized?.disconnect(),
    view: ({ attrs: { soFar } }) => {
      const players = playing(soFar)
      const note = soFar === painted ? soFar.notes[pointed] : null
      return m('figure.live', [
        m('figcaption', [
          'What joe has so far',
          m('span.live__has', has(soFar)),
        ]),
        m('canvas', {
          role: 'img',
          'aria-label': `A piano roll of what joe has so far: ${has(soFar) || 'nothing yet'}.`,
          onpointermove: event => {
            const box = canvas.getBoundingClientRect()
            const now = drawn
              ? noteAt(drawn, event.clientX - box.left, event.clientY - box.top)
              : -1
            event.redraw = now !== pointed
            pointed = now
          },
          onpointerleave: event => {
            event.redraw = pointed !== -1
            pointed = -1
          },
        }),
        m('.live__under', [
          players.length > 1 &&
            m(
              'ul.live__players',
              players.map(section =>
                m('li', [m(`i.live__ink.${section}`), section]),
              ),
            ),
          m(
            'p.small',
            note
              ? told(note)
              : soFar.settled
                ? soFar.phrases?.length
                  ? 'Each note joe hears, by when it sounds and how high, with a line where each bar begins, a lighter one at a phrase and the lightest at a passage. Point at a note to read it.'
                  : 'Each note joe hears, by when it sounds and how high. Point at one to read it.'
                : 'The notes of what joe has heard so far. The rest of the recording may yet change a few.',
          ),
        ]),
      ])
    },
  }
}
