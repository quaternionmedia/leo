import { resolve } from 'node:path'
import sirv from 'sirv'

/**
 * A folder of sound and sheet music to compare, such as the one joe's
 * `python -m evaluation.show` writes, for the page at /scores/ to show.
 */
const compared = process.env.LEO_COMPARE

const serveCompared = server => {
  if (compared) {
    const path = `${server.config.base}compared`
    server.middlewares.use(path, sirv(compared, { dev: true }))
  }
}

export default {
  root: 'src',
  server: {
    port: 1234,
    host: '0.0.0.0',
  },
  build: {
    base: '/leo',
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'src/index.html'),
        scores: resolve(import.meta.dirname, 'src/scores/index.html'),
      },
    },
  },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['verovio'] },
  plugins: [
    {
      name: 'leo-compared',
      configureServer: serveCompared,
      configurePreviewServer: serveCompared,
    },
  ],
}
