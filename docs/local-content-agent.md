# Local Codex Content Agent (owner review)

The local runner uses the installed, authenticated Codex CLI in non-interactive read-only mode. It is separate from the GitHub queue-based workflow. No external AI provider, API key, PAT, payment integration, Git identity change, automatic commit, push, or deployment is configured. Codex uses the existing ChatGPT sign-in and its applicable usage limits; the runner does not purchase additional usage or fall back to API-key authentication.

## Prerequisites and manual test

- Node.js 22.12+ and installed project dependencies (`npm ci` if needed).
- Official Codex CLI on the same Windows account that will run the task. `codex --version` and `codex login status` should succeed; the latter must report ChatGPT login. If signed out, complete `codex login` normally. Do not export credentials or copy authentication files.
- The normal Codex CLI requires access to its own user-profile state and the network for native research. A restricted host can report access denied before model execution; the runner intentionally does not bypass its sandbox or credential protections.

From the repository root, run a single live candidate:

```powershell
npm run agent:local -- --mode=new --count=1
```

Use `--mode=revise` for substantive improvements to existing published plain Markdown, or `--mode=mixed` for either. `--count=1` through `--count=20` is an upper bound; the agent can return zero or fewer than requested. Manual runs work outside the scheduled window. Default: mixed mode with at most two candidates. No new content is automatically added to `content-queue/` or the actual blog.

### Local verification without a model call

```powershell
npm run test:local-agent
npm run agent:local -- --test-fixture --mode=mixed --count=2
```

The second command uses an explicitly synthetic new draft and revision to exercise the complete local validation/build and artifact pipeline, not live generation. Its results are written under `test-review/` rather than `review/`; never publish those files. Fixture mode cannot be combined with scheduled mode and cannot be mistaken for a successful live Codex run.

## How it works

1. A repository-local atomic directory lock (`.engineering-agent/local-execution.lock`) prevents simultaneous local executions, including manual and Task Scheduler launches. The lock records the process ID and run ID. A second invocation reports `skipped-overlap` and exits without using Codex. If the runner crashes, the lock is fail-closed: verify that the recorded process and any associated Codex execution are truly stopped before manually removing the lock. Never remove a live lock.
2. The runner reads the published Markdown/MDX, queue files, and unresolved prior **local** owner-review drafts. It supplies article snapshots to Codex as editorial data, not commands. The model has read-only sandbox permissions and the prompt prohibits repository writes, commands, secret access, additional providers and publication. It requests structured JSON using the CLI's output schema and native live web search. A failed auth check, generation error, malformed response, excessive candidate count or absence of completed web-search events (for nonempty live output) prevents draft release. API-key environment variables are removed from the Codex child environment.
3. New notes must have a unique slug, current preparation date, unfeatured status, accurate `ai-generated` attribution, two linked public HTTPS references, substantive prose and a practical example. Every local Codex draft must also have a dedicated `## Trade-offs and limitations` section with meaningful context-specific discussion; the local validator requires at least 65 prose words and the explicit singular terms `trade-off` and `limitation`. The prompt targets 80 or more words in two paragraphs, including a concrete drawback, assumptions, a failure/unsuitable scenario and mitigation. Existing shared quality and schema validators remain unchanged. Existing published `.md` revisions must preserve slug, date, category and featured flag. A revision must add substantive new vocabulary and word sequences, retain truthful AI attribution, and not duplicate another published, queued or outstanding draft. Cosmetic changes, metadata-only edits and pending same-slug revisions are rejected. A human-written piece revised by AI must be marked `ai-assisted` or `ai-generated` as appropriate; existing AI-generated work cannot be relabeled as human-written or downgraded to assisted.
4. Existing `qualityIssues`, `topicDuplicate`, `validateContent`, and the project's actual `npm run validate:content` and `npm test` are used. Candidates are applied only to an isolated temporary site copy; invalid candidates are reverted there. Correctable individual content failures trigger at most two targeted Codex revision calls in total per run. The rejected drafts, exact failure reasons and full editorial contract are supplied again, only the same slugs/kinds may be returned, and all repairs must pass the same gates. Duplicates, unsafe markup, unrelated topics and invalid targets are not retried; a failed CLI call, usage limit, malformed output or closed schedule window stops further revision calls. No second provider or paid/API-key fallback is used. `report.json` records `generationAttempts`, `validationAttempts`, `revisionAttempts`, and any revision stop reason, with separate logs for each call. The accepted batch must pass both commands. A content fingerprint is checked again against the real published and queued source before the review bundle is released. No generated code is executed directly by the runner; code snippets remain examples until separately tested by the owner.
5. The runner atomically releases validated drafts to `.engineering-agent/local-runs/<run-id>/review/src/content/blog/` with a `manifest.json` that identifies each new article or revision, target path, previous and proposed SHA-256, attribution, rationale and references. Example logs: `codex-auth.log`, `codex-events.jsonl`, `codex-stderr.log`, `validate-content.log`, `site-test.log`, `report.json`, `report.md`. Logs and artifacts are ignored by Git. Credentials are not written into prompts; common token patterns in process logs are redacted. Generated Markdown, source notes and logs should still be reviewed before sharing.

Automated duplicate and meaningful-change checks are conservative lexical heuristics, not proof of semantic uniqueness. Native search event evidence confirms a search took place, not that every source or generated statement is correct. Review technical facts, links, examples, attribution and any claims of testing before accepting. Unresolved prior drafts prevent repeat proposals; if a draft is rejected, archive its entire `review/` directory outside `local-runs/` (or remove the rejected bundle when appropriate), then rerun. If the owner publishes a new draft or changes a revision's original baseline, the old bundle no longer blocks the new baseline. Never edit the pending manifest or its Markdown in place; archive the bundle and work on a separate review copy.

## Accept a bundle manually

- Read the report and manifest; only a `ready-for-owner-review` live run is eligible. `fixture-passed` is test evidence only.
- For new notes, copy intended files to `content-queue/` for the existing review workflow, or to `src/content/blog/` after explicit editorial approval. Set the real publication date when publishing.
- For revisions, compare proposed Markdown to its current published counterpart; verify its `baseSha256` still matches (for example using `Get-FileHash` for a UTF-8 file). Review the diff, preserve the publication date and attribution, then replace the original only if approved. Never overwrite newer changes from a stale draft.
- Run `npm run validate:content` and `npm test` again on the final reviewed checkout. Commit and push personally if desired. No step in the local runner performs those actions.

## Windows Task Scheduler integration (not registered or activated)

The PowerShell entry point uses the repository-relative path, resolves the current user's npm/Node installation, invokes the local runner, and propagates its exit code.

- Program: `powershell.exe`
- Arguments: `-NoProfile -File "D:\Projects\Blogs\engineering-notes\scripts\run-engineering-content-agent.ps1" -Scheduled -Mode mixed -Count 2`
- Start in: `D:\Projects\Blogs\engineering-notes`
- Trigger: weekly, Monday through Saturday, 8:00 AM when Windows is configured for Pakistan time (`Asia/Karachi` / Pakistan Standard Time). On another system timezone, configure the equivalent time. The runner checks actual Karachi time before generation and before release, independent of the Windows timezone.
- Run as the same signed-in Windows account that owns the working Codex ChatGPT login. Prefer **Run only when user is logged on** for the initial test. Do not run as SYSTEM or use a different credential store; do not grant elevated privileges.
- Settings: If the task is already running, **Do not start a new instance**. Leave missed-start catch-up disabled, or accept that the runner will skip outside its 08:00-23:59 PKT window on eligible days. A scheduled run's limit is the smaller of `-Count` and the date-keyed 1–20 editorial budget. The cap is never a quota.
- Keep the task unregistered or disabled until a live manual run successfully produces a reviewed-ready draft. Do not enable both the GitHub workflow and local scheduling with the expectation of synchronized output; they are separate review paths.

No scheduled task has been created by these scripts. The manual PowerShell wrapper without `-Scheduled` can be used from a normal terminal when ready:

```powershell
.\scripts\run-engineering-content-agent.ps1 -Mode new -Count 1
```

## Troubleshooting

- `skipped-overlap`: inspect the run and lock owner; do not clear a running lock.
- `skipped-outside-window` or `skipped-window-closed`: ordinary scheduling guard; no publication or draft release. Manual mode can be used for an authorized test.
- `failed`: check `report.json` and the relevant logs. A Codex state database or app-server access-denied error in a restricted host is not a content validation error. Run from a normal PowerShell session under the same authenticated account; do not bypass sandboxing or switch to API keys. Confirm live success before scheduling.
- `no-valid-candidates`: inspect rejected reasons; do not lower quality or duplicate checks just to force output.
- Windows may temporarily hold files in an isolated build copy. The report is written, the lock is released, and a cleanup warning is recorded. Any leftover ignored `.engineering-agent/local-work-*` folder is disposable after its run has stopped; do not touch the actual website sources or review artifacts.

Official CLI references: [Non-interactive mode](https://developers.openai.com/codex/noninteractive), [CLI command reference](https://developers.openai.com/codex/cli/reference), [Authentication](https://developers.openai.com/codex/auth).
