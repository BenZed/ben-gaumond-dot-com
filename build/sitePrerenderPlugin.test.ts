import { assert, expect, test } from 'vitest'

import { loadPage, type Resume } from '../client'
import { buildResume } from './buildResume'
import { compileMarkdown, parseMarkdown } from './parseMarkdown'
import { renderPage } from './sitePrerenderPlugin'

const resume = buildResume()
const template =
  '<!doctype html><html><head><!--page-metadata--><!--page-data--></head><body><div id="root" data-template-root><!--app-html--></div></body></html>'

test('the prerendered page includes resume HTML and matching hydration data', async () => {
  const page = await renderPage(template, { kind: 'resume', data: resume }, loadPage)
  expect(page).toMatch(/<div id="root" data-template-root>[\s\S]*?<main\b/u)
  expect(page.match(/<div\b[^>]*\bid="root"/gu)).toHaveLength(1)
  expect(page).toContain(resume.basics.summary)
  const header = /<header\b[\s\S]*?<\/header>/u.exec(page)?.[0]
  assert.ok(header)
  expect(header).toMatch(
    /<a\b(?=[^>]*\bhref="\.\/resume\.pdf")(?=[^>]*\bdownload="ben-gaumond-resume\.pdf")(?=[^>]*\baria-label="[^"]+")[^>]*>/u,
  )
  const linkedinLink = header
    .match(/<a\b[^>]*>/gu)
    ?.find((link) => link.includes(`href="${resume.basics.linkedinUrl}"`))
  assert.ok(linkedinLink)
  expect(linkedinLink).toMatch(/\baria-label="[^"]+"/u)
  expect(page).toContain(`href="${resume.basics.linkedinUrl}">LinkedIn</a>`)
  expect(page).toContain(`href="${resume.basics.websiteUrl}">bengaumond.com</a>`)
  expect(header).not.toContain('href="#contact"')
  expect(page).not.toContain('<section id="contact"')
  expect(resume.toolkit.featuredToolIds).not.toContain('extendscript')
  expect(
    resume.toolkit.areas.find(({ label }) => label === 'Animation and production tooling')?.toolIds,
  ).toContain('extendscript')
  const extendScript = resume.tools.find(({ id }) => id === 'extendscript')
  assert.ok(extendScript)
  const extendScriptLink = `href="${extendScript.url}">${extendScript.label}</a>`
  expect(page.split(extendScriptLink)).toHaveLength(2)

  const head = /<head>[\s\S]*?<\/head>/u.exec(page)?.[0]
  assert.ok(head)
  const snapshot = /<script type="application\/json" id="page-data">(.*?)<\/script>/u.exec(
    head,
  )?.[1]
  assert.ok(snapshot)
  const payload: unknown = JSON.parse(snapshot)
  expect(payload).toEqual({ kind: 'resume', data: resume })
})

test('renders toolkit areas, case studies, biography paragraphs and role skills', async () => {
  const fixture = structuredClone(
    buildResume([
      {
        file: 'test.md',
        document: `---
title: Example project
order: 1
relatedPositions: [global-mechanic]
url: https://example.com/project
---

Example project summary.

:::screen

## Some details

Example project detail.

:::
`,
      },
    ]),
  )
  const area = fixture.toolkit.areas.find(({ toolIds }) => toolIds.includes('extendscript'))
  const study = fixture.work.caseStudies[0]
  const emptyRole = fixture.experience.positions.find(({ id }) => id === 'edynamic-learning')
  const skilledRole = fixture.experience.positions.find(({ id }) => id === 'global-mechanic')
  assert.ok(area && study && emptyRole && skilledRole)

  const compiler = {
    label: 'Example compiler',
    url: 'https://example.com/tools/compiler',
  }
  const framework = { label: 'Example framework', url: 'https://example.com/tools/framework' }
  const extendScript = {
    label: 'Example ExtendScript',
    url: 'https://example.com/tools/extendscript',
  }
  fixture.tools = [
    { id: 'typescript', ...compiler },
    { id: 'react', ...framework },
    { id: 'extendscript', ...extendScript },
  ]
  fixture.toolkit.featuredToolIds = ['react', 'typescript']
  fixture.toolkit.areas = [area]
  area.toolIds = ['extendscript', 'typescript']
  area.summary = 'Example toolkit summary'
  fixture.about.body = compileMarkdown(
    parseMarkdown('Example **first** paragraph\n\nExample second paragraph').tree,
  )
  emptyRole.description = []
  emptyRole.dates = { start: '2023-04' }
  emptyRole.skills = []
  delete emptyRole.url

  const skill = 'Example role skill'
  const fixtureWithRoleSkill: Resume = {
    ...fixture,
    experience: {
      ...fixture.experience,
      positions: fixture.experience.positions.map((position) =>
        position.id === skilledRole.id ? { ...position, skills: [skill] } : position,
      ),
    },
  }
  const page = await renderPage(template, { kind: 'resume', data: fixtureWithRoleSkill }, loadPage)
  const [, markup = ''] = page.split('<body>')
  for (const text of [
    area.summary,
    'Example project summary.',
    'Example project detail.',
    'Example <strong>first</strong> paragraph',
    'Example second paragraph',
    skill,
  ]) {
    expect(markup).toContain(text)
  }
  const toolLinks = [
    ...markup.matchAll(
      /<a\b[^>]*\bhref="(https:\/\/example\.com\/tools\/[^"]+)"[^>]*>([^<]+)<\/a>/gu,
    ),
  ].map(([, url, label]) => ({ label, url }))
  expect(toolLinks).toEqual([framework, compiler, extendScript, compiler])
  const featured = markup.split(fixture.toolkit.label)[1]?.split(fixture.toolkit.note)[0]
  assert.ok(featured)
  expect(featured).not.toMatch(/ExtendScript/u)
  const aboutMarkup = markup.split(`id="${fixture.about.section.id}"`)[1]?.split('</section>')[0]
  assert.ok(aboutMarkup)
  expect(aboutMarkup.replaceAll('<!-- -->', '')).toContain(
    `Example framework and Example compiler · ${fixture.basics.location}`,
  )
  expect(aboutMarkup).not.toContain('Example ExtendScript')
  expect(markup).toContain(`href="${study.url}"`)
  expect(markup).toContain(`href="#${skilledRole.id}"`)
  const emptyRoleMarkup = markup.split(`id="${emptyRole.id}"`)[1]?.split('</article>')[0]
  assert.ok(emptyRoleMarkup)
  expect(emptyRoleMarkup.replaceAll('<!-- -->', '')).toContain('Apr 2023 — Present')
  expect(emptyRoleMarkup).not.toMatch(/<details\b/u)
})

test('offers an inline player for an embeddable project without loading the iframe', async () => {
  const projectPosition = resume.experience.positions.find(
    ({ id }) => id === 'pbs-scribbles-ink-s1',
  )
  assert.ok(projectPosition?.project?.url)
  const { project } = projectPosition
  const companyUrl = 'https://example.com/company'
  const embedUrl = 'https://example.com/embed/in-and-out'
  const fixture: Resume = {
    ...resume,
    experience: {
      ...resume.experience,
      positions: resume.experience.positions.map((position) =>
        position.id === projectPosition.id
          ? { ...position, url: companyUrl, project: { ...project, embedUrl } }
          : position,
      ),
    },
  }

  const page = await renderPage(template, { kind: 'resume', data: fixture }, loadPage)
  const [, markup = ''] = page.split('<body>')
  expect(markup).toContain('Play inline')
  expect(markup).toContain(`href="${project.url}">${project.title}</a>`)
  expect(markup).toContain(`aria-label="${project.title} gameplay preview"`)
  const experienceMarkup = markup.split(`id="${projectPosition.id}"`)[1]?.split('</article>')[0]
  assert.ok(experienceMarkup)
  expect(experienceMarkup).toContain(`href="${project.url}"`)
  expect(experienceMarkup).toContain('Visit the project')
  expect(experienceMarkup).not.toMatch(/<details\b/u)
  expect(markup).not.toContain(companyUrl)
  expect(markup).not.toContain('<iframe')
  expect(markup).not.toContain(embedUrl)
})

test.each(['featured', 'grouped'] as const)(
  'rejects unknown %s tool IDs during prerendering',
  async (list) => {
    const fixture = structuredClone(resume)
    const area = fixture.toolkit.areas[0]
    assert.ok(area)
    if (list === 'featured')
      fixture.toolkit.featuredToolIds = [...fixture.toolkit.featuredToolIds, 'missing-tool']
    else area.toolIds = [...area.toolIds, 'missing-tool']

    await expect(renderPage(template, { kind: 'resume', data: fixture }, loadPage)).rejects.toThrow(
      /Unknown toolkit tool ID: "missing-tool"/u,
    )
  },
)

test('the reader restores highlighted markup from the page and has its own title', async () => {
  const chapter = {
    id: 'design',
    title: 'Design',
    name: '02-design.md',
    label: 'Design',
    html: '<p>Only one copy</p>',
  }
  const book = { kind: 'book', data: { name: 'A & B', chapters: [chapter] } } as const
  const html = await renderPage(template, book, loadPage)
  expect(html).toContain('<title>Development book — A &amp; B</title>')
  expect(html).toContain('id="design-body"')
  expect(html.match(/Only one copy/g)).toHaveLength(1)
  expect(html).not.toContain('resume.pdf')
  const development = await renderPage(template, book)
  expect(development).toContain('<div id="root" data-template-root></div>')
  expect(development).toContain('\\u003cp>Only one copy')
})
