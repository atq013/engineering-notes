# Engineering Notes

An independent, developer-focused technical journal. Astro, TypeScript, Tailwind CSS, Markdown/MDX and static HTML. No database, backend, authentication or paid service. An optional cloud content agent can prepare review artifacts and automatically publish validated articles when explicitly enabled.

## Start locally

Requires Node.js 22.12+ and npm. From the repository root:

```bash
npm install
npm run dev
```

Visit the URL printed by Astro (usually `http://localhost:4321`). Once a lockfile is committed, use `npm ci` for reproducible builds.

| Command | Purpose |
|---|---|
| `npm run dev` | Local development server |
| `npm run validate:content` | Validate all articles and detect duplicates |
| `npm run check` | Validate content and run Astro/TypeScript checks |
| `npm run build` | Validate and generate the static site in `dist/` |
| `npm run preview` | Preview the production build |
| `npm run test:content` | Exercise the validator with positive and negative fixtures |
| `npm test` | Run content tests, type checks, build, and verify static output |

## Publish an article

Create a Markdown file under `src/content/blog/` named exactly after its slug. The collection discovers files automatically, creates stable article routes, updates the homepage, archive, category counts, related articles, sitemap and RSS feed. MDX is supported for trusted contributors, but automated publishers should use plain Markdown.

```markdown
---
title: "A practical title for an engineering note"
description: "A clear, accurate summary describing what the article teaches and why it matters."
date: 2026-11-30
category: "Software Engineering"
tags: ["typescript", "testing"]
slug: a-practical-title-for-an-engineering-note
attribution: ai-assisted
featured: false
---

Introduce a real engineering problem and provide context.

## The approach

Describe a practical solution, its assumptions, and its trade-offs.
```

### Frontmatter contract

- `title`: required, trimmed, 10–120 characters.
- `description`: required, trimmed, 30–200 characters.
- `date`: required, valid `YYYY-MM-DD` date, interpreted in UTC.
- `category`: exactly one of the eight categories below.
- `tags`: 1–8 distinct lowercase kebab-case tags (2–40 characters each).
- `slug`: lowercase kebab-case, unique globally, must match the filename.
- `attribution`: exactly `human-written`, `ai-assisted`, or `ai-generated`. Choose the value honestly. All AI contributions are disclosed on the site.
- `featured`: optional boolean; defaults to `false`. The two newest featured notes are shown on the homepage.

Categories: Software Engineering, AI Engineering, System Design, Web Development, Databases, Cloud and DevOps, Architecture and Design Patterns, Engineering Best Practices.

### Publishing checklist for humans and future automation agents

1. Choose a useful topic, verify technical claims and avoid fabricating measurements or references.
2. Search existing article titles and tags; do not republish equivalent content. Exact duplicate titles, slugs and normalized bodies are rejected; semantic duplicates still require editorial review.
3. Create a new `.md` file with valid metadata. Write a substantive body with level-two/three headings and language-labeled fenced code blocks. Do not put secrets, personal information, HTML scripts or imported components in automated articles.
4. Be explicit about assumptions, limitations and example code. Attribute AI assistance honestly. Do not present untested examples as verified production results.
5. Run `npm run validate:content` and `npm test`. Resolve all errors before publishing.
6. Review the rendered article and its URL, then commit only the intended article and related assets. Publishing credentials and autonomous git pushes are intentionally not configured. The optional content agent prepares review artifacts only.

The exact duplicate validator checks global slugs, normalized titles, normalized article bodies, duplicate YAML keys and tags, required fields, dates and filenames. Astro also enforces the collection schema. The test command verifies generated HTML pages and the feed. Search is local and uses titles, descriptions, categories and tags; no service is called.

## Static deployment

The site does not require an Astro hosting adapter. `dist/` is the deployable artifact.

### Netlify

Import the repository into Netlify. `netlify.toml` specifies the build command, output directory and Node version. Set `SITE_URL` to the final public origin (e.g. `https://your-site.netlify.app`), and `BASE_PATH` to `/`. The config also uses Netlify's `URL` environment variable when provided. Deploy from the Netlify interface.

### GitHub Pages

1. In repository Settings → Pages, select GitHub Actions as the source.
2. After committing the project and its npm-generated lockfile, run the **Build and deploy GitHub Pages** workflow manually from the Actions tab.
3. The workflow sets `SITE_URL=https://<owner>.github.io` and `BASE_PATH=/<repository>` for project-site hosting. If using a custom domain or user-site repository, adjust these values as appropriate.

The Pages deployment workflow intentionally uses only `workflow_dispatch`. The separate content agent can prepare review drafts on a schedule, but never publishes or deploys.

For other static hosts, set `SITE_URL` (origin) and `BASE_PATH` (mount path), run `npm run build`, and upload `dist/`. Metadata, assets, article links and feed URLs respect the mount path.

## Project structure

```text
src/content/blog/     Markdown articles (automation entry point)
src/content.config.ts Astro collection and schema
src/components/       Reusable navigation, footer and article cards
src/layouts/          Page layout and SEO metadata
src/pages/            Static routes, article listing, feed and robots
src/lib/              Shared categories and article helpers
src/styles/           Tailwind and site theme styles
scripts/              Content validation and production output checks
public/               Static brand assets
.github/workflows/    Optional manually triggered Pages deployment
```

## Editorial transparency

The eight initial demonstration notes were generated with AI and clearly labeled `ai-generated`. They cover each category and illustrate the publishing contract. Independently validate technical advice before applying it to production. No analytics, tracking cookies or external paid APIs are configured.


## Engineering Content Agent

The optional owner-review agent selects researched Markdown from `content-queue/` and validates it in an isolated site copy. Its schedule is disabled until a repository variable is enabled. Run `npm run agent:dry-run` for a safe local trial or consult [the agent setup and publication guide](docs/engineering-content-agent.md).

### Native Codex local runner

Use `npm run agent:local -- --mode=new --count=1` from your normal authenticated Codex CLI environment to prepare one new researched draft for review. The separate local runner supports revisions and optional Windows Task Scheduler integration; it never commits, publishes, or enables scheduling. See [the local agent guide](docs/local-content-agent.md).

### Cloud Gemini content agent (recommended deployment)

The GitHub-hosted workflow now supports Gemini API generation from fetched primary technical references, fully independent of local Codex or Windows Task Scheduler. See [the cloud setup guide](docs/cloud-content-agent.md) for the repository secret, free-mode confirmation, manual test, scheduled editorial budget and independently validated automatic publication.
