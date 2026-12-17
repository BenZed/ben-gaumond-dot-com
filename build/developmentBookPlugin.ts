import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import type { Plugin } from 'vite'

import { PUBLICATION_FILES, buildDevelopmentBook } from './buildDevelopmentBook.ts'

export function developmentBookPlugin(directory: string) {
  // Give Vite the destination path so it resolves relative assets for the nested page.
  const entry = resolve('dev/index.html')
  const template = () => readFile(resolve('index.html'), 'utf8')
  let pending: ReturnType<typeof buildDevelopmentBook> | undefined
  const load = () => (pending ??= buildDevelopmentBook(directory))
  const plugin: Plugin = {
    name: 'development-book',
    config: () => ({
      environments: {
        client: { build: { rolldownOptions: { input: ['index.html', 'dev/index.html'] } } },
      },
    }),
    resolveId(id) {
      if (id === 'dev/index.html' || id === entry) return entry
      return undefined
    },
    load(id) {
      if (id === entry) return template()
      return undefined
    },
    async generateBundle() {
      if (this.environment.name !== 'client') return
      const { archive } = await load()
      this.emitFile({ type: 'asset', fileName: 'dev/agents.zip', source: archive })
    },
    configureServer(server) {
      const paths = PUBLICATION_FILES.map((name) => resolve(directory, name))
      server.watcher.add(paths)
      server.watcher.on('all', (_, path) => {
        if (!paths.includes(path)) return
        pending = undefined
        server.ws.send({ type: 'full-reload', path: '/dev/index.html' })
      })
      server.middlewares.use('/dev', (request, response, next) => {
        if (request.originalUrl?.split('?')[0] === '/dev') {
          response.writeHead(302, { Location: '/dev/' }).end()
          return
        }
        const name = request.url?.split('?')[0]?.slice(1) ?? ''
        if (!name || name === 'index.html') {
          void template()
            .then((html) => server.transformIndexHtml('/dev/index.html', html))
            .then((html) => {
              response.setHeader('Content-Type', 'text/html; charset=utf-8')
              response.end(html)
            })
            .catch(next)
          return
        }
        if (name !== 'agents.zip') return next()
        void load()
          .then(({ archive }) => {
            response.setHeader('Content-Type', 'application/zip')
            response.setHeader('Cache-Control', 'no-store')
            response.end(archive)
          })
          .catch(next)
      })
    },
  }
  return { plugin, load }
}
