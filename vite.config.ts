import { ColorSchemeScript } from '@mantine/core'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig } from 'vite'

import { codeBackgroundPlugin } from './build/codeBackgroundPlugin.ts'
import { developmentBookPlugin } from './build/developmentBookPlugin.ts'
import { sitePrerenderPlugin } from './build/sitePrerenderPlugin.ts'
import { publicationDirectory } from './scripts/architect.ts'

export default defineConfig(() => {
  const book = developmentBookPlugin(publicationDirectory())
  return {
    // Resolve the linked theme against the same provider as the site.
    resolve: { dedupe: ['react', 'react-dom', '@mantine/core', '@mantine/hooks'] },
    appType: 'mpa',
    base: './',
    cacheDir: 'build/cache',
    build: { outDir: 'build/output' },
    plugins: [
      react(),
      codeBackgroundPlugin(),
      book.plugin,
      sitePrerenderPlugin(book.load),
      {
        name: 'initial-color-scheme',
        transformIndexHtml: {
          order: 'pre',
          handler: (html) =>
            html.replace(
              '<head>',
              `<head>${renderToStaticMarkup(createElement(ColorSchemeScript, { defaultColorScheme: 'auto' }))}`,
            ),
        },
      },
    ],
  }
})
