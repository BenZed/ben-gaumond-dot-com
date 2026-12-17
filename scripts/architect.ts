import { resolve } from 'node:path'

import { loadEnv } from 'vite'

export function architectDirectory() {
  const path = loadEnv('', process.cwd(), 'ARCHITECT_PATH')['ARCHITECT_PATH']?.trim()
  if (!path)
    throw new Error(
      'Set ARCHITECT_PATH in .env.local or the environment to the Architect checkout.',
    )
  return resolve(path)
}

export function publicationDirectory() {
  const root = process.env['ARCHITECT_CONTENT_PATH']?.trim() || architectDirectory()
  return resolve(root, 'dev')
}
