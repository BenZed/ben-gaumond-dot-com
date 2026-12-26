import { readFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { unzipSync, strFromU8 } from 'fflate'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { DevelopmentBookPage } from '../client/pages/DevelopmentBookPage'
import { BOOK_FILES, buildDevelopmentBook } from './buildDevelopmentBook'

let root: string
let directory: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'book-'))
  directory = join(root, 'docs')
  await mkdir(directory)
  await mkdir(join(root, 'agents'))
  for (const name of ['AGENTS.md', 'ETHOS.md', 'README.md', 'private.md'])
    await writeFile(join(root, 'agents', name), 'Template ' + name)
  for (const name of BOOK_FILES) await writeFile(join(directory, name), '# ' + name)
  await writeFile(join(directory, 'README.md'), '# Intro\n\n[Start](01-readability.md#first)\n')
  await writeFile(
    join(directory, '00-table-of-contents.md'),
    '# Contents\n\n## Foundations\n\n1. [Readability](01-readability.md)\n',
  )
  await writeFile(
    join(directory, '01-readability.md'),
    '# Readability\n\n## First\n\nRead aloud.\n',
  )
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

test('archives the selected Markdown unchanged and resolves its links in HTML', async () => {
  await writeFile(join(directory, 'notes.md'), 'Private notes')
  const { chapters, archive } = await buildDevelopmentBook(root)
  const extracted = unzipSync(archive)
  const files = new Map(Object.entries(extracted).map(([path, bytes]) => [path, strFromU8(bytes)]))
  expect([...files.keys()].sort()).toEqual(
    [
      'AGENTS.md',
      'workbench/.gitignore',
      'workbench/README.md',
      'workbench/dev/ETHOS.md',
      'workbench/scripts/',
      'workbench/branches/',
      ...BOOK_FILES.map((name) => 'workbench/dev/' + name),
    ].sort(),
  )
  expect(files.get('AGENTS.md')).toBe('Template AGENTS.md')
  expect(files.get('workbench/README.md')).toBe('Template README.md')
  expect(files.get('workbench/dev/ETHOS.md')).toBe('Template ETHOS.md')
  expect(files.get('workbench/.gitignore')).toBe('*\n')
  for (const name of BOOK_FILES) {
    expect(files.get('workbench/dev/' + name)).toBe(await readFile(join(directory, name), 'utf8'))
  }
  expect(chapters[0]?.html).toContain('href="#readability-first"')
  expect(chapters[1]?.html).toContain('id="contents-foundations"')
  expect(chapters[2]?.html).toContain('id="readability-first"')
  for (const chapter of chapters) expect(chapter.html).not.toContain('Private notes')
})

test('keeps code samples, prose and whitespace as written', async () => {
  const source = [
    '# Modules',
    '',
    'In Acme, the test configuration selects a browser.  ',
    'The next line begins here.',
    '',
    '```ts',
    "import { Price } from '@shop/types'",
    '```',
    '',
  ].join('\r\n')
  await writeFile(join(directory, '05-modules.md'), source)
  const { archive, chapters } = await buildDevelopmentBook(root)
  const file = unzipSync(archive)['workbench/dev/05-modules.md']
  expect(file && strFromU8(file)).toBe(source)
  const html = chapters.find(({ id }) => id === 'modules')?.html
  expect(html).toContain('In Acme, the test configuration selects a browser.')
  expect(html).toContain('@shop/types')
})

test.each([
  '[missing](02-design.md#missing)',
  '[escape](/outside)',
  '[source](../../packages/example.ts)',
  'https://example.org',
  '/Users/example/checkout',
  '/home/example/checkout',
  "```ts\nimport { is } from '@architect/is'\n```",
  "```ts\nimport { is } from '@benzed/architect/is'\n```",
])('rejects unpublished references in %s', async (value) => {
  await writeFile(join(directory, '02-design.md'), '# Design\n\n' + value)
  await expect(buildDevelopmentBook(root)).rejects.toThrow('02-design.md')
})

test('fails on a mixed workspace guide instead of publishing a partial book', async () => {
  await writeFile(join(directory, 'README.md'), '# Intro\n\n## Working in Architect\n\nLocal notes')
  await expect(buildDevelopmentBook(root)).rejects.toThrow(
    'Private workspace reference in docs/README.md',
  )
})

test('ignores unlisted files and fingerprints both chapters and templates', async () => {
  const first = await buildDevelopmentBook(root)
  await writeFile(join(directory, 'notes.md'), 'Local notes')
  const second = await buildDevelopmentBook(root)
  expect(second.archive).toEqual(first.archive)

  await writeFile(join(directory, '02-design.md'), '# Design\n\nAdded a new example.')
  const third = await buildDevelopmentBook(root)
  expect(third.archive).not.toEqual(second.archive)

  await writeFile(join(root, 'agents', 'ETHOS.md'), 'Updated template')
  expect((await buildDevelopmentBook(root)).archive).not.toEqual(third.archive)
})

test('rejects a workspace reference in a public template', async () => {
  await writeFile(join(root, 'agents', 'README.md'), 'Link to Architect')
  await expect(buildDevelopmentBook(root)).rejects.toThrow(
    'Private workspace reference in agents/README.md',
  )
})

test('requires a chapter title', async () => {
  await writeFile(join(directory, 'README.md'), 'Text without a heading')
  await expect(buildDevelopmentBook(root)).rejects.toThrow('README.md')
})

test('reports a missing book checkout without revealing the local path', async () => {
  await expect(buildDevelopmentBook(join(root, 'missing'))).rejects.toThrow(
    /^Expected a publication directory\. Check the configured book checkout\.$/,
  )
})

test.each(['missing', 'symlink'])(
  'rejects a %s chapter without reporting the local path',
  async (kind) => {
    const path = join(directory, '02-design.md')
    await rm(path)
    if (kind === 'symlink') await symlink(join(directory, 'README.md'), path)
    await expect(buildDevelopmentBook(root)).rejects.toThrow(
      /^Cannot read docs\/02-design.md. Check the publication source\.$/,
    )
  },
)

test('rejects a symlink to a private file in place of a template', async () => {
  const path = join(root, 'agents', 'AGENTS.md')
  await rm(path)
  await symlink(join(root, 'agents', 'private.md'), path)
  await expect(buildDevelopmentBook(root)).rejects.toThrow(
    'Cannot read agents/AGENTS.md. Check the publication source.',
  )
})

test('renders highlighted examples and download links before hydration', async () => {
  await writeFile(
    join(directory, '02-design.md'),
    '# 2. Design\n\n```ts\nconst tag = "<script>"\n```\n',
  )
  const { chapters } = await buildDevelopmentBook(root)
  const html = renderToString(createElement(DevelopmentBookPage, { chapters, name: 'Author' }))
  expect(html).toContain('id="design"')
  expect(html.match(/href="\.\/agents\.zip"/g)).toHaveLength(2)
  expect(html).toContain('download="agents.zip"')
  expect(html).not.toMatch(/href="[^"]*\.md"|book\.zip/)
  expect(html).toContain('class="shiki')
  expect(html).toMatch(/(?:&lt;|&#x3C;)script/u)
  expect(html).not.toContain('<script>')
})

test('marks recommendations beside code without changing the snippet or neutral examples', async () => {
  const labels = [
    '❌ **Avoid** losing the type.',
    '✅ **Prefer** preserving it.',
    '**Keep** the fallback.',
    'We **Prefer** plain text here.',
    '**Avoid**',
    '**Prefer**',
  ]
  const snippet = '\n\n```ts\nconst answer = 42\n```'
  await writeFile(
    join(directory, '02-design.md'),
    '# Design\n\n' + labels.map((label) => label + snippet).join('\n\n'),
  )
  const { chapters, archive } = await buildDevelopmentBook(root)
  const html = chapters.find((chapter) => chapter.id === 'design')?.html ?? ''
  expect(html).toContain('<p data-example="avoid">❌ <strong>Avoid</strong>')
  expect(html).toContain('<p data-example="prefer">✅ <strong>Prefer</strong>')
  expect(html.match(/data-example=/g)).toHaveLength(4)
  const blocks = html.match(/<pre[\s\S]*?<\/pre>/g) ?? []
  expect(blocks).toHaveLength(labels.length)
  for (const block of blocks) expect(block.replace(/<[^>]*>/g, '')).toBe('const answer = 42')
  const source = unzipSync(archive)['workbench/dev/02-design.md']
  expect(source && strFromU8(source)).toContain(labels.join(snippet + '\n\n'))
})
