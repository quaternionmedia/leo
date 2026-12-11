/** Draws sheet music from MusicXML, away from the page so the page stays quick. */
import createVerovioModule from 'verovio/wasm'
import { VerovioToolkit } from 'verovio/esm'

const started = createVerovioModule()
/** A toolkit for each sheet on show, and which music is in it. */
const sheets = new Map()

async function sheetAt(place) {
  if (!sheets.has(place)) {
    const toolkit = new VerovioToolkit(await started)
    sheets.set(place, { toolkit, music: null })
  }
  return sheets.get(place)
}

async function draw({ place, music, xml, bars, width, scale }) {
  const sheet = await sheetAt(place)
  const { toolkit } = sheet
  toolkit.setOptions({
    scale,
    pageWidth: Math.round((width * 100) / scale),
    pageHeight: 60000,
    adjustPageHeight: true,
    pageMarginTop: 40,
    pageMarginBottom: 40,
    pageMarginLeft: 30,
    pageMarginRight: 30,
    header: 'none',
    footer: 'none',
    breaks: 'auto',
    systemDivider: 'none',
    svgViewBox: true,
  })
  toolkit.select({ measureRange: `${bars[0] + 1}-${bars[1] + 1}` })
  if (sheet.music === music) {
    toolkit.redoLayout()
  } else if (toolkit.loadData(xml)) {
    sheet.music = music
  } else {
    throw new Error('This sheet music could not be read.')
  }
  return toolkit.renderToSVG(1)
}

// One drawing at a time, in the order asked.
let last = Promise.resolve()
self.onmessage = ({ data }) => {
  last = last.then(async () => {
    try {
      self.postMessage({ id: data.id, svg: await draw(data) })
    } catch (error) {
      self.postMessage({ id: data.id, error: String(error?.message || error) })
    }
  })
}
