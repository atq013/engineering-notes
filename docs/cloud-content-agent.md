> **Optional automatic publication:** the workflow now supports a separately gated publication job. The statements below about review-only behavior apply when `publish` is unchecked and `ENGINEERING_AUTO_PUBLISH` is unset or false. See the publication section at the end.

# Engineering Content Agent — Gemini Cloud

The active design is GitHub-hosted Actions + Gemini API. Your computer, local Codex CLI, and Windows Task Scheduler are not required for scheduled execution. The workflow remains disabled until expressly enabled. The website and shared validators are unchanged.

## One-time GitHub setup (owner action)

1. In [Google AI Studio projects](https://aistudio.google.com/projects), confirm the project associated with your API key is **Free Tier** and has no billing account linked. Inspect [usage and quota](https://aistudio.google.com/usage). Create or use its existing API key. Do not enable billing, buy credits, send the key in chat, or commit it to Git. Only send public-intended article content to the provider; free-tier content may be used to improve Google's products.
2. After reviewing and pushing these implementation changes to the repository yourself, open `atq013/engineering-notes` → Settings → Secrets and variables → Actions → Secrets → New repository secret. Name it `GEMINI_API_KEY`, paste the key in the secret value, and save.
3. Under Actions **Variables**, create `GEMINI_FREE_MODE_CONFIRMED=true` only after verifying the Gemini project really is Free Tier. This is an owner attestation, not a billing API check. If you later enable Google Cloud billing, remove or set this variable to false. `GEMINI_MODEL` is optional; the default is `gemini-3.5-flash-lite` (a free-tier eligible Gemini Flash-Lite model, no premium-model fallback).
4. Leave `ENGINEERING_CLOUD_ENABLED` unset or `false`. Do not activate the schedule yet. The former queue-only `ENGINEERING_AGENT_ENABLED` variable does not enable the new cloud workflow.

## Test in the cloud

Open GitHub Actions → **Engineering Content Agent (Gemini cloud owner review)** → Run workflow → `main`.

- First use `dry_run=true` (default). The GitHub Ubuntu runner validates synthetic new/revision candidates in isolation without a model call, secret or publication. The test artifact has `test-review/`, never an eligible `review/` bundle.
- Then use `dry_run=false`, `count=1` for one live Gemini test. Only this step receives the API key. The runner fetches approved public technical references, writes a new article grounded in them, validates and builds it, and releases an owner-review artifact if all checks pass. Read the job summary and download the artifact; inspect `report.json`, `report.md`, and `review/manifest.json` plus the Markdown files. No PR, commit, publication, or deployment occurs.
- Only after the live test is successful and you are satisfied with quality, set `ENGINEERING_CLOUD_ENABLED=true` to authorize recurring runs. Change it back to `false` to stop. You can also disable the workflow in Actions.

## Scheduled cloud execution

- GitHub standard Ubuntu-hosted runners, Monday–Saturday at `05:15 UTC` (10:15 AM PKT). The actual Karachi clock is checked before generation, before revisions and before draft release. A delayed run outside 10:00–10:59 is skipped; GitHub schedules are best effort. Sunday is excluded.
- One execution at a time (GitHub workflow concurrency and runner lock).
- Start at **one candidate maximum per scheduled run**, subject to the original randomized daily cap (1–20) and source quality. The manual live test permits up to two candidates. This is a deliberately conservative initial cap because Gemini free limits vary. Zero accepted drafts is legitimate.
- Gemini uses generateContent with structured JSON output only. No paid web-search connector or external search API: the runner chooses date-rotated, curated topic/reference packs from `scripts/agent/research-catalog.mjs`, downloads HTTPS text from the fixed authoritative source URLs, and passes bounded excerpts to the model. It does not fetch URLs proposed by the model. At least two reachable references are required per pack. The candidate may cite only supplied fetched primary sources (or retained original citations in a revision). If sources cannot be fetched, it stops without any model call. Source hashes, URLs and retrieval times are recorded as provenance; they establish retrieval, not independent fact-checking of every statement. The maintainer must verify accuracy, scope and examples before publication.
- Gemini returns JSON in the existing candidate shape. The same duplicate, attribution, substantive trade-off section, frontmatter, content and build checks apply. At most two targeted revalidation calls per run. Requests are capped; HTTP 429/402 or authentication errors stop without retry, paid fallback or model upgrade. Free-tier usage is limited, not guaranteed; verify your actual allowance and the Gemini project billing tier. API keys are not passed into child npm validation/build commands.
- Review bundles and reports are uploaded as GitHub Actions artifacts for 14 days. The cloud runner also keeps prior unresolved review manifests/Markdown in a GitHub cache to screen duplicates across fresh runners. Cache storage can be evicted; published/queued content is always screened, but archived or evicted drafts require owner review before accepting new content. Review artifacts are not public website content; on a public repo, Actions artifacts and cacheable inputs must not contain confidential material.
- The workflow's `contents: read` permission prevents Git pushes. It does not open pull requests, merge or deploy. The owner can download the review bundle, check source links and examples, and apply only approved Markdown files. The existing Pages deployment workflow is untouched.

## Local development tests (optional, not runtime infrastructure)

```powershell
npm run test:cloud-agent
npm run agent:cloud -- --test-fixture --mode=mixed --count=2
```

Both commands work without an API key or external model call. The adapter tests mock network responses, so they are not a live Gemini account test. The previous queue runner and local Codex runner remain available for backwards-compatible development only, not required in the cloud workflow. No Windows task has been registered.

Official references: [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing), [Generate content](https://ai.google.dev/api/generate-content), [Billing](https://ai.google.dev/gemini-api/docs/billing), [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage).

The previous Mistral adapter is retained for regression coverage, but is not used by the GitHub workflow. Mistral returned HTTP 402 because the account's Free plan did not include direct API generation. No paid fallback is configured. A Gemini quota failure or unavailable model stops the job without automatic transport retries. Gemini access and remaining free allowance must be established by a real test.

## Optional automatic publication

After reviewing the generated articles and pushing the implementation yourself, run the workflow manually with `dry_run=false`, `count=1`, and `publish=true` to test one actual publication. The publish job waits for a successful generation job, downloads its specific artifact, revalidates the report and file digests, rejects fixtures, checks AI attribution and duplicate content, and reruns `npm test`. It commits only new Markdown files under `src/content/blog/` using `github-actions[bot]` and pushes without force to main. The generation job stays read-only; only the publication job has repository contents write permission. Any branch restriction or non-fast-forward failure stops the push.

To enable recurring publication, separately set `ENGINEERING_CLOUD_ENABLED=true` (schedule) and `ENGINEERING_AUTO_PUBLISH=true` (publication). Both are disabled by default. The schedule remains Monday–Saturday at 10:15 PKT, subject to the original time guard and free-tier allowance. A generated artifact that fails validation never becomes a commit. Automatic commits use the bot identity, not the maintainer's personal identity, and should not be expected to count as personal GitHub contributions. The commit body and job summary explicitly identify Attique Ur Rehman (@atq013) as repository maintainer and state that publication is automated. Scheduled publication does not require a manual editorial action once enabled.

After publication, `git pull --ff-only origin main` updates your local checkout so localhost sees the article. A push using `GITHUB_TOKEN` does not normally trigger other GitHub Actions workflows; the separate GitHub Pages deployment remains manual. Netlify deployment behavior depends on its existing repository configuration.
