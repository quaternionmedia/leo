/** What every page has: the way to the others, and a list beside what is on show. */
import m from 'mithril'
import { joe, Silent } from './joe.js'

const PAGES = { '/compare': 'Compare', '/add': 'Add', '/imslp': 'IMSLP' }

/** attrs: list, what is beside the page. */
export const Page = {
  view: ({ attrs: { list } = {}, children }) =>
    m('.page', [
      m('.rail', [
        m(
          'nav.rail__pages',
          { 'aria-label': 'Pages' },
          Object.entries(PAGES).map(([href, name]) => {
            const on = (m.route.get() || '').startsWith(href)
            return m(
              m.route.Link,
              {
                href,
                class: on ? 'on' : '',
                'aria-current': on ? 'page' : undefined,
              },
              name,
            )
          }),
        ),
        list,
      ]),
      m('main.piece', [
        // Once there are pieces to show, joe going quiet is said over them.
        joe.problem && joe.pieces?.length ? m('.problem.page__problem', { role: 'status' }, m(Silent)) : null,
        children,
      ]),
    ]),
}

/** A line of the list. attrs: href, params, on, title, under, score, hint. */
export const Line = {
  view: ({ attrs: { href, params, on, title, under, score, hint } }) =>
    m(
      m.route.Link,
      {
        href,
        params,
        class: on ? 'rail__one on' : 'rail__one',
        'aria-current': on ? 'true' : undefined,
      },
      [
        m('span', title),
        score !== undefined && m('span.rail__score', { title: hint }, score),
        under && m('span.rail__under', under),
      ],
    ),
}
