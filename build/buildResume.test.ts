import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'

import { ResumePage } from '../client/pages/ResumePage'
import { buildResume } from './buildResume'

const first = '::preview[In and Out]{position="pbs-scribbles-ink-s1"}'
const second = '::preview[Far and Away]{position="pbs-scribbles-ink-s2"}'
const metadata = `---
title: Sample study
order: 1
artwork: {label: Test, accent: Studio}
recordings:
  pbs-scribbles-ink-s1:
    url: https://example.com/first
    src: ./first.mp4
    poster: ./first.webp
    width: 576
    height: 370
  pbs-scribbles-ink-s2:
    url: https://example.com/second
    src: ./second.mp4
    poster: ./second.webp
    width: 576
    height: 370
---

`

function render(body: string) {
  return renderToStaticMarkup(
    createElement(ResumePage, buildResume([{ file: 'sample.md', document: metadata + body }])),
  )
}

test('renders arbitrary headings and formatted prose between previews in document order', () => {
  const html = render(`${second}

## A different heading

A **bold** introduction.

A [link](https://example.com).

- First
- Second

${first}

More *prose*.`)
  expect(html).toContain('<h4>A different heading</h4>')
  expect(html).toContain('<strong>bold</strong>')
  expect(html).toContain('<a href="https://example.com">link</a>')
  expect(html).toContain('<li>First</li>')
  expect(html).toContain('<em>prose</em>')
  const order = ['./second.mp4', 'A different heading', './first.mp4', 'More <em>'].map((text) =>
    html.indexOf(text),
  )
  expect(order.every((index) => index >= 0)).toBe(true)
  expect(order).toEqual(order.toSorted((a, b) => a - b))
  expect(html.match(/<video/g)).toHaveLength(2)
})

test('supports nested directives, code samples and safe inline markup', () => {
  const html = render(`:::screen

> ${first}

:::

A :screen[small *note*].

\`\`\`md
::unknown
\`\`\`

[unsafe](javascript:alert) <script>alert()</script>

${second}`)
  expect(html).toMatch(/<blockquote>[\s\S]*first\.mp4[\s\S]*<\/blockquote>/)
  expect(html).toContain('small <em>note</em>')
  expect(html).toContain('::unknown')
  expect(html).not.toContain('javascript:')
  expect(html).not.toContain('<script>')
})

test.each([
  [first, '', 'Each recording'],
  [first, second, 'Duplicate preview'],
  [first, '::preview[Test]{position="missing"}', 'Unknown preview'],
  [first, '::other', 'Unsupported directive'],
  [first, ':preview[Game]', 'Unsupported directive'],
  ['title: Sample study', 'title: "   "', 'title'],
  ['width: 576', 'width: 576\n    extra: true', 'extra'],
  ['order: 1', 'order: 1.5', 'order'],
  ['order: 1', 'order: 1\nrelatedPositions: null', 'relatedPositions'],
  [first, first + '\n\n:screen[note]{extra="true"}', 'extra'],
  ['width: 576', 'width: -1', 'width'],
  ['https://example.com', 'javascript:bad', 'url'],
] as const)('rejects a change from %s to %s', (from, to, message) => {
  expect(() =>
    buildResume([
      { file: 'sample.md', document: (metadata + first + '\n\n' + second).replace(from, to) },
    ]),
  ).toThrow(message)
})

test('orders Markdown studies and preserves links without any recordings', () => {
  const first = {
    file: 'first.md',
    document:
      '---\ntitle: First\norder: 1\nrelatedPositions: [global-mechanic]\n---\n\nFirst **body**.',
  }
  const second = {
    file: 'second.md',
    document:
      '---\ntitle: Second\norder: 2\nurl: https://example.com/project\n---\n\nSecond paragraph.',
  }
  const resume = buildResume([second, first])
  expect(resume.work.caseStudies.map((study) => study.title)).toEqual(['First', 'Second'])
  const html = renderToStaticMarkup(createElement(ResumePage, resume))
  expect(html).toContain('First <strong>body</strong>')
  expect(html).toContain('href="#global-mechanic"')
  expect(html).toContain('href="https://example.com/project"')
  expect(() => buildResume([first, first])).toThrow('Duplicate case study order')
  expect(() =>
    buildResume([{ ...first, document: first.document.replace('global-mechanic', 'missing') }]),
  ).toThrow('Unknown related position')
})
