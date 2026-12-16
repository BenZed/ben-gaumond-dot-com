import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { is, type Predicate } from '@architect/is'
import type { Root } from 'mdast'

import { isHttpsUrl, isId } from './contentValidators.ts'
import { compileMarkdown, parseMarkdown } from './parseMarkdown.ts'

export const contentDirectory = resolve('content')

const isText = is.string.nonEmpty
const isMonth = is.string.matches(/^\d{4}-(0[1-9]|1[0-2])$/)
const isIdList = is.array
  .of(isId)
  .refine((values) => new Set(values).size === values.length, 'a list of unique IDs')
const sectionFields = { id: isId, label: isText, title: isText, eyebrow: isText }
const isSection = is.shape(sectionFields).strict
const isProfile = is.shape({
  id: isId,
  name: isText,
  role: isText,
  headline: isText,
  location: isText,
  shortLocation: isText,
  linkedinUrl: isHttpsUrl,
  websiteUrl: isHttpsUrl,
  portrait: isText,
  siteRepositoryUrl: isHttpsUrl,
}).strict
const isToolkit = is.shape({
  label: isText,
  featuredToolIds: isIdList,
  areas: is.array.of(is.shape({ label: isText, toolIds: isIdList, summary: isText }).strict),
  tools: is.array.of(is.shape({ id: isId, label: isText, url: isHttpsUrl }).strict),
}).strict
const isHistory = is.shape({ ...sectionFields, positions: isIdList }).strict
const isPosition = is.shape({
  company: isText,
  title: isText,
  url: isHttpsUrl.optional,
  dates: is.shape({ start: isMonth, end: isMonth.optional }).strict,
  location: is.shape({ place: isText.optional, mode: isText }).strict,
  employment: is.shape({ type: isText, schedule: isText }).strict,
  description: is.array.of(isText).optional,
  skills: is.array.of(isText).optional,
}).strict

export type ResumeContent = ReturnType<typeof readResumeContent>

export function readProfile(directory = contentDirectory) {
  return read(directory, 'index.md', isProfile, ({ id, ...basics }, tree) => ({
    ...basics,
    section: { id, title: basics.name },
    summary: caption(tree),
  }))
}

export function readResumeContent(directory = contentDirectory) {
  const basics = readProfile(directory)
  const about = read(directory, 'about.md', isSection, (section, tree) => ({
    section,
    body: compileMarkdown(tree),
  }))
  const work = read(directory, 'work.md', isSection, (section, tree) => ({
    section,
    aside: caption(tree),
  }))
  const experience = read(
    directory,
    'experience.md',
    isHistory,
    ({ positions, ...section }, tree) => ({
      section,
      aside: caption(tree),
      positions: positions.map((id) => readPosition(directory, id)),
    }),
  )
  const { tools, ...kit } = read(directory, 'toolkit.md', isToolkit, (data, tree) => {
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
  return read(directory, 'experience/' + id + '.md', isPosition, (data, tree) => {
    if (!tree.children.length) throw new Error('Expected at least one highlight')
    const highlights = tree.children.map((node) => {
      if (node.type !== 'paragraph') throw new Error('Write each highlight as a paragraph')
      return compileMarkdown({ type: 'root', children: node.children })
    })
    return {
      ...data,
      description: data.description ?? [],
      skills: data.skills ?? [],
      id,
      highlights,
    }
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
  validator: Predicate<T>,
  build: (metadata: T, tree: Root) => R,
): R {
  try {
    const { frontmatter, tree } = parseMarkdown(readFileSync(resolve(directory, file), 'utf8'))
    return build(validator.validate(frontmatter), tree)
  } catch (error) {
    if (!(error instanceof Error)) throw error
    throw new Error(file + ' — ' + error.message, { cause: error })
  }
}
