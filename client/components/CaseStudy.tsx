import { Anchor, Group, Stack, Title } from '@mantine/core'

import { isProjectPosition } from '../util/ProjectPosition'
import type { Position, Resume } from '../util/Resume'
import { ExternalLink } from './ExternalLink'
import { MarkdownBody } from './MarkdownBody'
import { ProjectCard } from './ProjectCard'

import typography from '../Typography.module.css'
import styles from './CaseStudy.module.css'

export type CaseStudyProps = {
  readonly study: Resume['work']['caseStudies'][number]
  readonly positions: ReadonlyMap<string, Position>
}

export function CaseStudy({ study, positions }: CaseStudyProps) {
  const projectPositions = study.previewIds.map((id) => {
    const position = positions.get(id)
    if (!position || !isProjectPosition(position)) throw new Error('Missing preview position ' + id)
    return position
  })
  const relatedRoles = study.relatedPositions.map((id) => {
    const position = positions.get(id)
    if (!position) throw new Error('Missing related position ' + id)
    return position
  })
  return (
    <Stack component="article" className={styles['study']} gap="md">
      <div className={styles['body']}>
        <Title order={3}>{study.title}</Title>
        <MarkdownBody
          body={study.body}
          headingOffset={2}
          directives={{
            screen: ({ key, inline, children }) =>
              inline ? (
                <span key={key} className={styles['screen']}>
                  {children}
                </span>
              ) : (
                <div key={key} className={styles['screen']}>
                  {children}
                </div>
              ),
            preview: ({ key, argument }) => {
              const index = projectPositions.findIndex((position) => position.id === argument)
              const position = projectPositions[index]
              if (!position) throw new Error('Missing project for ' + argument)
              return (
                <div className={styles['preview']} key={key}>
                  <ProjectCard position={position} artwork={study.artwork} index={index} />
                </div>
              )
            },
          }}
        />
      </div>
      {study.url && <ExternalLink href={study.url} label="View project" />}

      {relatedRoles.length > 0 && (
        <Group className={styles['related-roles']} gap="sm">
          {relatedRoles.map((position) => (
            <Anchor key={position.id} href={`#${position.id}`} className={typography['text-link']}>
              {position.company} experience
            </Anchor>
          ))}
        </Group>
      )}

      {projectPositions.some(({ project }) => project.url) && (
        <Group className={styles['print-project-links']} gap="xs">
          {projectPositions.map(({ id, project: { title, url } }) =>
            url ? (
              <Anchor key={id} href={url} inherit>
                {title}
              </Anchor>
            ) : undefined,
          )}
        </Group>
      )}
    </Stack>
  )
}
