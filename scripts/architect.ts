import { resolve } from 'node:path'

import { loadEnv } from 'vite'

export function architectDirectory() {
  const path = configuredPath('ARCHITECT_PATH')
  if (!path)
    throw new Error(
      'Set ARCHITECT_PATH in .env.local or the environment to the Architect checkout.',
    )
  return resolve(path)
}

export function publicationDirectory() {
  const root = configuredPath('ARCHITECT_CONTENT_PATH') || architectDirectory()
  return resolve(root, 'dev')
}

// Internal

function configuredPath(name: 'ARCHITECT_PATH' | 'ARCHITECT_CONTENT_PATH') {
  return loadEnv('', process.cwd(), name)[name]?.trim()
}
