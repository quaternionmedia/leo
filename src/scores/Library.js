/** Finding sheet music at IMSLP, and reading what has been added from there. */
import m from 'mithril'
import { editions, named, page, search, searchPage } from './imslp.mjs'
import { shelf } from './shelf'
import { AddPdf, out } from './Edition'
import { Paper } from './Paper'
import { Line, Page } from './Page'

/** What is in the box. */
let words = ''
/** What IMSLP was last asked for, and the works it had, by their titles. */
let sought = { words: '', works: null, problem: '' }
/** The work on show, and the editions of it there are. */
let shown = { work: '', editions: null, problem: '' }

async function seek(wanted = '') {
  if (wanted === sought.words) return
  words = wanted
  const asking = (sought = { words: wanted, works: null, problem: '' })
  if (!wanted) return
  try {
    asking.works = await search(wanted)
  } catch (error) {
    asking.problem = error.message
  }
  m.redraw()
}

async function show(work = '') {
  if (work === shown.work) return
  const asking = (shown = { work, editions: null, problem: '' })
  if (!work) return
  try {
    asking.editions = await editions(work)
  } catch (error) {
    asking.problem = error.message
  }
  m.redraw()
}

/** This page's address, with something in it changed. */
function to(change) {
  const { q, work } = m.route.param()
  return Object.fromEntries(
    Object.entries({ q, work, ...change }).filter(([, value]) => value),
  )
}

const Search = {
  view: () =>
    m(
      'form.search[role=search]',
      {
        onsubmit: event => {
          event.preventDefault()
          const wanted = words.trim()
          if (!wanted) return
          if (sought.problem) sought.words = '' // so that it is asked again
          m.route.set('/imslp', to({ q: wanted }))
        },
      },
      [
        m('input[type=search]', {
          'aria-label': 'A work or a composer',
          placeholder: 'Brahms symphony 4',
          value: words,
          oninput: event => (words = event.target.value),
        }),
        m('button', 'Search'),
      ],
    ),
}

const lines = titles =>
  titles.map(title => {
    const { work, composer } = named(title)
    return m(Line, {
      href: '/imslp',
      params: to({ work: title }),
      on: title === shown.work,
      title: work,
      under: composer,
    })
  })

const Found = {
  view: () => {
    const { words, works, problem } = sought
    if (!words) return
    const there = out(searchPage(words), 'Search on its own page')
    if (problem) return m('p.small', [problem, ' ', there, '.'])
    if (!works) return m('p.small', 'Asking IMSLP…')
    if (works.length) return lines(works)
    return m('p.small', [
      'IMSLP has no work with all of those words. ',
      there,
      '.',
    ])
  },
}

const OnTheShelf = {
  view: () => {
    const works = [...new Set(shelf.scores.map(({ work }) => work))].sort()
    return (
      works.length > 0 && m('section', [m('h2', 'On your shelf'), lines(works)])
    )
  },
}

/** The PDFs of the work that are on the shelf. */
const Yours = () => {
  let open = 0
  return {
    view: () => {
      const scores = shelf.of(shown.work)
      const score = scores.find(({ id }) => id === open)
      return m('section', [
        scores.length > 0 && m('h2', 'On your shelf'),
        scores.map(({ id, name }) =>
          m('.yours', [
            m('span', name),
            m(
              'button',
              { onclick: () => (open = id === open ? 0 : id) },
              id === open ? 'Close' : 'Read',
            ),
            m(
              'button',
              {
                'aria-label': `Remove ${name}`,
                onclick: () => shelf.remove(id),
              },
              'Remove',
            ),
          ]),
        ),
        score && m(Paper, { score, place: 'shelf' }),
        m(AddPdf, { work: shown.work }),
      ])
    },
  }
}

const Editions = {
  view: () => {
    const { editions, problem } = shown
    if (problem) return m('p.small', problem)
    if (!editions) return m('p.small', 'Asking IMSLP…')
    const parts = [...new Set(editions.map(({ part }) => part))]
    return parts.map(part =>
      m('section', [
        m('h2', part || 'Scores'),
        m(
          'ul.editions',
          editions
            .filter(edition => edition.part === part)
            .map(({ files, publisher, editor, copyright }) =>
              m('li', [
                m('strong', files.join(', ')),
                [...new Set([publisher, editor, copyright])].map(
                  said => said && m('span', said),
                ),
              ]),
            ),
        ),
      ]),
    )
  },
}

const Work = {
  view: () => {
    const { work, composer } = named(shown.work)
    return [
      m('header', [m('h1', work), m('p', composer)]),
      m('p', [
        out(page(shown.work), 'Open it at IMSLP'),
        ' to download the edition you want, then add its PDF to your shelf. Leo downloads nothing from IMSLP itself, and keeps your shelf in this browser.',
      ]),
      m(Yours),
      m(Editions),
    ]
  },
}

const Welcome = {
  view: () => [
    m('header', m('h1', 'Sheet music from IMSLP')),
    m('p', [
      out('https://imslp.org', 'IMSLP'),
      ' is a library of sheet music, most of it out of copyright. Search it for a work, see which editions there are, and keep the ones you download on your shelf here.',
    ]),
  ],
}

function follow({ attrs }) {
  seek(attrs.q)
  show(attrs.work)
}

export const Library = {
  oninit: vnode => {
    shelf.load()
    follow(vnode)
  },
  onbeforeupdate: follow,
  view: ({ attrs }) =>
    m(
      Page,
      { list: [m(Search), m(Found), m(OnTheShelf)] },
      attrs.work ? m(Work) : m(Welcome),
    ),
}
