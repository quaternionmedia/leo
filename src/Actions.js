import m from 'mithril'
import { Playlist } from 'ireal-renderer'
import { KEYS_FLAT, KEYS_SHARP } from './State'
// import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'

export const Actions = (state, actions) => ({
  loadSetlist: () => {
    console.log('setlist init!')

    m.request('/setlist').then(setlist => {
      console.log('setlist', setlist)
      state.setlist = setlist
      state.index(0)
      actions.loadSong(setlist[state.index()])
    })
  },
  loadSong: song => {
    m.request('/song/' + song).then(function (data) {
      console.log('data', data)
      if (data.startsWith('pdf')) {
        actions.loadPdf(data)
      } else if (data.startsWith('ireal')) {
        actions.loadiReal(data)
      }
    })
  },
  loadPdf: function (url) {
    // Asynchronous download of PDF
    // if (state.pdf) {
    //     Annotation.saveAnnotations()
    // }
    const container = document.getElementById('ireal-container')
    // container.innerHTML = ''; // TODO: remove this after m(iReal)
    var loadingTask = getDocument(url)
    loadingTask.promise.then(
      function (pdf) {
        console.log('PDF loaded')
        state.pdf = pdf
        state.pdfPages(pdf.numPages)
        state.pdfUrl(url)
        // Fetch the first page
        // Annotation.initAnnotations(state.pdfPages())
        // var result = Annotation.getAnnotations().then(res => {
        //   Annotation.loadAnnotations(res)
        //   console.log('loading annotations')
        // console.log('annotation result: ', result.length, result)
        // })
        actions.loadPage(1)
        state.annMode(false)
      },
      function (reason) {
        // PDF loading error
        console.error(reason)
      }
    )
  },
  loadPage: function (pageNumber) {
    if (!state.pdfLoading()) {
      state.pdfLoading(true)
      // if (state.pdfPage()) {
      // Annotation.hideAnnotations(state.pdfPage())
      // }
      state.pdf.getPage(pageNumber).then(function (page) {
        console.log('Page loaded')
        var canvas = document.getElementById('pdf-canvas')
        var context = canvas.getContext('2d')

        // Fit the page within the available area, preserving its aspect ratio
        var maxWidth = window.innerWidth
        var maxHeight = window.innerHeight
        var baseViewport = page.getViewport({ scale: 1 })
        var scale = Math.min(
          maxWidth / baseViewport.width,
          maxHeight / baseViewport.height
        )
        var viewport = page.getViewport({ scale: scale })

        // Render the page at the fitted size into an offscreen canvas
        var pageCanvas = document.createElement('canvas')
        pageCanvas.width = viewport.width
        pageCanvas.height = viewport.height
        var pageContext = pageCanvas.getContext('2d')
        var renderContext = {
          canvasContext: pageContext,
          viewport: viewport,
        }
        var renderTask = page.render(renderContext)
        renderTask.promise.then(function () {
          console.log('Page rendered')

          // Draw the page centered on a black background
          canvas.width = maxWidth
          canvas.height = maxHeight
          context.fillStyle = 'black'
          context.fillRect(0, 0, canvas.width, canvas.height)
          context.drawImage(
            pageCanvas,
            (maxWidth - viewport.width) / 2,
            (maxHeight - viewport.height) / 2
          )

          // Annotation.showAnnotations(pageNumber)
          state.pdfPage(pageNumber)
          state.pdfLoading(false)
        })
      })
    }
  },
  loadSetlistIndex: index => {
    if (index < 0 || index >= state.playlist().length) {
      console.log('index out of bounds', index)
      return
    }
    console.log('loading setlist index', index)
    state.index(index)
    state.key(state.playlist().songs[index].key)
  },
  songs: () => {
    if (state.search()) {
      return state
        .songbook()
        .filter(s => s.toLowerCase().includes(state.search().toLowerCase()))
    } else {
      return state.songbook()
    }
  },
  transposeUp: () => {
    let newKey = (state.transpose() + 1) % 12
    state.transpose(newKey)
    state.key(KEYS_SHARP[newKey])
  },
  transposeDown: () => {
    let newKey = (state.transpose() + 11) % 12 // because in javascript -1 % x => -1
    state.transpose(newKey)
    state.key(KEYS_FLAT[newKey])
  },
})
