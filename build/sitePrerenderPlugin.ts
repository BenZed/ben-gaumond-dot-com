import { dirname, join, resolve, posix } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { createElement, Fragment } from 'react'
import { renderToString, renderToStaticMarkup } from 'react-dom/server'
import type { Plugin, IndexHtmlTransformContext, HtmlTagDescriptor } from 'vite'

import type * as Client from '../client'
import type { buildDevelopmentBook } from './buildDevelopmentBook.ts'
import { buildResume } from './buildResume.ts'
import { contentDirectory, readProfile } from './readResumeContent.ts'

const APP_PLACEHOLDER = '<!--app-html-->'
const DATA_PLACEHOLDER = '<!--page-data-->'

export function sitePrerenderPlugin(
  loadBook?: () => ReturnType<typeof buildDevelopmentBook>,
): Plugin {
  let pages: typeof Client | undefined

  return {
    name: 'site-prerender',
    config: ({ cacheDir = 'node_modules/.vite' }, { command }) =>
      command === 'serve'
        ? {}
        : {
            builder: { sharedConfigBuild: true },
            environments: {
              ssr: {
                build: {
                  ssr: fileURLToPath(new URL('../client/index.ts', import.meta.url)),
                  outDir: join(cacheDir, 'site-ssr'),
                  copyPublicDir: false,
                  write: true,
                  rolldownOptions: {
                    output: {
                      entryFileNames: '[name]-[hash].mjs',
                      chunkFileNames: '[name]-[hash].mjs',
                    },
                  },
                },
              },
            },
          },
    async buildApp(builder) {
      const { client, ssr } = builder.environments
      if (!client || !ssr) throw new Error('Site prerendering requires client and SSR builds')

      const build = await builder.build(ssr)
      if (!('output' in build)) throw new Error('Expected one SSR build output')

      const entry = build.output.find((chunk) => chunk.type === 'chunk' && chunk.isEntry)
      if (entry?.type !== 'chunk') throw new Error('The SSR build did not produce a site entry')

      const entryPath = resolve(ssr.config.root, ssr.config.build.outDir, entry.fileName)
      // The bundled config loader leaves this import to Node.
      const ssrModule = (await import(
        /* @vite-ignore */ pathToFileURL(entryPath).href
      )) as typeof Client
      pages = ssrModule

      await builder.build(client)
    },
    configureServer(server) {
      server.watcher.on('all', (event, path) => {
        if (!path.startsWith(contentDirectory + '/') || !path.endsWith('.md')) return
        if (event === 'change' || event === 'add' || event === 'unlink')
          server.ws.send({
            type: 'full-reload',
            path: path === resolve(contentDirectory, 'index.md') ? '*' : '/index.html',
          })
      })
    },
    async transformIndexHtml(html, { server, path, bundle }) {
      if (!server && !pages) throw new Error('Build the SSR entry before transforming HTML')
      const page: Client.Page =
        path === '/dev/index.html' && loadBook
          ? {
              kind: 'book',
              data: { name: readProfile().name, chapters: (await loadBook()).chapters },
            }
          : { kind: 'resume', data: buildResume() }
      return {
        html: await renderPage(html, page, pages?.loadPage),
        tags: bundle ? pageAssets(bundle, path, page.kind) : [],
      }
    },
  }
}

export async function renderPage(
  template: string,
  page: Client.Page,
  loadPage?: typeof Client.loadPage,
) {
  if (!template.includes(APP_PLACEHOLDER)) throw new Error('Missing page HTML placeholder')
  if (!template.includes(DATA_PLACEHOLDER)) throw new Error('Missing page JSON placeholder')
  const metadata =
    page.kind === 'resume'
      ? renderResumeMetadata(page.data.basics)
      : renderToStaticMarkup(
          createElement('title', undefined, 'Development book — ' + page.data.name),
        )
  const markup = loadPage ? renderToString(await loadPage(page)) : ''
  // The prerendered book already includes the highlighted chapter bodies.
  const snapshot =
    loadPage && page.kind === 'book'
      ? {
          kind: page.kind,
          data: {
            name: page.data.name,
            chapters: page.data.chapters.map(({ id, title, label, name }) => ({
              id,
              title,
              label,
              name,
            })),
          },
        }
      : page
  const json = JSON.stringify(snapshot).replaceAll('<', '\\u003c')
  return template
    .replace('<!--page-metadata-->', () => metadata)
    .replace(
      DATA_PLACEHOLDER,
      () => `<script type="application/json" id="page-data">${json}</script>`,
    )
    .replace(APP_PLACEHOLDER, () => markup)
}

// Internal

function renderResumeMetadata({ name, role, headline, summary }: Client.Resume['basics']) {
  const title = `${name} — ${role}`
  return renderToStaticMarkup(
    createElement(
      Fragment,
      undefined,
      createElement('title', undefined, title),
      createElement('meta', { name: 'description', content: headline }),
      createElement('meta', { property: 'og:title', content: title }),
      createElement('meta', { property: 'og:description', content: summary }),
    ),
  )
}

// Include styles before hydration and start fetching only this page's module graph.
function pageAssets(
  bundle: NonNullable<IndexHtmlTransformContext['bundle']>,
  path: string,
  kind: Client.Page['kind'],
) {
  const file = kind === 'resume' ? 'ResumePage.tsx' : 'DevelopmentBookPage.tsx'
  const source = fileURLToPath(new URL('../client/pages/' + file, import.meta.url))
  const entry = Object.values(bundle).find(
    (chunk) => chunk.type === 'chunk' && chunk.facadeModuleId === source,
  )
  if (!entry) throw new Error('Missing page chunk for ' + kind)
  const seen = new Set<string>()
  const styles = new Set<string>()
  function visit(name: string) {
    const chunk = bundle[name]
    if (!chunk || chunk.type !== 'chunk' || seen.has(name)) return
    seen.add(name)
    for (const dependency of chunk.imports) visit(dependency)
    for (const css of chunk.viteMetadata?.importedCss ?? []) styles.add(css)
  }
  visit(entry.fileName)
  function link(name: string, rel: string): HtmlTagDescriptor {
    const href = posix.relative(dirname(path), '/' + name)
    return { tag: 'link', injectTo: 'head', attrs: { rel, href, crossorigin: true } }
  }
  return [
    ...Array.from(seen, (name) => link(name, 'modulepreload')),
    ...Array.from(styles, (name) => link(name, 'stylesheet')),
  ]
}
