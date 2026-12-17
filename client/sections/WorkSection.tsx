import { useMemo } from 'react'

import { CaseStudy } from '../components/CaseStudy'
import { Section } from '../components/Section'
import type { Position, Resume } from '../util/Resume'

import sectionStyles from '../components/Section.module.css'
import styles from './WorkSection.module.css'

export type WorkSectionProps = {
  readonly work: Resume['work']
  readonly positions: readonly Position[]
}

export function WorkSection({ work, positions }: WorkSectionProps) {
  const byId = useMemo(
    () => new Map(positions.map((position) => [position.id, position])),
    [positions],
  )

  return (
    <Section
      id={work.section.id}
      className={[sectionStyles['section'], styles['work-section']].join(' ')}
      eyebrow={work.section.eyebrow}
      title={work.section.title}
    >
      <Section.Header aside={work.aside} />
      {work.caseStudies.map((study) => (
        <CaseStudy key={study.order} study={study} positions={byId} />
      ))}
    </Section>
  )
}
