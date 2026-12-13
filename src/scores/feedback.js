/** What a listener thinks of each piece, kept in the browser. */
const KEPT = 'leo-compare-feedback'

export const VERDICTS = ['Passable', 'Nearly', 'Not yet']

let given = {}
try {
  given = JSON.parse(localStorage.getItem(KEPT)) || {}
} catch {
  // None is kept.
}

function keep() {
  try {
    localStorage.setItem(KEPT, JSON.stringify(given))
  } catch {
    // It is kept until the page is closed, then.
  }
}

export const feedback = {
  of: name => given[name] || { verdict: '', note: '' },

  give(name, change) {
    given[name] = { ...feedback.of(name), ...change }
    keep()
  },

  /** A piece removed takes what was thought of it with it. */
  forget(name) {
    delete given[name]
    keep()
  },

  /** All of it, to send to whoever is working on the music. */
  text: pieces =>
    pieces
      .map(({ name, title }) => {
        const { verdict, note } = feedback.of(name)
        const said = [verdict, note.trim()].filter(Boolean).join('. ')
        return said && `- ${title}: ${said}`
      })
      .filter(Boolean)
      .join('\n'),
}
