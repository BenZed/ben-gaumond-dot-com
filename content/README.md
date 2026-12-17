# Resume content

These Markdown files are the source for the website and future LinkedIn drafts.
Use YAML front matter for structured data. Vite reloads the résumé when you edit the files.

- [Profile](index.md) supplies the name for both pages. Its body is the introduction and social preview description.
- [Toolkit](toolkit.md) defines tools, featured IDs and areas. Its body is the note beside the tools.
- [Experience](experience.md) lists position IDs in display order. Each ID names a [position file](experience/) without its extension. Write one Markdown paragraph per highlight. Project cards reuse the first highlight.
- [Selected work](work.md) introduces the case studies below.
- [About](about.md) accepts Markdown blocks. Headings start below the section title.

Use one plain text paragraph for the profile, toolkit note and the two section captions in Experience and Selected work.

## Case studies

Each `.md` file directly in [projects](projects/) becomes a case study in Selected work.
Set a `title` and a unique positive integer `order` in YAML frontmatter. The site displays
lower numbers first. Adding, editing or removing a file reloads the résumé in development.

- [Global Mechanic](projects/global-mechanic.md) uses `relatedPositions` to link back to work history by employment ID.
- [after-effects](projects/after-effects.md) adds an HTTPS `url` for its repository.
- [Scribbles and Ink](projects/scribbles-and-ink.md) supplies optional fallback `artwork` and `recordings` keyed by employment ID. Each recording has an HTTPS project URL, an MP4 and poster relative to the site root, and positive pixel dimensions. Files live in `public/`.

Write the body as Markdown in reading order.
Headings, lists, links, emphasis and code can appear before, between or after previews.
A level-two heading becomes a level-four heading under the case study title.

Place one block directive per recording where its card should appear. Adjacent
cards share a row on wide screens. A preview can also go inside a quote or list.

```md
::preview[In and Out]{position="pbs-scribbles-ink-s1"}
```

The label supplies the game title. The position ID connects the recording to the
employment dates and highlights in the matching position file. The build also uses the project URL
in Work history and the print layout.

Ordinary prose appears on screen and in print. Wrap screen-only passages in
a container, or use `:screen[inline text]` inside a paragraph.

```md
:::screen

## Behind the scenes

A paragraph with **emphasis**.

:::
```

Previews become a list of project links in print. Raw HTML is disabled.

## Data conventions

- Each position uses its filename as a stable ID. Keep it when editing titles or descriptions.
- Dates use `YYYY-MM`. Omit `dates.end` for a current position. Do not store calculated durations.
- `description` contains ordered paragraphs. `skills` currently contains only the visible preview skills, not exhaustive role requirements or proficiency ratings.
- Preserve concurrent positions. Do not combine PBS and Global Mechanic without confirming their relationship.
- Missing fields mean uncollected information, not a verified absence.
- Public project links are included where observed. A repository label alone is not a verified destination URL.

## Reconciliation and editing

The ignored `workbench/linkedin-import.json` preserves the initial extracted content and limitations. The older `workbench/resume-source.json` is a preliminary paraphrased import, not the source of truth.

When the LinkedIn archive arrives, compare it with the import snapshot and propose missing fields or corrections to the Markdown files. Do not overwrite edits already made here. Future LinkedIn updates should be prepared from these files and reviewed before application.

Content still needing attention:

- Expand the eDynamic Learning description beyond “Simulations development.”
- Verify the About section's “10 years” claim before publishing it as a current total.
- Clarify PBS engagement relationships and the S1 title/body discrepancy (Lead Developer versus Developer).
- Reconcile remaining skills and any education or other sections against the export.
