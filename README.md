# Ben Gaumond

A resume website for bengaumond.com, built with React, Mantine, strict TypeScript, and Vite.

## Development

Use Node.js 22.12 or newer and npm. Set `ARCHITECT_PATH` in the environment or
in an ignored `.env.local` before installing. See [.env.example](.env.example)
for the sibling checkout layout. Absolute paths also work.

To match CI, use the revision pinned in the [setup action](.github/actions/setup-site/action.yml)
for `ARCHITECT_PATH`. Set `ARCHITECT_CONTENT_PATH` to the root of a separate
checkout containing the portable `dev/docs` and `dev/agents`. If one checkout
provides both, omit `ARCHITECT_CONTENT_PATH`. Shell values take precedence
over `.env.local`.

Install the workspace dependencies in the `ARCHITECT_PATH` checkout first. The site links
`@architect/is`, `@architect/callable` and `@architect/types` under its own
`node_modules` during npm setup. Restart Vite after changing either path.
Run `npm run prepare` to refresh links for an editor.

```sh
npm ci
npm run dev
```

Use http://127.0.0.1:5173 during development. Vite serves the app with hot reload and loads the résumé from the [Markdown files in content](content/README.md). Use extensionless imports for local TypeScript modules. Imports from `vite.config.ts` use explicit extensions so Node can resolve them directly.

## Local development book

Run `npm run dev` and open [the book](http://127.0.0.1:5173/dev/).
The reader supports chapter links such as `/dev/#readability-named-conditions`.
Edits to chapters in `dev/docs` and templates in `dev/agents` reload the reader.

[Download agents.zip](http://127.0.0.1:5173/dev/agents.zip) to inspect the local build.
**Copy initialization prompt** uses the public URL `https://bengaumond.com/dev/agents.zip`.
The prompt asks the agent to extract into a temporary directory and review existing
instructions before merging. Preserve local workbench files and resolve conflicts first.

The site generates the archive in memory and writes it only to the build output.
The three templates supply `AGENTS.md`, `workbench/README.md` and `workbench/dev/ETHOS.md`.
The archive also includes the original Markdown in `workbench/dev/`, an ignore file
and empty `workbench/branches/` and `workbench/scripts/` directories.
The reader serves HTML and the archive. Markdown stays inside the ZIP.

Both preview and build use [the same publication rules](build/buildDevelopmentBook.ts).
The reader takes the introduction, table of contents and chapters 1–8 directly
from `dev/docs`. It resolves Markdown links to anchors in the HTML page.
The ZIP keeps the original links, code samples and formatting.

When adding a chapter, update `BOOK_FILES` to include it in the reader, the
archive and the development watcher. Unlisted files stay out of the site.
Missing files, symlinks, workspace references and unresolved book links fail
the build. Fix the source in the book checkout before publishing.
`npm run build` writes the static files to `build/output/dev/`.

## Checks and production

```sh
npm run check
npm run build
npm run preview
```

`check` verifies types, lint, and formatting, then runs `npm test`. The Vitest suite covers prerendering, book publication and PDF export. `npm run fmt` formats source files and sorts imports while preserving side-effect import order.

Both pages share `index.html` and `index.tsx`. Vite processes the same template at each output path so asset URLs work under a repository subpath. The build prerenders the résumé at `build/output/index.html` and the book at `build/output/dev/index.html`. Both pages are readable without JavaScript. React uses the embedded page data for hydration and reuses the book's rendered chapter bodies.

## Resume PDF

Install headless Chromium once after `npm ci`, or again when Playwright is upgraded.

```sh
npx playwright install chromium --only-shell
npm run build:pdf
npm run preview
```

The export rebuilds the site from the Markdown content and uses its print layout to write a US Letter PDF to `build/output/resume.pdf`. Open the preview and select **Download resume** to save it as `ben-gaumond-resume.pdf`. A regular `npm run build` recreates `build/output`. Use `npm run build:pdf` to include the PDF.

Use `--output` (or `-o`) to choose a different file. Relative paths are resolved from the project directory. The export creates parent directories as needed.

```sh
npm run build:pdf -- --output 'workbench/resume for review.pdf'
```

Build scripts can import `buildPDF({ output })` from `scripts/buildPDF.ts` once the site is built. It returns the absolute path to the generated PDF.

## GitHub Pages

Set **Settings → Pages** to **GitHub Actions**. Configure the repository secret
`ARCHITECT_TOKEN` with read-only Contents access to Architect.

The [setup action](.github/actions/setup-site/action.yml) keeps two separate checkouts.
`ARCHITECT_PATH` supplies pinned validator packages. When updating the pin, review
the workspace dependencies and sparse checkout paths. `ARCHITECT_CONTENT_PATH`
supplies only `dev/docs` and `dev/agents` from Architect's `main`. Locally both
use `ARCHITECT_PATH` by default. Fork pull requests and Dependabot check formatting only.

At 12:00 UTC daily, the Pages workflow generates the deterministic archive
and compares its SHA-256 with the live `dev/agents.zip`. Matching content skips the
site build and deployment. A missing archive triggers a build. Other download errors
fail the check. To force a rebuild, run **Deploy to GitHub Pages** on `main` from
the Actions tab. Pushes to the website's `main` also force a rebuild.

The workflow checks the finished archive against the expected digest before uploading
only `website/build/output`. The deployment summary records both website and content
commits. Scheduled runs begin once this workflow is on the default branch.

## Content

Edit [the Markdown case studies](content/projects/) for Selected work. Edit [work history](content/experience.md) to order positions. See `content/README.md` for provenance and unresolved content questions.

- `basics.summary` and `about.approach` are concise website copy derived from the imported biography.
- `experience.positions[].highlights` contains concise website bullets derived from the role descriptions.
- `experience.positions[].description` preserves source paragraphs for expandable role details.
- `tools` lists entries with a stable `id`, `label`, and `url`. `toolkit.featuredToolIds` orders the compact list and the About footnote. Each `toolkit.areas[].toolIds` orders the links in its group.
- Each Markdown file supplies its own title, display order and optional employment or project links. Place `::preview` cards among ordinary Markdown blocks and mark screen-only content with `:::screen`. See [the authoring notes](content/README.md#case-studies).
- Each `section` field defines its anchor ID and heading. Navigable sections also define their navigation label.

Project cards without a preview use decorative typography and CSS. External project links came from the profile and may depend on third-party availability.

## Source filenames

Match a source file’s name and casing to its primary export. For example, `useActiveSection.ts` exports `useActiveSection`. Name colocated tests after the module they cover, as in `sitePrerenderPlugin.test.ts`.

Keep conventional names for entry points, config files, declaration files, and modules without a clear primary export.

## Type safety

Typechecking generates exact CSS Module class names in the ignored `build/cache/css-types/` directory. TypeScript's `rootDirs` resolves those declarations through the existing CSS imports. Run `npm run css:types` to refresh the declarations for your editor.

Use `undefined` for absent values in application code and omit absent fields in JSON. Keep `null` where an external API requires or returns it, such as React DOM refs.

Browser and build code use `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, `noImplicitOverride`, `noImplicitReturns`, unused-code checks, and unreachable-code checks. Oxlint rejects explicit `any`, non-null and redundant type assertions, unsafe type flows, non-exhaustive switches, and unhandled or misused promises. It also flags duplicate imports and unused lint suppressions. The résumé types combine validated Markdown front matter and bodies with the compiled case studies and their project data.

`workbench/` is local-only and ignored, including imported reference material. Do not publish or commit it.

`skipLibCheck` is enabled because Mantine’s dependency declarations conflict with `exactOptionalPropertyTypes`. Application code retains all strict checks; third-party `.d.ts` internals are excluded from declaration checking.

## UI organization

Put module constants at the top, then public props and the component. Put private types, hooks, and helpers below under `// Internal`.

Keep standalone client helpers and shared types in `client/util/`. Colocate tests with the modules they cover.

Define props in a named `<ComponentName>Props` type. Export the type for public components and keep it local for private components. Components without props need no props type.

`client/loadPage.tsx` dynamically imports the résumé or reader from the page data. The build links each page’s styles in its HTML and preloads its JavaScript before hydration. Page components live in `client/pages/`. Both use `SiteLayout` for shared providers, navigation and the footer. Put page sections that compose `Section` in `client/sections/` and custom hooks in `client/hooks/`. Put UI pieces with a distinct responsibility in `client/components/`, such as the shared `Section` primitive and `ProjectCard`. `client/util/theme.ts` owns Mantine defaults and shared color tokens. Keep local styles in the component’s `.module.css` file and use Mantine’s `classNames` slots when styling component parts. `client/styles.css` contains document-wide styles.

Prefer Mantine components and hooks, including polymorphic semantic elements. Native details/summary semantics are intentionally preserved through `Box` for disclosure behavior without JavaScript. Keep career content in the Markdown files under `content/` rather than in component files.

Each page section composes `Section` and one `Section.Header`. `Section` owns the semantic region, stable ID, heading ID, and heading level; the header consumes that context for its title, eyebrow, and optional aside. Keep layout-specific content in the composing section. The hero uses heading level 1, and subsequent sections default to level 2. The top navigation stays visible during scrolling and displays the active section on the left. URL synchronization during manual scrolling and scene animations remain future work.
