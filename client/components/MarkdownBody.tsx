import type { RootContent } from 'hast'
import { createElement, type ReactNode } from 'react'

import type { Immutable } from '../util/Immutable'

export type MarkdownBodyProps = {
  readonly body: Immutable<RootContent[]>
  readonly headingOffset?: number
  readonly directives?: Readonly<
    Record<
      string,
      (props: {
        argument?: string | undefined
        inline: boolean
        children: ReactNode
        key: number
      }) => ReactNode
    >
  >
}

// Only the sanitized elements emitted by the build reach this renderer.
export function MarkdownBody({ body, headingOffset = 0, directives = {} }: MarkdownBodyProps) {
  function render(node: Immutable<RootContent>, key: number): ReactNode {
    if (node.type === 'text') return node.value
    if (node.type !== 'element') return undefined
    const { properties, tagName } = node
    const { dataDirective, dataArgument, className, ...props } = properties
    const children = node.children.map(render)
    if (typeof dataDirective === 'string') {
      const directive = directives[dataDirective]
      if (!directive) throw new Error('Missing renderer for ' + dataDirective)
      return directive({
        argument: typeof dataArgument === 'string' ? dataArgument : undefined,
        inline: tagName === 'span',
        children,
        key,
      })
    }
    const tag = /^h[1-6]$/.test(tagName)
      ? 'h' + Math.min(Number(tagName[1]) + headingOffset, 6)
      : tagName
    return createElement(
      tag,
      { ...props, key, className: Array.isArray(className) ? className.join(' ') : className },
      ...children,
    )
  }
  return body.map(render)
}
