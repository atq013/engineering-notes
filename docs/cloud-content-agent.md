# Engineering Content Agent V2

The agent runs on GitHub-hosted Ubuntu using the existing Gemini Flash-Lite integration, with no local computer or additional service. The website is unchanged.

## Configuration and timetable

- Monday through Saturday, 03:00 UTC / 08:00 PKT (8:00 AM). The Karachi 08:00-23:59 eligible-day guard and non-overlapping execution protection remain.
- Existing `GEMINI_API_KEY` secret, `GEMINI_FREE_MODE_CONFIRMED=true`, `ENGINEERING_CLOUD_ENABLED=true` and `ENGINEERING_AUTO_PUBLISH=true` variables continue to control access, scheduled execution and publication. Set either execution/publication flag to false to pause the corresponding operation. `GEMINI_MODEL` remains optional.
- Optional `ENGINEERING_MAX_API_REQUESTS` defaults to 3 actual Gemini HTTP requests per run, including corrective requests. Valid values: 1–12. Keep it conservative and verify your actual free allowance and billing project in [AI Studio](https://aistudio.google.com/usage). This cap is not a guarantee of free access; the free-mode flag is an owner attestation, not a billing check.
- A date-keyed pseudorandom budget of 1–20 editorial changes remains stable on the same PKT date. Live retries deduct already-published V2 changes identified by the commit date trailer. The budget is an upper bound, not an output quota. With the default request ceiling, at most six candidates can be initially generated (fewer if revisions, evidence, quota or time constrain output). Manual live runs remain capped at one or two candidates.

## Editorial pipeline

New topics and existing articles with matching curated source packs are interleaved. Two distinct candidates can share a single structured Gemini request; each revision must be grounded in sources for its target and provide genuine reader value. Existing publication metadata and AI attribution are preserved. The same quality, duplicate and schema checks and at most two targeted repair calls remain. HTTP quota, billing, access or transport failure stops further requests; no paid fallback. Retrieved source evidence is not independent proof of every factual statement.

Only complete, independently validated article additions or improvements become commits. The publish job verifies artifact identity, hashes, original revision baseline and source evidence, then runs the complete site test for each change in sequence and commits exactly that Markdown file. The prepare job has a 90-minute timeout (the scheduled PKT window still controls draft release). The publication job has a 240-minute timeout to accommodate up to 20 changes with a 10-minute per-change test deadline, plus setup and reporting. For scheduled runs the publisher also checks the same eligible Karachi calendar day before validation and immediately before pushing; if it closes, no push occurs. One non-force push publishes the complete tested chain; a conflict stops safely. Automated authorship uses the GitHub Actions bot and commit text identifies Attique Ur Rehman (@atq013) as maintainer. No artificial paragraph-level commits. The prepare job stays read-only; publication alone receives write permission.

## Reports and testing

The prepare artifact records selected budget, remaining limit, attempted API requests, accepted/rejected changes, reasons, usage metadata, and checks. A separate final publication artifact includes commit SHAs and whether the push was confirmed. Both have fourteen-day retention. No eligible draft means publication is skipped. Existing GitHub Pages deployment is manual.

Run locally without calling Gemini:

```powershell
npm run test:agent
npm run test:local-agent
npm run test:cloud-agent
node --test scripts/agent/editorial-v2.test.mjs scripts/publish-reviewed-articles.test.mjs
npm run agent:cloud -- --test-fixture --mode=mixed --count=2
npm test
```

After reviewing and pushing V2, choose the Engineering Content Agent V2 workflow on GitHub. First run `dry_run=true`; then `dry_run=false`, `count=1`, `publish=false` for a live review; finally opt into `publish=true` for an actual publication. If scheduled flags are already enabled, the next schedule will run automatically after the updated workflow is pushed. The existing Gemini secret does not need replacement. No new paid service or Windows scheduler is required.


### Temporary scheduler diagnostic (December 1, 2026)
The production trigger is now 8:00 AM PKT. A temporary five-minute cron during 18:00-19:55 PKT records event type, cron, runner times, branch, SHA, non-secret enable flags, and gate decisions before the editorial job. The test date and hour are checked; one cache-backed live attempt may generate at most one validated new article with up to three Gemini requests. A confirmed test commit uses an `Engineering-Scheduler-Test` trailer, and later trigger runs remain diagnostic-only. If GitHub emits no event there is no runner log. Remove the temporary cron and associated test gates after verification. The standalone diagnostic now runs every five minutes without content or publication permissions. Disable it after confirming the scheduler.
