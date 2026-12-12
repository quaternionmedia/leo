import { resolve } from 'node:path'

const THIS_MACHINE = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

/**
 * joe's pieces, for the page at /scores/ to show and add to. joe asks no one
 * who they are, so only this machine is let through to it; and it takes
 * nothing from a page it has not been told of, so it is told of this one by
 * its JOE_ALLOWED_ORIGINS.
 */
const joe = {
  '^(/leo)?/compared(?=[/?]|$)': {
    target: process.env.LEO_JOE || 'http://127.0.0.1:8000',
    changeOrigin: true,
    rewrite: path => path.replace(/^(\/leo)?\/compared/, '/api/pieces'),
    bypass: request =>
      THIS_MACHINE.has(request.socket.remoteAddress) ? undefined : false,
  },
}

/**
 * joe's Library, the recordings on joe's own page, for the Add page to make
 * pieces of: read and nothing else, by this machine alone, as joe's pieces are.
 */
const library = {
  '^(/leo)?/recorded(?=[/?]|$)': {
    target: process.env.LEO_JOE || 'http://127.0.0.1:8000',
    changeOrigin: true,
    rewrite: path => path.replace(/^(\/leo)?\/recorded/, '/api/audio'),
    bypass: request =>
      request.method === 'GET' && THIS_MACHINE.has(request.socket.remoteAddress)
        ? undefined
        : false,
  },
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
    proxy: { ...imslp, ...joe, ...library },
  },
  preview: { proxy: { ...imslp, ...joe, ...library } },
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
}
