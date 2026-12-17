import { createHash } from 'node:crypto'
import { appendFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

import { buildDevelopmentBook } from '../build/buildDevelopmentBook.ts'
import { publicationDirectory } from './architect.ts'

export async function planPublication(
  archive: Uint8Array,
  event: string | undefined,
  base: string | undefined,
) {
  const digest = sha256(archive)
  if (event !== 'schedule') return { publish: true, digest }
  if (!base) throw new Error('Missing Pages URL')
  const url = new URL('dev/agents.zip', base.endsWith('/') ? base : `${base}/`)
  const response = await fetch(url, { signal: AbortSignal.timeout(30000), cache: 'no-store' })
  if (response.status === 404) return { publish: true, digest }
  if (!response.ok) throw new Error(`Cannot compare published archive (HTTP ${response.status})`)
  const published = new Uint8Array(await response.arrayBuffer())
  return { publish: sha256(published) !== digest, digest }
}

// Internal

function sha256(bytes: Uint8Array) {
  return createHash('sha256').update(bytes).digest('hex')
}

// CLI entry point
const entry = process.argv[1]
if (entry && pathToFileURL(entry).href === import.meta.url) {
  const { GITHUB_OUTPUT: output, GITHUB_EVENT_NAME: event, SITE_URL: base } = process.env
  if (!output) throw new Error('Missing GitHub Actions output path')
  const { archive } = await buildDevelopmentBook(publicationDirectory())
  const { publish, digest } = await planPublication(archive, event, base)
  await appendFile(output, `publish=${publish}\ndigest=${digest}\n`)
  if (!publish) console.log('The published book and agent templates are current.')
}
