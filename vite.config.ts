import { ColorSchemeScript } from '@mantine/core'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig, loadEnv } from 'vite'

import { codeBackgroundPlugin } from './build/codeBackgroundPlugin.ts'
import { developmentBookPlugin } from './build/developmentBookPlugin.ts'
import { sitePrerenderPlugin } from './build/sitePrerenderPlugin.ts'

export default defineConfig(({ mode }) => {
  const directory = loadEnv(mode, process.cwd(), 'DEVELOPMENT_BOOK_PATH')['DEVELOPMENT_BOOK_PATH']
  const book = directory ? developmentBookPlugin(directory) : undefined
  return {
    appType: 'mpa',
    base: './',
    cacheDir: 'build/cache',
    build: { outDir: 'build/output' },
    plugins: [
      react(),
      codeBackgroundPlugin(),
      book?.plugin,
      sitePrerenderPlugin(book?.load),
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
