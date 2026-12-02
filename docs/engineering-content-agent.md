> **Updated deployment:** the GitHub Actions content workflow now uses Gemini in the cloud; see [Cloud Content Agent](cloud-content-agent.md) for current settings. The instructions below describe the original queue-only local runner and are retained for local/legacy use; do not activate its former schedule variable.

# Engineering Content Agent

This is a **review-only** editorial workflow for `atq013/engineering-notes`, branch `main`. Nothing commits, opens a pull request, pushes, deploys, or changes Git identity. The job has read-only repository permissions and checkout does not persist credentials.

## Schedule and activation

- Monday–Saturday at 03:00 UTC (8:00 AM Pakistan time). No Sunday scheduled trigger.
- The runner checks the actual Asia/Karachi clock before preparing drafts and again after validation. Delayed scheduled runs before 08:00 or on Sunday are skipped. A run that crosses midnight cannot publish under the previous day. GitHub controls queue timing, so this is best-effort execution within the window, not a guaranteed exact launch time.
- One active workflow per repository branch (concurrency group `engineering-content-agent-main`, no automatic cancellation of running jobs).
- A date-keyed pseudorandom editorial budget is selected from 1–20 inclusive. The budget is an upper bound, not a commit quota. Reruns on the same date and unchanged queue select the same candidates. The number accepted can be zero.
- **Disabled by default**. The cron is defined in the workflow file; scheduled jobs are gated on repository variable `ENGINEERING_AGENT_ENABLED=true`. Do not set it until ready to activate. The workflow file is currently local and unpushed.

## Local operation

Install dependencies with `npm ci`, then run:

```powershell
npm run test:agent
npm run agent:dry-run
```

Dry-run deliberately works outside the schedule for testing. It prepares candidates in an isolated temporary project copy under the ignored `.engineering-agent/` directory, runs `npm run validate:content` and `npm test`, writes a JSON and Markdown report plus logs to `.engineering-agent/runs/<run-id>/`, and releases no draft bundle. The published content directory and queue remain untouched. To run in owner-review mode within the normal window:

```powershell
npm run agent:prepare
```

A successful eligible run writes reviewed-ready Markdown under `.engineering-agent/runs/<run-id>/review/src/content/blog/`. Every run reports the actual budget, candidate slugs/titles/attribution, skips/reasons, validation results, execution timestamps, and actual publication/commit/deployment status (always zero/none in this mode).

## Queue and content quality

Add original, researched `.md` files to `content-queue/`, outside the Astro collection. Follow the current frontmatter contract in README, including matching filename and slug, honest attribution, and the eight permitted categories. The queue is pre-generated, requires no paid API, and does **not** independently research new articles every morning. Three starter candidates include primary references. Replenish the queue manually or through an approved future provider.

The agent screens candidates for meaningful prose (at least 280 words excluding fenced examples), three level-two headings, a reference link, an explicit limitation/trade-off, unsafe markup, placeholders, valid attribution, safe slug, and the existing schema. Exact duplicate titles, slugs and bodies are rejected by the site validator. Similar title/description terms and substantial overlap in body word sequences are screened against current published content and other accepted drafts. This is a conservative lexical heuristic, not a guarantee of semantic uniqueness; the owner must review for similar topics, factual accuracy, current reference validity, code correctness and quality. The runner uses the local preparation date for draft metadata, preserving attribution; the maintainer should set the actual publication date when accepting a draft.

All accepted drafts must pass site-level validation and full static build checks as a batch. If full checks fail, release no draft bundle. Invalid individual candidates are skipped; an existing invalid site stops the run. Empty or exhausted queues produce reports without draft files. No queue item is automatically removed or marked published; unreviewed candidates can recur in later daily reports, while actual published matches are skipped. This avoids losing drafts if a previous report expires or a run fails; stable same-day ordering makes reruns reproducible.

## Configure GitHub (when authorized)

1. Review and commit the local implementation to `main`, including `package-lock.json`, `content-queue/`, scripts and `.github/workflows/engineering-content-agent.yml`.
2. In repository Settings → Actions → General, confirm GitHub Actions is allowed and workflow permissions allow read access. Do not grant write permissions or create a PAT for this workflow.
3. Keep `ENGINEERING_AGENT_ENABLED` unset or `false` until ready. In Actions, choose **Engineering Content Agent (owner review)** → Run workflow → select `main` → leave `dry_run=true`. This manual test does not release drafts or publish content.
4. After confirming the dry-run, open Settings → Secrets and variables → Actions → Variables. Create `ENGINEERING_AGENT_ENABLED=true` **only when you intend to enable the schedule**. Optionally set `ENGINEERING_CONTENT_PROVIDER=queue` (default).
5. Each enabled run provides a job summary with a daily report and an artifact named `engineering-agent-<run-id>-<attempt>`. Artifacts retain for 14 days. Download the artifact, review files in `review/src/content/blog/`, edit for accuracy and publication date, and copy only the accepted files into your real `src/content/blog/`. Run both `npm run validate:content` and `npm test` again against the latest checkout. Commit and push the reviewed work yourself through your normal repository process. Remove approved/rejected queue items when appropriate.
6. To pause scheduling, change `ENGINEERING_AGENT_ENABLED` to `false` or disable the workflow. Manual dry runs remain possible with the variable false (unless the entire workflow is disabled).

No automated deployment is configured; the existing GitHub Pages workflow remains manual. No credentials, secrets, paid API or automated Git author identity are required.

## Future generation providers

`ENGINEERING_CONTENT_PROVIDER` selects a registered provider in `scripts/agent/providers.mjs`. The contract is an async function accepting `{ queueDir, date, budget }` and returning `{ name, markdown }[]`. The built-in `queue` adapter simply reads pre-generated Markdown. Unknown providers fail explicitly. Add only vetted, trusted, repository-controlled adapters to the registry, with explicit permissions, timeout, cost/rate limits and source verification. A provider must not write to the site, commit, publish, or alter identity; output still passes the same validation gates. No provider API is configured now.

## Native Codex local runner

For authenticated, native Codex research and writing with owner-review artifacts and optional Windows Task Scheduler integration, see [Local Codex Content Agent](local-content-agent.md). The GitHub queue workflow remains unchanged and no scheduling is activated.
