import { Anchor, Box, Group } from '@mantine/core'
import { useRef, type ReactNode } from 'react'

import { useActiveSection } from '../hooks/useActiveSection'
import { useWriteOn, type WriteOnAnimation } from '../hooks/useWriteOn'
import type { NavigationSection } from '../util/NavigationSection'
import { ColorModeControl } from './ColorModeControl'
import { ProfileMark } from './ProfileMark'
import { SectionNavigation } from './SectionNavigation'

import styles from './SiteHeader.module.css'

const WRITE_IN: WriteOnAnimation = { from: 0, to: 1, delay: 150, duration: 260, steps: 14 } as const
const WRITE_OUT: WriteOnAnimation = { from: 1, to: 0, duration: 150, steps: 10 } as const

export type SiteHeaderProps = {
  readonly name: string
  readonly actions: ReactNode
  readonly book?: boolean
  readonly sections: readonly NavigationSection[]
}

export function SiteHeader({ name, actions, book, sections }: SiteHeaderProps) {
  const header = useRef<HTMLElement>(null)
  const { current, previous } = useActiveSection(header, sections)
  const changing = current !== previous
  const currentLabel =
    sections.find(({ id }) => id === current)?.label ?? (book ? 'Development book' : undefined)
  const previousLabel = changing ? sections.find(({ id }) => id === previous)?.label : undefined

  const title = (
    <Box component="span" className={styles['header-title']}>
      <ProfileMark
        src={book ? '../totally-what-i-look-like.png' : './totally-what-i-look-like.png'}
        size="var(--header-title-size)"
      />
      {(currentLabel || previousLabel) && (
        <Box component="span" className={styles['header-label']} aria-hidden="true">
          {previousLabel && (
            <HeaderLabel key={`out-${previous}`} label={previousLabel} motion="out" />
          )}
          {currentLabel && (
            <HeaderLabel
              key={`in-${current}`}
              label={currentLabel}
              motion={changing ? 'in' : undefined}
            />
          )}
        </Box>
      )}
    </Box>
  )

  return (
    <Box component="header" className={styles['site-header']} ref={header}>
      <Anchor className={styles['home-link']} href="#top" aria-label={`${name}, back to top`}>
        {title}
      </Anchor>

      <SectionNavigation
        contentsOnly={book ?? false}
        sections={sections}
        activeId={current}
        compactTitle={title}
      />

      <Group className={styles['header-actions']} gap={4} wrap="nowrap">
        <ColorModeControl />

        {actions}
      </Group>
    </Box>
  )
}

// Internal

type HeaderLabelProps = {
  readonly label: string
  readonly motion?: 'in' | 'out' | undefined
}

function HeaderLabel({ label, motion }: HeaderLabelProps) {
  const writeOn = useWriteOn<HTMLSpanElement>(
    motion === 'in' ? WRITE_IN : motion === 'out' ? WRITE_OUT : undefined,
  )

  return (
    <Box component="span" {...writeOn}>
      {label}
    </Box>
  )
}
