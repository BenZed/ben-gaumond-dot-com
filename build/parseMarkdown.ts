import { defaultSchema, sanitize } from 'hast-util-sanitize'
import type { RootContent } from 'mdast'
import { toHast } from 'mdast-util-to-hast'
import remarkDirective from 'remark-directive'
import remarkFrontmatter from 'remark-frontmatter'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'
import { parse } from 'yaml'

const markdown = unified().use(remarkParse).use(remarkFrontmatter).use(remarkDirective)

export type Directive = Extract<
  RootContent,
  { type: 'containerDirective' | 'leafDirective' | 'textDirective' }
>

export function parseMarkdown(document: string) {
  const tree = markdown.parse(document)
  const first = tree.children[0]
  let frontmatter: unknown
  if (first?.type === 'yaml') {
    frontmatter = parse(first.value, (_key, value: unknown) =>
      typeof value === 'string' ? value.trim() : value,
    )
    tree.children.shift()
  }
  return { frontmatter, tree }
}

export function compileMarkdown(
  tree: ReturnType<typeof parseMarkdown>['tree'],
  directive: (node: Directive) => string | undefined = (node) => {
    throw new Error('Unsupported directive: ' + node.name)
  },
) {
  visit(tree, (node) => {
    if (
      node.type !== 'leafDirective' &&
      node.type !== 'containerDirective' &&
      node.type !== 'textDirective'
    )
      return
    node.data = {
      hName: node.type === 'textDirective' ? 'span' : 'div',
      hProperties: { dataDirective: node.name, dataArgument: directive(node) },
      ...(node.type === 'leafDirective' ? { hChildren: [] } : {}),
    }
  })
  const body = sanitize(toHast(tree), {
    ...defaultSchema,
    attributes: {
      ...defaultSchema.attributes,
      '*': [...(defaultSchema.attributes?.['*'] ?? []), 'dataDirective', 'dataArgument'],
    },
  })
  // Source locations aren't needed in the browser.
  visit(body, (node) => {
    delete node.position
  })
  if (body.type !== 'root') throw new Error('Expected a Markdown document root')
  return body.children
}
