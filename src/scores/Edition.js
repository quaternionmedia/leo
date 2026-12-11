/** A work's own sheet music: putting it on the shelf, and reading it there. */
import m from 'mithril'
import { page } from './imslp.mjs'
import { shelf } from './shelf'
import { Paper } from './Paper'

/** A link out of Leo. */
export const out = (href, text) =>
  m('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text)

/** Takes PDFs, dropped or chosen. attrs: work, its title at IMSLP. */
export const AddPdf = () => {
  let error = ''
  let over = false

  async function add(work, files) {
    error = ''
    try {
      for (const file of files) await shelf.add(work, file)
    } catch (problem) {
      error = problem.message
    }
    m.redraw()
  }

  return {
    view: ({ attrs: { work } }) =>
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
            add(work, [...event.dataTransfer.files])
          },
        },
        [
          m('span', 'Drop its PDF here, or choose it'),
          m('input[type=file][multiple]', {
            accept: 'application/pdf,.pdf',
            onchange: event => {
              add(work, [...event.target.files])
              event.target.value = ''
            },
          }),
          error && m('strong[role=alert]', error),
        ],
      ),
  }
}

/** One edition of a work, of those on the shelf, or how to come by one. */
export const Edition = () => {
  let chosen = 0
  return {
    /** attrs: work; place, what the page it is open at is remembered for. */
    view: ({ attrs: { work, place } }) => {
      const scores = shelf.of(work)
      if (!scores.length) {
        return m('.get', [
          m('p', [
            out(page(work), 'Open it at IMSLP'),
            ', download the edition you want, and add its PDF. Leo downloads nothing from IMSLP itself.',
          ]),
          m(AddPdf, { work }),
        ])
      }
      const score = scores.find(({ id }) => id === chosen) || scores[0]
      return m('.read', [
        scores.length > 1 &&
          m(
            'select',
            {
              'aria-label': 'Which edition',
              value: score.id,
              onchange: event => (chosen = +event.target.value),
            },
            scores.map(({ id, name }) => m('option', { value: id }, name)),
          ),
        m(Paper, { score, place }),
      ])
    },
  }
}
