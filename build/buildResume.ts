import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { toString as plainText } from 'mdast-util-to-string'
import { z } from 'zod'

import type { ResumeSource } from '../client/util/Resume'
import { compileMarkdown, parseMarkdown } from './parseMarkdown.ts'
import { readResumeContent, contentDirectory } from './readResumeContent.ts'

const projectsDirectory = resolve(contentDirectory, 'projects')
const projectUrl = z.url({ protocol: /^https$/ })
const recording = z.strictObject({
  url: projectUrl,
  src: z.string().regex(/^\.\/[\w-]+\.mp4$/),
  poster: z.string().regex(/^\.\/[\w-]+\.(webp|jpg|png)$/),
  width: z.int().positive(),
  height: z.int().positive(),
})
const metadata = z.strictObject({
  title: z.string().trim().min(1),
  order: z.int().positive(),
  relatedPositions: z.array(z.string().min(1)).default([]),
  url: projectUrl.optional(),
  artwork: z.strictObject({ label: z.string().min(1), accent: z.string().min(1) }).optional(),
  recordings: z.record(z.string(), recording).default({}),
})
const previewAttributes = z.strictObject({ position: z.string().min(1) })

export function buildResume(documents = readStudies()): ResumeSource {
  const source = readResumeContent()
  const positions: ResumeSource['experience']['positions'] = source.experience.positions
  const byId = new Map(positions.map((position) => [position.id, position]))
  const orders = new Set<number>()
  const caseStudies = documents
    .map(({ file, document }) => {
      try {
        const study = compileStudy(document, byId)
        if (orders.has(study.order)) throw new Error('Duplicate case study order ' + study.order)
        orders.add(study.order)
        return study
      } catch (error) {
        if (!(error instanceof Error)) throw error
        throw new Error(file + ' — ' + error.message, { cause: error })
      }
    })
    .sort((a, b) => a.order - b.order)
  return {
    ...source,
    experience: { ...source.experience, positions },
    work: { ...source.work, caseStudies },
  }
}

// Internal

function readStudies() {
  return readdirSync(projectsDirectory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map(({ name: file }) => ({
      file,
      document: readFileSync(resolve(projectsDirectory, file), 'utf8'),
    }))
}

function compileStudy(
  document: string,
  positions: ReadonlyMap<string, ResumeSource['experience']['positions'][number]>,
) {
  const { frontmatter, tree } = parseMarkdown(document)
  const { recordings, ...study } = metadata.parse(frontmatter)
  for (const id of study.relatedPositions) {
    if (!positions.has(id)) throw new Error('Unknown related position ' + id)
  }
  const previewIds: string[] = []
  const body = compileMarkdown(tree, (node) => {
    if (node.name === 'screen' && node.type !== 'leafDirective') {
      z.strictObject({}).parse(node.attributes ?? {})
      return undefined
    }
    if (node.type !== 'leafDirective' || node.name !== 'preview')
      throw new Error('Unsupported directive: ' + node.name)
    const { position: id } = previewAttributes.parse(node.attributes)
    const position = positions.get(id)
    if (!position) throw new Error('Unknown preview position ' + id)
    if (position.project) throw new Error('Duplicate preview position ' + id)
    const media = recordings[id]
    if (!media) throw new Error('Missing recording for ' + id)
    const label = plainText(node).trim()
    if (!label) throw new Error('Missing preview title for ' + id)
    const { url, ...preview } = media
    position.project = { title: label, url, preview }
    previewIds.push(id)
    return id
  })
  if (previewIds.length !== Object.keys(recordings).length)
    throw new Error('Each recording needs one ::preview directive')

  return { ...study, body, previewIds }
}
