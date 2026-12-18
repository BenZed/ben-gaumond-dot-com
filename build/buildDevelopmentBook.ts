import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { strToU8, zipSync } from 'fflate'
import GithubSlugger from 'github-slugger'
import MarkdownIt from 'markdown-it'
import { createHighlighter } from 'shiki'

import { codeTheme } from './codeTheme.ts'

export const BOOK_FILES = [
  'README.md',
  '00-table-of-contents.md',
  '01-readability.md',
  '02-design.md',
  '03-typescript.md',
  '04-polymorphism.md',
  '05-modules.md',
  '06-react.md',
  '07-boundaries.md',
  '08-testing.md',
] as const

const TEMPLATES = {
  'AGENTS.md': 'AGENTS.md',
  'README.md': 'workbench/README.md',
  'ETHOS.md': 'workbench/dev/ETHOS.md',
} as const

export const PUBLICATION_FILES = [
  ...BOOK_FILES.map((name) => `docs/${name}` as const),
  ...Object.keys(TEMPLATES).map((name) => `agents/${name as keyof typeof TEMPLATES}` as const),
] as const

export async function buildDevelopmentBook(directory: string) {
  if (!(await lstat(directory)).isDirectory()) throw new Error('Expected a publication directory')
  const files = new Map<string, string>()
  let workspace = ''
  for (const name of BOOK_FILES) {
    const source = await readSource(directory, 'docs', name)
    if (name === 'README.md') {
      workspace = /^## Working in (.+)$/m.exec(source)?.[1]?.trim().toLowerCase() ?? ''
      if (!workspace) throw new Error('Missing publication boundary in README.md')
    }
    const markdown = publicMarkdown(name, source)
    if (markdown.toLowerCase().includes(workspace))
      throw new Error(`Private workspace reference in ${name}`)
    files.set(name, markdown)
  }

  const chapters = await renderBook(files)
  const entries: Record<string, Uint8Array> = {
    'workbench/.gitignore': strToU8('*\n'),
    'workbench/branches/': new Uint8Array(),
    'workbench/scripts/': new Uint8Array(),
  }
  for (const [name, path] of Object.entries(TEMPLATES)) {
    const template = await readSource(directory, 'agents', name)
    if (!template.trim()) throw new Error('Empty agent template ' + name)
    if (template.toLowerCase().includes(workspace) || /\.\.\/|\/Users\/|\/home\//i.test(template))
      throw new Error(`Private workspace reference in agents/${name}`)
    entries[path] = strToU8(template)
  }
  for (const [name, source] of files) entries['workbench/dev/' + name] = strToU8(source)
  const archive = zipSync(entries, { mtime: new Date(2000, 0, 1) })
  return { archive, chapters }
}

// Internal

async function readSource(directory: string, folder: 'docs' | 'agents', name: string) {
  const parent = join(directory, folder)
  const path = join(parent, name)
  try {
    if (!(await lstat(parent)).isDirectory() || !(await lstat(path)).isFile())
      throw new Error('Expected a regular file')
    return (await readFile(path, 'utf8')).replaceAll('\r\n', '\n')
  } catch {
    throw new Error(`Cannot read ${folder}/${name}. Check the publication source.`)
  }
}

function publicMarkdown(name: string, source: string) {
  // The introduction and contents continue into the private workspace guide.
  if (name === 'README.md') {
    source = beforeSection(source, '## Working in ', name)
      .replace(/ · \[Working in .*?\]\(#working-in-.*?\)/, '')
      .replace(/The \[package chapters\].*\n.*\n/, '')
  }
  if (name === '00-table-of-contents.md') {
    source = beforeSection(source, '## ', name).replace(
      / · \[Working in .*?\]\(README.md#working-in-.*?\)/,
      '',
    )
  }

  const markdown = source
    .replace(/(?: · )?\[Next — [^\]]+\]\(\.\.\/[^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\(\.\.\/[^)]+\)/g, '$1')
    .replace(/from '@[\w-]+\/(types|json)'/g, "from './$1'")
    .replace(
      /^For React tests, import `mount` from `@[\w-]+\/test\/react`\.$/m,
      'For React tests, use a shared `mount` helper.',
    )
    .replace(
      /^\w+ preserves this distinction when saving an edit\./m,
      'Preserve this distinction when saving an edit.',
    )
    .replace(
      /^In \w+, the test configuration selects/m,
      'For example, a test configuration can select',
    )
    .trim()

  if (!markdown.startsWith('# ') || /\.\.\/|https?:\/\/|\/Users\/|#working-in-/i.test(markdown)) {
    throw new Error(`Invalid heading or private reference in ${name}`)
  }
  return markdown + '\n'
}

function beforeSection(source: string, marker: string, name: string) {
  const end = source.indexOf('\n' + marker)
  if (end === -1) throw new Error(`Missing publication boundary in ${name}`)
  return source.slice(0, end)
}

let highlighter: ReturnType<typeof createHighlighter> | undefined

async function renderBook(files: Map<string, string>) {
  const tokenizer = await (highlighter ??= createHighlighter({
    langs: ['ts', 'tsx'],
    themes: [codeTheme],
  }))
  const md = new MarkdownIt({
    highlight(code, lang) {
      return tokenizer.codeToHtml(code.trimEnd(), {
        lang: lang === 'tsx' || lang === 'ts' ? lang : 'text',
        theme: codeTheme,
      })
    },
  })
  const anchors = new Map<string, string>()
  const pages = [...files].map(([name, source]) => {
    const tokens = md.parse(source, {})
    const slugger = new GithubSlugger()
    const prefix =
      name === 'README.md'
        ? 'introduction'
        : name === '00-table-of-contents.md'
          ? 'contents'
          : name.slice(3, -3)
    const title = tokens[1]?.content ?? prefix
    const label =
      prefix === 'introduction'
        ? 'Introduction'
        : prefix === 'contents'
          ? 'Contents'
          : title.replace(/^\d+\. /, '')
    for (const [index, token] of tokens.entries()) {
      if (token.type !== 'heading_open') continue
      const heading = tokens[index + 1]?.content ?? ''
      const slug = slugger.slug(heading)
      const id = index === 0 ? prefix : prefix + '-' + slug
      if (index === 0) anchors.set(name, id)
      anchors.set(name + '#' + slug, id)
      token.attrSet('id', id)
    }
    return { name, tokens, id: prefix, label, title }
  })

  return pages.map(({ name, tokens, id: chapterId, label, title }) => {
    for (const token of tokens) {
      for (const child of token.children ?? []) {
        if (child.type === 'image') throw new Error(`Unexpected image in ${name}`)
        if (child.type !== 'link_open') continue
        const href = String(child.attrGet('href') ?? '')
        const id = anchors.get(href.startsWith('#') ? name + href : href)
        if (!id) throw new Error(`Unresolved development book link in ${name}`)
        child.attrSet('href', '#' + id)
      }
    }

    // React renders the chapter title and navigation. Keep the original links in the downloads.
    const body = tokens.slice(3)
    if (/^\[(Contents|Introduction|Table of contents)\]\(/.test(body[1]?.content ?? ''))
      body.splice(0, 3)
    if (/^\[(Next — |Begin with readability)/.test(body.at(-2)?.content ?? '')) body.splice(-3)
    for (const [index, token] of body.entries()) {
      if (token.type === 'paragraph_open') {
        const text = body[index + 1]?.content ?? ''
        if (/^(?:❌ )?\*\*Avoid\*\*/u.test(text)) token.attrSet('data-example', 'avoid')
        if (/^(?:✅ )?\*\*Prefer\*\*/u.test(text)) token.attrSet('data-example', 'prefer')
      }
      if (token.type === 'heading_open' || token.type === 'heading_close')
        token.tag = 'h' + Math.min(6, Number(token.tag.slice(1)) + 1)
    }
    return { id: chapterId, label, title, html: md.renderer.render(body, md.options, {}) }
  })
}
