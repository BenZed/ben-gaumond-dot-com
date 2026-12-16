import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { unzipSync, strFromU8 } from 'fflate'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { DevelopmentBookPage } from '../client/pages/DevelopmentBookPage'
import { bookFiles, buildDevelopmentBook } from './buildDevelopmentBook'

let directory: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'book-'))
  for (const name of bookFiles) await writeFile(join(directory, name), '# ' + name)
  await writeFile(
    join(directory, 'README.md'),
    '# Intro\n\n[Start](01-readability.md#first)\n\n## Working in ExampleRepo\nPrivate notes',
  )
  await writeFile(
    join(directory, '00-table-of-contents.md'),
    '# Contents\n\n## ExampleRepo packages\nPrivate chapters',
  )
  await writeFile(
    join(directory, '01-readability.md'),
    '# Readability\n\n## First\n\nSee [source](../../private.ts).',
  )
})
afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

test('publishes only public chapters and resolves links within the HTML book', async () => {
  await writeFile(join(directory, 'notes.md'), 'Private notes')
  const { files, chapters, archive } = await buildDevelopmentBook(directory)
  const extracted = unzipSync(archive)
  expect(Object.keys(extracted)).toEqual(bookFiles)
  for (const [name, bytes] of Object.entries(extracted))
    expect(strFromU8(bytes)).toBe(files.get(name))
  expect(files.get('README.md')).toContain('[Start](01-readability.md#first)')
  expect(files.get('01-readability.md')).toContain('See source.')
  expect(chapters[0]?.html).toContain('href="#readability-first"')
  expect(chapters[2]?.html).toContain('id="readability-first"')
  for (const content of files.values()) expect(content).not.toMatch(/private|examplerepo/i)
})

test.each([
  '[missing](02-design.md#missing)',
  '[escape](/outside)',
  'ExampleRepo',
  'https://example.org',
])('rejects unpublished references in %s', async (value) => {
  await writeFile(join(directory, '02-design.md'), '# Design\n\n' + value)
  await expect(buildDevelopmentBook(directory)).rejects.toThrow('02-design.md')
})

test('requires the publication boundary', async () => {
  await writeFile(join(directory, 'README.md'), '# Intro\nPrivate notes')
  await expect(buildDevelopmentBook(directory)).rejects.toThrow('publication boundary')
})

test.each(['missing', 'symlink'])(
  'rejects a %s chapter without reporting the local path',
  async (kind) => {
    const path = join(directory, '02-design.md')
    await rm(path)
    if (kind === 'symlink') await symlink(join(directory, 'README.md'), path)
    await expect(buildDevelopmentBook(directory)).rejects.toThrow(
      /^Cannot read development book file 02-design.md. Check DEVELOPMENT_BOOK_PATH\.$/,
    )
  },
)

test('renders highlighted examples and download links before hydration', async () => {
  await writeFile(
    join(directory, '02-design.md'),
    '# 2. Design\n\n```ts\nconst tag = "<script>"\n```\n',
  )
  const { chapters } = await buildDevelopmentBook(directory)
  const html = renderToString(createElement(DevelopmentBookPage, { chapters, name: 'Author' }))
  expect(html).toContain('id="design"')
  expect(html).toContain('href="./book.zip"')
  expect(html).toContain('download="02-design.md"')
  expect(html).toContain('class="shiki')
  expect(html).toMatch(/(?:&lt;|&#x3C;)script/u)
  expect(html).not.toContain('<script>')
})
