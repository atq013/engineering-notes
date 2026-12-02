# Engineering Content Agent V2

The GitHub-hosted workflow publishes prewritten Markdown from `content-queue/`. A maintainer approves a draft for automated publication by committing it to that directory on `main`. Codex can prepare the drafts in a separate session. The publisher makes zero model API requests and uses GitHub's built-in workflow token.

## Test a real publication

1. Push the updated workflow and scripts to `main`. Verify **Settings > Pages > Build and deployment > Source** is set to **GitHub Actions**.
2. Open **Actions > Engineering Content Agent V2 (Queue) > Run workflow**. Select `main`, keep `dry_run=true`, and select `count=1` to validate a real queued draft without committing it.
3. When the preview has an accepted draft, dispatch again with `dry_run=false`, `publish=true`, and `count=1`. For a manual test after the daily budget is spent, turn on `test_bypass_budget`. This allows at most one article, including in a dry run, and does not apply to scheduled runs.
4. Check the summary for `API requests: 0` and `published: 1`. The publication commit adds the article under `src/content/blog/` and removes its source from the queue. The Pages job deploys the exact pushed commit. Check the Pages job and the article URL to confirm deployment.

Manual publication runs only on `main` in `atq013/engineering-notes`. Dry runs never invoke the publisher. The workflow needs repository permission for its built-in token to write contents in the publication job, and the `main` rules must allow the push. If GitHub rejects a push, the job fails and the publication report records the failure.

## Enable scheduled publication

Set the following repository variables under **Settings > Secrets and variables > Actions > Variables** after the publication test succeeds:

- `ENGINEERING_QUEUE_SCHEDULE_ENABLED=true` allows scheduled queue runs. It is disabled by default.
- `ENGINEERING_AUTO_PUBLISH=true` allows a scheduled run to publish. Leave it off for a scheduler-only test.

The cron is 03:00 UTC / 08:00 PKT, Monday through Saturday. The same-day Karachi time guard permits a delayed start after 08:00 PKT and rejects Sunday and midnight rollover. Look for **Event: schedule** in the trigger summary to verify that GitHub delivered the event. A green manual dispatch confirms the manual path only. The independent scheduler probe can test event delivery without accessing the queue.

### Temporary five-minute publication test

Set `ENGINEERING_QUEUE_TEST_DATE` to the current Pakistan date in `YYYY-MM-DD` format, with the two schedule variables above enabled and at least one approved draft in `content-queue/`. The temporary cron fires five minutes apart at minutes 02, 07, 12, and so on. GitHub can delay delivery. The test uses the manual one-article budget bypass and records a test-date trailer on the published commit. After one successful push, later test runs for that date skip publication. An empty or rejected queue produces no commit.

Confirm the trigger says `Event: schedule` and `One-article scheduler publication test`, then check the publication commit and Pages deployment. Remove `ENGINEERING_QUEUE_TEST_DATE` and the temporary cron entry after verification. The regular schedule stays at 08:00 PKT.

## Queue rules and safeguards

- Keep approved new articles as plain Markdown in `content-queue/`. The filename must match the frontmatter slug. The publisher preserves the reviewed Markdown and AI attribution.
- Preparation rejects duplicate slugs, titles or topics, enforces the queue editorial checks, then validates and builds an isolated site copy. Publication checks that each draft still matches the queued source and reruns the site test for each article.
- Each independent article moves in one commit. A successful non-force push sends the validated commit chain to `main`. Conflicting pushes and validation failures stop publication.
- The existing date-keyed budget is an upper limit of 1-20 articles per PKT date. Same-day retries deduct confirmed editorial commits. An empty queue or exhausted budget produces no commit. Refill the queue with approved drafts to continue publishing.
- Ordinary pushes to `main` also run the Pages workflow. The publishing workflow explicitly calls Pages after its own token-authenticated push.

Inspect the prepare and publication artifacts for candidate counts, rejection reasons, test logs, and pushed commit SHAs. You can preview the queue locally with `npm run agent:queue-cloud -- --count=1`. This command prepares a report and validated artifact without publishing.
