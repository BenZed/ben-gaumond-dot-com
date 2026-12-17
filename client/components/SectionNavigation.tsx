import { Anchor, Box, Group, Menu, UnstyledButton } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import type { ReactNode } from 'react'

import type { NavigationSection } from '../util/NavigationSection'
import { SiteIcon } from './SiteIcon'

import styles from './SectionNavigation.module.css'

const SECTION_CHEVRON_SIZE = 14

export type SectionNavigationProps = {
  readonly contentsOnly: boolean
  readonly sections: readonly NavigationSection[]
  readonly activeId: NavigationSection['id'] | undefined
  readonly compactTitle: ReactNode
}

export function SectionNavigation({
  contentsOnly,
  sections,
  activeId,
  compactTitle,
}: SectionNavigationProps) {
  return (
    <Box component="nav" className={styles['section-nav']} aria-label="Main navigation">
      <Group className={styles['section-links']} wrap="nowrap">
        {(contentsOnly ? sections.filter((section) => section.id === 'contents') : sections).map(
          (section) => (
            <Anchor
              key={section.id}
              href={`#${section.id}`}
              aria-current={activeId === section.id ? 'location' : undefined}
            >
              {section.label}
            </Anchor>
          ),
        )}
      </Group>
      <Box className={styles['compact-nav']}>
        <Menu
          position="bottom-start"
          floatingStrategy="fixed"
          offset={8}
          shadow="sm"
          withinPortal={false}
        >
          <Menu.Target>
            <UnstyledButton className={styles['section-trigger']} aria-label="Sections">
              {compactTitle}
              <SiteIcon icon={IconChevronDown} size={SECTION_CHEVRON_SIZE} />
            </UnstyledButton>
          </Menu.Target>
          <Menu.Dropdown className={styles['section-menu']} aria-label="Sections">
            {sections.map((section) => (
              <Menu.Item
                component="a"
                key={section.id}
                href={`#${section.id}`}
                aria-current={activeId === section.id ? 'location' : undefined}
              >
                {section.label}
              </Menu.Item>
            ))}
            <Menu.Divider />
            <Menu.Item component="a" href="#top">
              Back to top
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Box>
    </Box>
  )
}
