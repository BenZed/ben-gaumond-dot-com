import type { RootContent } from 'hast'

import type source from '../../content/resume.json'
import type { Immutable } from './Immutable'

export type ResumeSource = Omit<typeof source, 'experience' | 'work'> & {
  experience: Omit<typeof source.experience, 'positions'> & { positions: PositionSource[] }
  work: typeof source.work & {
    caseStudies: CaseStudySource[]
  }
}

export type Resume = Immutable<ResumeSource>
export type Position = Resume['experience']['positions'][number]
export type Tool = Resume['tools'][number]

// Internal

type CaseStudySource = {
  title: string
  order: number
  relatedPositions: string[]
  previewIds: string[]
  url?: string | undefined
  artwork?: { label: string; accent: string } | undefined
  body: RootContent[]
}

type PositionSource = Omit<
  (typeof source.experience.positions)[number],
  'description' | 'skills'
> & {
  description: string[]
  skills: string[]
  project?: {
    title: string
    url?: string
    embedUrl?: string
    preview?: { src: string; poster: string; width: number; height: number }
  }
}
