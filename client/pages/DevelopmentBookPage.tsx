import { Button, Group, Title, Textarea } from '@mantine/core'
import { useClipboard, useMounted } from '@mantine/hooks'
import {
  IconArrowLeft,
  IconArrowRight,
  IconCopy,
  IconHome,
  IconCheck,
  IconFileZip,
} from '@tabler/icons-react'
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
          <AgentSetup />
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

const initializationPrompt = `Download https://bengaumond.com/dev/agents.zip and extract it into a temporary directory outside this project. Review the files before installing anything.

Read the project's existing AGENTS.md files and workbench instructions, if present. Compare them with the downloaded guidance. Preserve existing files and project-specific conventions. Propose a merge for any overlapping instructions and ask me to resolve conflicts before making changes. Never overwrite or ignore an existing AGENTS.md.

Install the agreed instructions at the project root, initialize the local workbench using workbench/README.md, verify that Git ignores it, and summarize what changed.`

function AgentSetup() {
  const mounted = useMounted()
  const { copy, copied, error } = useClipboard()
  return (
    <Group gap="xs" className={styles['setup']}>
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
      {mounted && (
        <Button
          variant="light"
          size="xs"
          px="xs"
          aria-live="polite"
          leftSection={<SiteIcon icon={copied ? IconCheck : IconCopy} />}
          onClick={() => copy(initializationPrompt)}
        >
          {copied ? 'Prompt copied' : 'Copy initialization prompt'}
        </Button>
      )}
      {error && (
        <Textarea
          label="Copy the prompt manually"
          value={initializationPrompt}
          readOnly
          rows={7}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </Group>
  )
}
