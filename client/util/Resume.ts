import type { RootContent } from 'hast'

import type { ResumeContent } from '../../build/readResumeContent'
import type { Immutable } from './Immutable'

export type ResumeSource = Omit<ResumeContent, 'experience' | 'work'> & {
  experience: Omit<ResumeContent['experience'], 'positions'> & { positions: PositionSource[] }
  work: ResumeContent['work'] & {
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
  relatedPositions: readonly string[]
  previewIds: string[]
  url?: string | undefined
  artwork?: { label: string; accent: string } | undefined
  body: RootContent[]
}

type PositionSource = ResumeContent['experience']['positions'][number] & {
  project?: {
    title: string
    url?: string
    embedUrl?: string
    preview?: { src: string; poster: string; width: number; height: number }
  }
}
