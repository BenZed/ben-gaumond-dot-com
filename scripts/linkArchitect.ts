import { existsSync, lstatSync, mkdirSync, readlinkSync, symlinkSync, unlinkSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { architectDirectory } from './architect.ts'

const root = architectDirectory()
const scope = resolve('node_modules/@architect')
const packages = ['is', 'callable', 'metadata', 'types', 'ui']
for (const name of packages) {
  const source = join(root, 'packages', name)
  const entry = name === 'ui' ? 'theme/index.ts' : 'index.ts'
  if (!existsSync(join(source, entry)) || !existsSync(join(source, 'package.json')))
    throw new Error('Missing @architect/' + name + '. Check ARCHITECT_PATH.')
  if (
    name !== 'is' &&
    name !== 'ui' &&
    !existsSync(join(root, 'node_modules/@architect', name, 'index.ts'))
  )
    throw new Error(
      'Install workspace dependencies in the Architect checkout to resolve @architect/' +
        name +
        '.',
    )
}

mkdirSync(scope, { recursive: true })
for (const name of packages) {
  const target = join(scope, name)
  const source = join(root, 'packages', name)
  const entry = lstatSync(target, { throwIfNoEntry: false })
  if (entry) {
    if (!entry.isSymbolicLink())
      throw new Error('Refusing to overwrite installed package @architect/' + name + '.')
    if (readlinkSync(target) === source) continue
    unlinkSync(target)
  }
  symlinkSync(source, target, 'junction')
}
