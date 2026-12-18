import { cssVariablesResolver, theme } from '@architect/ui/theme'
import { Anchor, Box, Container, MantineProvider } from '@mantine/core'
import type { ReactNode } from 'react'

import { SiteFooter } from './SiteFooter'
import { SiteHeader, type SiteHeaderProps } from './SiteHeader'

import styles from './SiteLayout.module.css'

export type SiteLayoutProps = SiteHeaderProps & {
  readonly footerLabel: string
  readonly background?: ReactNode
  readonly children: ReactNode
}

export function SiteLayout({ footerLabel, background, children, ...header }: SiteLayoutProps) {
  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="auto"
    >
      {background}
      <Anchor className={styles['skip-link']} href="#main">
        Skip to content
      </Anchor>

      <Container size="var(--site-page-width)" className={styles['page-shell']} id="top">
        <SiteHeader {...header} />
        <Box component="main" id="main">
          {children}
        </Box>
        <SiteFooter name={header.name} role={footerLabel} />
      </Container>
    </MantineProvider>
  )
}
