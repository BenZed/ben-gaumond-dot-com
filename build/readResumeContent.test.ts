import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, test } from 'vitest'

import { contentDirectory, readResumeContent } from './readResumeContent'

let directory: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'resume-'))
  await cp(contentDirectory, directory, { recursive: true })
})
afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

test('the experience index orders positions and each paragraph becomes a highlight', async () => {
  const [first, second] = readResumeContent(directory).experience.positions
  if (!first || !second) throw new Error('Expected two positions')
  await writeFile(
    join(directory, 'experience.md'),
    `---
id: history
label: History
title: Positions
eyebrow: Employment
positions: [${second.id}, ${first.id}]
---

Previous roles.
`,
  )
  const file = join(directory, 'experience', second.id + '.md')
  await writeFile(file, (await readFile(file, 'utf8')) + '\nAnother **highlight**.\n')
  const { positions } = readResumeContent(directory).experience
  expect(positions.map((p) => p.id)).toEqual([second.id, first.id])
  expect(positions[0]?.highlights.at(-1)).toContainEqual(
    expect.objectContaining({ tagName: 'strong' }),
  )
})

test('reports the position file when a highlight contains an unsupported directive', async () => {
  const role = readResumeContent(directory).experience.positions[0]
  if (!role) throw new Error('Expected one position')
  const file = join(directory, 'experience', role.id + '.md')
  await writeFile(file, (await readFile(file, 'utf8')) + '\n:unknown[extra]\n')
  expect(() => readResumeContent(directory)).toThrow(
    role.id + '.md — Unsupported directive: unknown',
  )
})

test('rejects unknown featured tools before rendering', async () => {
  await writeFile(
    join(directory, 'toolkit.md'),
    `---
label: Tools
tools: []
areas: []
featuredToolIds: [missing]
---

Toolkit note.
`,
  )
  expect(() => readResumeContent(directory)).toThrow('toolkit.md — Unknown tool ID missing')
})

test('reports the source and field of an invalid date', async () => {
  const role = readResumeContent(directory).experience.positions[0]
  if (!role) throw new Error('Expected a position')
  const file = join(directory, 'experience', role.id + '.md')
  await writeFile(file, (await readFile(file, 'utf8')).replace(role.dates.start, '2021-13'))
  expect(() => readResumeContent(directory)).toThrow(role.id + '.md — dates.start')
})

test('normalizes surrounding whitespace and rejects empty labels', async () => {
  const file = join(directory, 'work.md')
  const source = await readFile(file, 'utf8')
  await writeFile(file, source.replace(/^label:.*$/m, 'label: "  Projects  "'))
  expect(readResumeContent(directory).work.section.label).toBe('Projects')
  await writeFile(file, source.replace(/^label:.*$/m, 'label: "   "'))
  expect(() => readResumeContent(directory)).toThrow('work.md — label')
})
