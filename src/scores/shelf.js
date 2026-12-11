/** The sheet music a musician has added to Leo, kept in their own browser. */
import m from 'mithril'

let database = null
function open() {
  database ??= new Promise((resolve, reject) => {
    const asked = indexedDB.open('leo-shelf', 1)
    asked.onupgradeneeded = () =>
      asked.result.createObjectStore('scores', {
        keyPath: 'id',
        autoIncrement: true,
      })
    asked.onsuccess = () => resolve(asked.result)
    asked.onerror = () => reject(asked.error)
  })
  return database
}

async function ask(mode, what) {
  const transaction = (await open()).transaction('scores', mode)
  const request = what(transaction.objectStore('scores'))
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve(request.result)
    transaction.onabort = () => reject(transaction.error)
  })
}

const isPdf = async file => (await file.slice(0, 5).text()) === '%PDF-'

let loading = null
export const shelf = {
  /** Each `{ id, work, name, file }`: the work's title at IMSLP, and a PDF of it. */
  scores: [],

  load() {
    loading ??= ask('readonly', store => store.getAll()).then(
      scores => {
        shelf.scores = scores
        m.redraw()
      },
      () => {}, // A browser that keeps nothing has an empty shelf.
    )
    return loading
  },

  of: work => shelf.scores.filter(score => score.work === work),

  async add(work, file) {
    if (!(await isPdf(file))) throw new Error(`${file.name} is not a PDF.`)
    const score = { work, name: file.name, file }
    try {
      score.id = await ask('readwrite', store => store.add(score))
    } catch {
      throw new Error(`This browser could not keep ${file.name}.`)
    }
    shelf.scores = [...shelf.scores, score]
    m.redraw()
  },

  async remove(id) {
    await ask('readwrite', store => store.delete(id))
    shelf.scores = shelf.scores.filter(score => score.id !== id)
    m.redraw()
  },
}
