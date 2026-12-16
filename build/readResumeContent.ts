import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import type { Root } from 'mdast'
import { z } from 'zod'

import { compileMarkdown, parseMarkdown } from './parseMarkdown.ts'

export const contentDirectory = resolve('content')

const text = z.string().trim().min(1)
const id = text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const url = z.url({ protocol: /^https$/ })
const month = text.regex(/^\d{4}-(0[1-9]|1[0-2])$/)
const ids = z.array(id).refine((values) => new Set(values).size === values.length, 'Duplicate ID')
const section = z.strictObject({ id, label: text, title: text, eyebrow: text })
const profile = z.strictObject({
  id,
  name: text,
  role: text,
  headline: text,
  location: text,
  shortLocation: text,
  linkedinUrl: url,
  websiteUrl: url,
  portrait: text,
  siteRepositoryUrl: url,
})
const toolkit = z.strictObject({
  label: text,
  featuredToolIds: ids,
  areas: z.array(z.strictObject({ label: text, toolIds: ids, summary: text })),
  tools: z.array(z.strictObject({ id, label: text, url })),
})
const history = section.extend({ positions: ids })
const position = z.strictObject({
  company: text,
  title: text,
  url: url.optional(),
  dates: z.strictObject({ start: month, end: month.optional() }),
  location: z.strictObject({ place: text.optional(), mode: text }),
  employment: z.strictObject({ type: text, schedule: text }),
  description: z.array(text).default([]),
  skills: z.array(text).default([]),
})

export type ResumeContent = ReturnType<typeof readResumeContent>

export function readProfile(directory = contentDirectory) {
  return read(directory, 'index.md', profile, ({ id, ...basics }, tree) => ({
    ...basics,
    section: { id, title: basics.name },
    summary: caption(tree),
  }))
}

export function readResumeContent(directory = contentDirectory) {
  const basics = readProfile(directory)
  const about = read(directory, 'about.md', section, (section, tree) => ({
    section,
    body: compileMarkdown(tree),
  }))
  const work = read(directory, 'work.md', section, (section, tree) => ({
    section,
    aside: caption(tree),
  }))
  const experience = read(
    directory,
    'experience.md',
    history,
    ({ positions, ...section }, tree) => ({
      section,
      aside: caption(tree),
      positions: positions.map((id) => readPosition(directory, id)),
    }),
  )
  const { tools, ...kit } = read(directory, 'toolkit.md', toolkit, (data, tree) => {
    const known = new Set(data.tools.map((tool) => tool.id))
    if (known.size !== data.tools.length) throw new Error('Duplicate tool ID')
    for (const key of [...data.featuredToolIds, ...data.areas.flatMap((area) => area.toolIds)])
      if (!known.has(key)) throw new Error('Unknown tool ID ' + key)
    return { ...data, note: caption(tree) }
  })
  return { basics, about, work, experience, tools, toolkit: kit }
}

// Internal

function readPosition(directory: string, id: string) {
  return read(directory, 'experience/' + id + '.md', position, (data, tree) => {
    if (!tree.children.length) throw new Error('Expected at least one highlight')
    const highlights = tree.children.map((node) => {
      if (node.type !== 'paragraph') throw new Error('Write each highlight as a paragraph')
      return compileMarkdown({ type: 'root', children: node.children })
    })
    return { ...data, id, highlights }
  })
}

function caption(tree: Root) {
  const [paragraph] = tree.children
  if (
    tree.children.length !== 1 ||
    paragraph?.type !== 'paragraph' ||
    paragraph.children.length !== 1 ||
    paragraph.children[0]?.type !== 'text'
  )
    throw new Error('Expected one plain text paragraph')
  return paragraph.children[0].value.replace(/\n/g, ' ')
}

function read<T, R>(
  directory: string,
  file: string,
  schema: z.ZodType<T>,
  build: (metadata: T, tree: Root) => R,
): R {
  try {
    const { frontmatter, tree } = parseMarkdown(readFileSync(resolve(directory, file), 'utf8'))
    return build(schema.parse(frontmatter), tree)
  } catch (error) {
    if (!(error instanceof Error)) throw error
    throw new Error(file + ' — ' + error.message, { cause: error })
  }
}
