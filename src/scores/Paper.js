/** A PDF from the shelf, a page at a time. */
import m from 'mithril'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import openjpeg from 'pdfjs-dist/wasm/openjpeg.wasm?url'
import qcms from 'pdfjs-dist/wasm/qcms_bg.wasm?url'

/** What reads a scan's pictures, where the build has put it. */
const PARTS = { 'openjpeg.wasm': openjpeg, 'qcms_bg.wasm': qcms }
class Parts {
  async fetch({ filename }) {
    const answer = await fetch(PARTS[filename])
    return new Uint8Array(await answer.arrayBuffer())
  }
}

let reader = null
async function read(file) {
  reader ??= import('pdfjs-dist').then(pdfjs => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker
    return pdfjs
  })
  const [pdfjs, data] = await Promise.all([reader, file.arrayBuffer()])
  return pdfjs.getDocument({
    data,
    isEvalSupported: false,
    useWorkerFetch: false,
    WasmFactory: Parts,
  })
}

// The page each was left at, kept in the browser.
const KEPT = 'leo-pages'
let pages = {}
try {
  pages = JSON.parse(localStorage.getItem(KEPT)) || {}
} catch {
  // None is kept.
}

function leaveAt(place, page) {
  pages[place] = page
  try {
    localStorage.setItem(KEPT, JSON.stringify(pages))
  } catch {
    // It is kept until the page is closed, then.
  }
}

/** attrs: score, from the shelf; place, what its page is remembered for. */
export const Paper = () => {
  let opened = ''
  let task = null
  let book = null
  let page = 1
  let error = ''
  let drawn = ''
  let drawing = null
  let watcher = null

  function close() {
    drawing?.cancel()
    task?.destroy()
    task = book = drawing = null
    drawn = error = ''
  }

  async function open({ score, place }) {
    const want = `${score.id} ${place}`
    if (want === opened) return
    close()
    opened = want
    let next = null
    try {
      next = await read(score.file)
      const its = await next.promise
      if (want !== opened) return next.destroy()
      task = next
      book = its
      page = Math.min(pages[opened] || 1, book.numPages)
    } catch {
      next?.destroy()
      if (want !== opened) return
      error = 'This PDF could not be read.'
    }
    m.redraw()
  }

  function turnTo(wanted) {
    page = Math.min(Math.max(1, wanted || 1), book.numPages)
    leaveAt(opened, page)
  }

  async function draw(dom) {
    const canvas = dom.querySelector('canvas')
    const width = canvas?.parentNode.clientWidth
    const want = [opened, page, width].join()
    if (!book || !width || want === drawn) return
    drawn = want
    drawing?.cancel()
    try {
      const sheet = await book.getPage(page)
      if (want !== drawn) return
      const across = width * (devicePixelRatio || 1)
      const scale = across / sheet.getViewport({ scale: 1 }).width
      const viewport = sheet.getViewport({ scale })
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      drawing = sheet.render({ canvas, viewport })
      await drawing.promise
    } catch {
      if (want !== drawn) return // another page was asked for
      error = 'This page could not be read.'
      m.redraw()
    }
  }

  return {
    oninit: ({ attrs }) => {
      open(attrs)
    },
    oncreate: ({ dom }) => {
      watcher = new ResizeObserver(() => draw(dom))
      watcher.observe(dom)
    },
    onbeforeupdate: ({ attrs }) => {
      open(attrs)
    },
    onupdate: ({ dom }) => {
      draw(dom)
    },
    onremove: () => {
      opened = ''
      watcher.disconnect()
      close()
    },
    view: () =>
      m('.paper', [
        book &&
          m('.paper__turning', [
            m(
              'button',
              {
                'aria-label': 'The page before',
                disabled: page === 1,
                onclick: () => turnTo(page - 1),
              },
              '◀',
            ),
            m('label', [
              'Page ',
              m('input[type=number]', {
                min: 1,
                max: book.numPages,
                value: page,
                onchange: event => turnTo(+event.target.value),
              }),
              ` of ${book.numPages}`,
            ]),
            m(
              'button',
              {
                'aria-label': 'The page after',
                disabled: page === book.numPages,
                onclick: () => turnTo(page + 1),
              },
              '▶',
            ),
          ]),
        m('.sheet', [
          error
            ? m('p.sheet__word', error)
            : book
              ? m('canvas')
              : m('p.sheet__word', 'Opening…'),
        ]),
      ]),
  }
}
