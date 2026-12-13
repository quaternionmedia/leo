/** Some bars of a MusicXML file, engraved. */
import m from 'mithril'

let engraver = null
let asked = 0
const waiting = new Map()

/** The engraver starts with the first sheet, and is kept for the rest. */
function engrave(request) {
  if (!engraver) {
    engraver = new Worker(new URL('./engraver.js', import.meta.url), {
      type: 'module',
    })
    engraver.onerror = () => {
      // An engraver that will not start says so to each sheet waiting on
      // it, and the next sheet tries another.
      for (const { reject } of waiting.values()) reject(new Error('The sheet music could not be engraved.'))
      waiting.clear()
      engraver = null
    }
    engraver.onmessage = ({ data }) => {
      const { resolve, reject } = waiting.get(data.id)
      waiting.delete(data.id)
      if (data.error) reject(new Error(data.error))
      else resolve(data.svg)
    }
  }
  const id = ++asked
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject })
    engraver.postMessage({ ...request, id })
  })
}

const read = new Map()
/** The text of a file, read once. */
function text(url) {
  if (!read.has(url)) {
    read.set(
      url,
      fetch(url)
        .then(answer => {
          if (!answer.ok) throw new Error('This sheet music is not there.')
          return answer.text()
        })
        .catch(error => {
          // Not kept: joe may only have been restarting.
          read.delete(url)
          throw error
        }),
    )
  }
  return read.get(url)
}

/**
 * attrs: place, which sheet on the page this is; url; bars, the first and last
 * to show, counted from nought; scale; now, the bar being played.
 */
export const Sheet = () => {
  let wanted = ''
  let svg = ''
  let error = ''
  let marked = ''
  let watcher = null

  async function draw({ attrs, dom }) {
    const width = dom.clientWidth
    const want = [attrs.url, attrs.bars, attrs.scale, width].join()
    if (want === wanted || !width) return
    wanted = want
    try {
      const xml = await text(attrs.url)
      if (want !== wanted) return // the page turned while it was read
      const drawn = await engrave({
        place: attrs.place,
        music: attrs.url,
        xml,
        bars: attrs.bars,
        width,
        scale: attrs.scale,
      })
      if (want !== wanted) return
      svg = drawn
      error = ''
    } catch (problem) {
      if (want !== wanted) return
      svg = ''
      error = problem.message
    }
    marked = ''
    m.redraw()
  }

  /** Put the marker over the bar being played. */
  function mark({ attrs, dom }) {
    const bar = dom.querySelectorAll('g.measure')[attrs.now - attrs.bars[0]]
    let place = 'none'
    if (bar) {
      const box = bar.getBoundingClientRect()
      const page = dom.getBoundingClientRect()
      place = [
        box.left - page.left + dom.scrollLeft,
        box.top - page.top + dom.scrollTop,
        box.width,
        box.height,
      ]
        .map(length => `${Math.round(length)}px`)
        .join()
    }
    if (place === marked) return
    marked = place
    const marker = dom.querySelector('.sheet__now')
    const [left, top, width, height] = place.split(',')
    const display = bar ? 'block' : 'none'
    Object.assign(marker.style, { display, left, top, width, height })
  }

  return {
    oncreate: vnode => {
      watcher = new ResizeObserver(() => m.redraw())
      watcher.observe(vnode.dom)
      draw(vnode)
    },
    onupdate: vnode => {
      draw(vnode)
      mark(vnode)
    },
    onremove: () => watcher.disconnect(),
    view: () =>
      m('.sheet', [
        m('.sheet__now'),
        error
          ? m('p.sheet__word', error)
          : svg
            ? m('.sheet__music', m.trust(svg))
            : m('p.sheet__word', 'Engraving…'),
      ]),
  }
}
