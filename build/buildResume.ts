import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { is } from '@architect/is'
import { toString as plainText } from 'mdast-util-to-string'

import type { ResumeSource } from '../client/util/Resume'
import { isHttpsUrl, isId } from './contentValidators.ts'
import { compileMarkdown, parseMarkdown } from './parseMarkdown.ts'
import { readResumeContent, contentDirectory } from './readResumeContent.ts'

const projectsDirectory = resolve(contentDirectory, 'projects')
const isRecording = is.shape({
  url: isHttpsUrl,
  src: is.string.matches(/^\.\/[\w-]+\.mp4$/),
  poster: is.string.matches(/^\.\/[\w-]+\.(webp|jpg|png)$/),
  width: is.int.min(1),
  height: is.int.min(1),
}).strict
const isStudy = is.shape({
  title: is.string.nonEmpty,
  order: is.int.min(1),
  relatedPositions: is.array.of(isId).optional,
  url: isHttpsUrl.optional,
  artwork: is.shape({ label: is.string.nonEmpty, accent: is.string.nonEmpty }).strict.optional,
  recordings: is.dictionary.of(isId, isRecording).optional,
}).strict
const isPreview = is.shape({ position: isId }).strict
const isScreen = is.shape({}).strict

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
  const { recordings, relatedPositions = [], ...study } = isStudy.validate(frontmatter)
  for (const id of relatedPositions) {
    if (!positions.has(id)) throw new Error('Unknown related position ' + id)
  }
  const previewIds: string[] = []
  const body = compileMarkdown(tree, (node) => {
    if (node.name === 'screen' && node.type !== 'leafDirective') {
      isScreen.validate(node.attributes ?? {})
      return undefined
    }
    if (node.type !== 'leafDirective' || node.name !== 'preview')
      throw new Error('Unsupported directive: ' + node.name)
    const { position: id } = isPreview.validate(node.attributes)
    const position = positions.get(id)
    if (!position) throw new Error('Unknown preview position ' + id)
    if (position.project) throw new Error('Duplicate preview position ' + id)
    const media = recordings && Object.hasOwn(recordings, id) ? recordings[id] : undefined
    if (!media) throw new Error('Missing recording for ' + id)
    const label = plainText(node).trim()
    if (!label) throw new Error('Missing preview title for ' + id)
    const { url, ...preview } = media
    position.project = { title: label, url, preview }
    previewIds.push(id)
    return id
  })
  if (previewIds.length !== Object.keys(recordings ?? {}).length)
    throw new Error('Each recording needs one ::preview directive')

  return { ...study, relatedPositions, body, previewIds }
}
