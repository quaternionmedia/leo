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

/**
 * What IMSLP has, for the page at /scores/ to search: it lets no other site's
 * page ask it, so the page asks Leo's server. It is asked for that alone, and
 * told nothing of who asks.
 */
const imslp = {
  '^(/leo)?/imslp/api\\.php': {
    target: 'https://imslp.org',
    changeOrigin: true,
    rewrite: path => path.replace(/^(\/leo)?\/imslp/, ''),
    bypass: request => (request.method === 'GET' ? undefined : false),
    configure: proxy => {
      proxy.on('proxyReq', request => {
        for (const told of ['cookie', 'origin', 'referer'])
          request.removeHeader(told)
      })
      proxy.on('proxyRes', answer => delete answer.headers['set-cookie'])
    },
  },
}

export default {
  root: 'src',
  server: {
    port: 1234,
    host: '0.0.0.0',
    proxy: imslp,
  },
  preview: { proxy: imslp },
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
