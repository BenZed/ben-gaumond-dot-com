import { Button, Group, Title } from '@mantine/core'
import { IconArrowLeft, IconArrowRight, IconHome, IconFileZip } from '@tabler/icons-react'
import { useEffect } from 'react'

import { IconLink } from '../components/IconLink'
import { Markdown, CopyLink } from '../components/Markdown'
import { SiteIcon } from '../components/SiteIcon'
import { SiteLayout } from '../components/SiteLayout'
import type { NavigationSection } from '../util/NavigationSection'

import styles from './DevelopmentBookPage.module.css'

type Chapter = NavigationSection & {
  readonly title: string
  readonly html: string
}

export type DevelopmentBookPageProps = {
  readonly name: string
  readonly chapters: readonly Chapter[]
}

export function DevelopmentBookPage({ name, chapters }: DevelopmentBookPageProps) {
  // Client rendering and web fonts can finish after the browser resolves the initial fragment.
  useEffect(() => {
    const { hash } = window.location
    if (!hash) return
    const target = document.getElementById(hash.slice(1))
    if (!target) return
    let cancelled = false
    const frame = requestAnimationFrame(() => {
      void document.fonts.ready.then(() => {
        if (!cancelled && window.location.hash === hash)
          target.scrollIntoView({ behavior: 'instant' })
      })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [])
  return (
    <SiteLayout
      book
      name={name}
      footerLabel="Development book"
      sections={chapters}
      actions={
        <>
          <IconLink
            href="./agents.zip"
            download="agents.zip"
            icon={IconFileZip}
            label="Download agents.zip"
          />
          <IconLink href="../" icon={IconHome} label="Return to résumé" />
        </>
      }
    >
      <div className={styles['reader']}>
        <aside className={styles['rail']}>
          <nav aria-label="Book chapters">
            <p className={styles['eyebrow']}>In this book</p>
            {chapters.map(({ id, label }, i) => (
              <a key={id} href={'#' + id}>
                <span>{i < 2 ? '—' : String(i - 1).padStart(2, '0')}</span>
                {label}
              </a>
            ))}
          </nav>
          <Button
            component="a"
            href="./agents.zip"
            download="agents.zip"
            variant="subtle"
            size="xs"
            px="xs"
            leftSection={<SiteIcon icon={IconFileZip} />}
          >
            Download agents.zip
          </Button>
        </aside>
        <div className={styles['chapters']}>
          {chapters.map(({ id, title, label, html }, index) => {
            const previous = chapters[index - 1]
            const next = chapters[index + 1]
            return (
              <article key={id} id={id} aria-labelledby={id + '-title'}>
                <Group justify="space-between" gap={4} wrap="nowrap">
                  <span className={styles['eyebrow']}>
                    {index < 2
                      ? 'Development book'
                      : 'Chapter ' + String(index - 1).padStart(2, '0')}
                  </span>
                  <Group gap={0} wrap="nowrap" className={styles['actions']}>
                    <CopyLink id={id} title={label} />
                  </Group>
                </Group>
                <Title id={id + '-title'} order={index === 0 ? 1 : 2}>
                  {index < 2 ? title : label}
                </Title>
                <Markdown id={id + '-body'} html={html} />
                <nav className={styles['paging']} aria-label={label + ' navigation'}>
                  {previous && (
                    <a href={'#' + previous.id}>
                      <SiteIcon icon={IconArrowLeft} />
                      {previous.label}
                    </a>
                  )}
                  {next && (
                    <a href={'#' + next.id}>
                      {next.label}
                      <SiteIcon icon={IconArrowRight} />
                    </a>
                  )}
                </nav>
              </article>
            )
          })}
        </div>
      </div>
    </SiteLayout>
  )
}
