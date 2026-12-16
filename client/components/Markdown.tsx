import { ActionIcon } from '@mantine/core'
import { useClipboard, useMounted } from '@mantine/hooks'
import { IconCheck, IconLink, IconCopy, IconX } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { HeaderTooltip } from './HeaderTooltip'
import { SiteIcon } from './SiteIcon'

import styles from './Markdown.module.css'

export type MarkdownProps = { readonly id: string; readonly html: string }

// The build renders Markdown with raw HTML disabled. Keep React updates outside that subtree.
export function Markdown({ id, html }: MarkdownProps) {
  const body = useRef<HTMLDivElement>(null)
  const [targets, setTargets] = useState<HTMLElement[]>([])
  useEffect(() => {
    if (body.current)
      setTargets([...body.current.querySelectorAll<HTMLElement>('h3[id],h4[id],h5[id],h6[id],pre')])
  }, [html])
  return (
    <>
      <div
        className={styles['prose']}
        id={id}
        ref={body}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {targets.map((target, index) =>
        createPortal(
          target.id ? (
            <CopyLink id={target.id} title={target.textContent ?? target.id} />
          ) : (
            <CopyButton code={target.querySelector('code')?.textContent ?? ''} />
          ),
          target,
          String(index),
        ),
      )}
    </>
  )
}

export type CopyLinkProps = { readonly id: string; readonly title: string }
export function CopyLink({ id, title }: CopyLinkProps) {
  const mounted = useMounted()
  return mounted ? <CopyButton id={id} title={title} /> : null
}

// Internal

type CopyButtonProps = CopyLinkProps | { readonly code: string }

function CopyButton(props: CopyButtonProps) {
  const { copy, copied, error } = useClipboard()
  const isCode = 'code' in props
  const label = error
    ? 'Copy failed'
    : copied
      ? 'Copied'
      : isCode
        ? 'Copy code'
        : 'Copy link to ' + props.title
  return (
    <HeaderTooltip label={label}>
      <ActionIcon
        variant="subtle"
        size={32}
        aria-label={label}
        onClick={() =>
          copy(isCode ? props.code : new URL('#' + props.id, window.location.href).href)
        }
      >
        <SiteIcon icon={error ? IconX : copied ? IconCheck : isCode ? IconCopy : IconLink} />
      </ActionIcon>
    </HeaderTooltip>
  )
}
