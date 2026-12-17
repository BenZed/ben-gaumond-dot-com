import { createBuilder } from 'vite'

// The bundled config imports Architect's TypeScript through the tsx loader.
const builder = await createBuilder({ configLoader: 'bundle' })
await builder.buildApp()
