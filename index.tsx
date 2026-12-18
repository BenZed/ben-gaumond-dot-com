import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/instrument-sans'
import '@mantine/core/styles.layer.css'
import '@architect/ui/theme/styles.css'
import './client/styles.css'
import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'

import { loadPage, type Page } from './client'

const root = document.getElementById('root')
const snapshot = document.getElementById('page-data')
if (!root || !snapshot) throw new Error('Missing page root or data')

const page = readPage(JSON.parse(snapshot.textContent ?? '') as PageSnapshot)
const app = <StrictMode>{await loadPage(page)}</StrictMode>
if (root.hasChildNodes()) hydrateRoot(root, app)
else createRoot(root).render(app)

// Internal

type Chapter = Extract<Page, { kind: 'book' }>['data']['chapters'][number]
type PageSnapshot =
  | Extract<Page, { kind: 'resume' }>
  | {
      kind: 'book'
      data: { name: string; chapters: (Omit<Chapter, 'html'> & { html?: string })[] }
    }

function readPage(snapshot: PageSnapshot): Page {
  if (snapshot.kind === 'resume') return snapshot
  const { name, chapters } = snapshot.data
  const content = chapters.map((chapter) => {
    const html = chapter.html ?? document.getElementById(chapter.id + '-body')?.innerHTML
    if (html === undefined) throw new Error('Missing chapter body')
    return { ...chapter, html }
  })
  return { kind: 'book', data: { name, chapters: content } }
}
