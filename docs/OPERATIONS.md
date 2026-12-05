# Operations

This document records the implemented operating model. Record actual build, browser, migration, refresh, provider and deployment results in `docs/VERIFICATION.md`; do not treat the steps below as completed checks.

## Managed runtime

Use the supplied Sites/Vinext/Workers workflow and managed D1 binding. Preserve the generated integration, private audience and existing database. The developer environment currently uses Node 24; the application is not deployed as a persistent Node server.

Configuration uses managed bindings/secrets. Relevant names include `DB`, `OMNIA_PRIVATE_BOOTSTRAP`, `OMNIA_PRIVATE_REFRESH`, optional research access/model configuration and optional mail access/sender configuration. Names are configuration documentation; no secret values belong in this file or Git.

## Commands that exist

| Command | Meaning |
| --- | --- |
| `npm run install:ci` | Starter-managed dependency installation. |
| `npm run dev` | Start the supplied development environment. |
| `npm run typecheck` | TypeScript check. |
| `npm test` | Node tests, including isolated SQLite/D1-contract server tests. |
| `npm run verify` | Type checking and tests; not lint/browser/live verification. |
| `npm run lint` | Separate ESLint gate. |
| `npm run db:generate` | Generate migration files; does not apply them. |
| `npm run build` | Target build through the starter command. Managed builds should use the provided bounded workflow. |
| `npm run start` | Local Wrangler preview of an existing build with local persistence. |
| `npm run verify:live` | Protected health/bootstrap readback; optional explicitly requested refresh. |

`scripts/build-verified.sh` is the bounded managed build wrapper. Use the supported Sites packaging and publishing tools after building. Do not equate a local preview with a private published URL.

## Migrations and initial data

Review generated SQL and apply additive migrations through the supported managed operation. Never edit an already applied migration or reset an existing database. The current migration set includes the canonical-event revision guard.

`ensurePublicSeed` inserts the source-backed initial bundle without overwriting existing records and records its seed version. The public bundle includes 24 entities, six sources and 16 occurrences, with the known LBC timing conflict withheld. Re-running seed setup is idempotent. It does not constitute an imported replacement for user data or a claim that all seeded sources have successful automatic fetches.

## Owner and service access

The Site is owner-private. The explicit owner setup action is available only while its bootstrap configuration is enabled and no owner is assigned; it binds the authenticated owner identity once. Ordinary platform access does not confer an app admin role.

`POST /api/refresh` accepts an authenticated app administrator, or the private service path when enabled behind this confirmed owner-private dispatch boundary. The service path depends on that boundary. **Disable private bootstrap and private service refresh before changing the audience or exposing another route to the Worker.** Do not deploy the app as an unprotected server trusting arbitrary incoming identity headers.

Changing visibility is a separate authorised operation. Do not invite users or make the app public merely to complete a browser test.

## Source refresh and scheduling

Administrators can refresh all approved sources or one selected source. A refresh attempts at most three approved sources and uses source leases. Scheduled service calls honour due intervals, with a two-hour grace window for daily-or-longer intervals so morning setup, clock changes and scheduler jitter do not cause alternate-day skipping. Administrative refresh can run on demand. Research-only/paused sources are not fetched.

Run records describe successful retrieval, occurrence evidence processed, review items and protected records. `last_success` refers to source retrieval; it must not be presented as organiser confirmation. Inspect `last_error`, review conflicts and event freshness separately. Keep records when a parser/source fails; do not cancel all occurrences or move dates forward.

Automatic refresh requires a real schedule targeting the correct private endpoint with supported authentication. Save its identifier/cadence in the operational verification record and observe an invocation. The application's schedule flag alone is not evidence. Until that is done, manual refresh is the working path and unattended operation remains unverified/unconfigured.

The initial recurring adapters generate up to 30 days from their recognised timetables. Stale recurring evidence is excluded by the current discovery rule after seven days. A changed timetable that no longer matches the reviewed parser is a review/adapter-maintenance task, not permission to retain an invented new schedule.

## Live check script

The live checker reads an authorised origin and optional private service credential from the environment or its `--stdin-access` mode. It keeps credential material out of the report. Do not put tokens in command arguments, URLs, repository files or terminal history.

By default it checks `/api/health` and `/api/bootstrap`, verifies the real data mode and basic references, and prints coverage/capability information. `--refresh` additionally makes a mutating refresh call and reads the result back. Perform a second refresh and compare IDs/counts to establish persisted idempotency. This script does not exercise authenticated personal UI flows, verify the platform's full threat boundary or prove an unattended schedule.

## Optional providers

Research generation is disabled without its actual access and model configuration; source search remains usable. Email is disabled without mail access and sender configuration; in-app notices and digest selection remain usable. Do not send real test mail without authorisation.

The current mail adapter creates optional weekly digest jobs, rechecks preferences before sending and distinguishes queueing, acceptance and failure. Provider acceptance is not delivery. Failed-job retry policy, recipient-verification assumptions and actual sender/deliverability checks need review before broad use. No delivery webhook or general mail administration system is claimed.

## Backup and recovery

The local Miniflare recovery check is available as:

```sh
node scripts/verify-recovery.mjs
```

It requires Python 3 and the existing preview database under `.wrangler/state/v3/d1`. It identifies exactly one database containing the application schema, opens it read-only, takes a consistent SQLite backup into memory, produces a logical SQL export, and restores that export into a second isolated in-memory database. It checks integrity, foreign keys, event references, counts and every row in all 22 application tables. It never resets or writes application data in the source database, and emits counts without private contents. Missing, empty or ambiguous local databases fail the check.

**Observed on 5 December 2026:** the local recovery check passed with 27 entities, 16 events and six sources; all 22 table counts and application row comparisons matched. Integrity was `ok`, with no foreign-key violations or unresolved event institutions/sources. Personal tables were empty in this snapshot, so this run does not establish recovery of populated personal data. No SQL export was retained.

Add `--keep-export` only when an actual local backup is wanted. It stores a private-permission SQL file in the ignored `.sites-runtime/recovery` directory. That export contains application data and must be handled as private. It is a local file, not an off-machine backup or a retention policy.

This check validates **local Miniflare SQLite recovery only**. Hosted D1 export, retention, point-in-time recovery and restoration into a separate managed database remain unconfigured/unverified. Establish the available managed backup mechanism and perform an isolated hosted restore drill before claiming hosted disaster-recovery readiness. Never run a reset or restoration against the active database to prove recovery.

Do not infer a local export succeeded merely because Wrangler returned a SQL file: the generated `dist/server/wrangler.json` can resolve local persistence relative to the build directory and export an empty database. The local verifier explicitly requires real application records and compares the restored data.
