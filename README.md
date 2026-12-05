# Omnia v2

Omnia connects source-backed spiritual gatherings with the traditions, practices, teachers and institutions behind them. It also provides a private workspace for saving opportunities, planning learning and writing reflections.

This repository is the first implementation of the Codex v2 specification. No separate deployed v1 or previous user metrics are assumed. It uses the supplied **ChatGPT Sites / Vinext / Cloudflare Workers** integration, one **D1** database and trusted **ChatGPT identity**. The original Site uses owner-only access.

This README describes the implementation. The acceptance ledger in `tasks/features.json` and the execution results in `docs/VERIFICATION.md` distinguish implemented behaviour from browser, provider and hosted checks. A feature page is not evidence that its complete live journey has passed.

## Source release

This source snapshot uses the ChatGPT Sites runtime. GitHub provides the source repository. The existing hosted Site is private. See [Codex launch and setup](CODEX_START.md) for local checks and separate Site setup.

## Public demo

[Open the Omnia demo](https://sobanan-breakthrough.github.io/Omnia-living-traditions-2.0-chatgpt/).
The demo uses the dated public catalogue snapshot. You can browse, search and filter gatherings, switch to calendar and map views, open the atlas and save bookmarks in this browser. It does not perform automatic refreshes or offer accounts.

Run `npm ci` and `npm run build:demo` to build the static files in `dist/omnia-demo`.
GitHub Pages publishes a copy of that output from the `gh-pages` branch. Review the snapshot before publishing a new build.

## Product areas

| Area | Current behaviour |
| --- | --- |
| Discover | Keyword discovery, source-aware listings, date presets, tradition/practice/format/cost/suitability filters, list/week/month views and official participation links. |
| Living atlas | Searchable tradition, lineage, practice and resource profiles with original-source links and connected-profile navigation. |
| People and places | Institution and teacher profiles, visiting guidance, related records and published gatherings. |
| My journey | Account saves and follows, an explicit local-bookmark merge, editable learning plans and steps, an editorial starter plan, private journal and data export. |
| Research | Published-source keyword search; a separately configured generated-answer adapter with citation-identifier validation. |
| Organisers | Evidence-based claims, institution-scoped profile edits, event submissions and review, and protected organiser cancellation/postponement. |
| Notifications and calendar | In-app saved-event change notices, a personalised seven-day digest and `.ics` snapshot downloads. Optional email delivery has separate configuration. |
| Administration | Source health and refresh, source status controls, claims/submission/evidence review, reports, canonical profile merges, evidence withdrawal and an audit trail. |

The on-demand Leaflet map uses OpenStreetMap raster tiles, groups gatherings at known venues and synchronises marker selection with the filtered physical-event list. It works without WebGL. It does not calculate travel times or distance-based recommendations. The atlas currently uses linked IDs and readable relationships rather than a complete typed historical knowledge graph.

## Initial real content

The checked-in source-backed bundle contains 24 profiles, six registered sources and 16 observed occurrences. Fifteen occurrences are initially published; one LBC timing conflict is held for review. These are research observations dated 5 December 2026, not dates shifted forward to populate a demo.

Three sources are approved for automated access: London Buddhist Centre, Westminster Quakers and the current Ramana Foundation programme. Other sources remain research-only. The number of currently discoverable events depends on time, freshness and subsequent imports. See `docs/SOURCE_RESEARCH.md` for the underlying observations.

## Run and verify

Use the repository's managed Sites environment and existing package lock. Node 24 is used for the current tests, including the built-in SQLite test adapter; the deployed application runs in Workers.

```sh
npm run install:ci
npm run dev
```

The development command requires the supplied Sites bindings and configuration. Do not replace missing D1 or identity bindings with invented users or in-memory production state.

```sh
npm run typecheck
npm test
npm run verify
npm run lint
```

`verify` runs TypeScript and the Node test suite. Linting, browser journeys, the actual target build and live checks are separate. Tests use controlled identities and a real in-memory SQLite implementation of the D1 method contract; they do not prove the hosted D1 binding or dispatch boundary works.

The manifest provides `npm run build` and `npm run start`. In the managed environment, follow the supplied Sites build/package workflow; `scripts/build-verified.sh` is the bounded build wrapper. `start` runs a local Wrangler preview of an existing target build. Neither command publishes a Site.

`npm run db:generate` generates schema migrations. It does not apply them to a managed database. Use the supported managed migration operation, inspect generated SQL and never reset an existing database to complete setup.

## Live checks and refresh

`npm run verify:live` runs `scripts/check-live.mjs`. Its default path checks the real health/bootstrap endpoints. It needs an authorised origin and, for private service access, the appropriate short-lived access material supplied through the documented secure environment or `--stdin-access` mode. Do not place credentials in a URL, command argument or committed file.

The optional `--refresh` flag invokes the actual protected refresh endpoint and therefore performs writes. A second refresh and readback are needed to verify persisted idempotency; the script's existence does not establish that either run passed.

An administrator can refresh approved sources from `/admin`. `POST /api/refresh` supports bounded refresh through the Site's actual access boundary. A route and a configuration flag do not establish unattended operation: the real schedule and its invocation must be verified separately.

## Identity and administration

Use the supplied ChatGPT sign-in integration. There is no second password system. Application roles and institution membership are enforced in server services.

On an owner-private Site, the initial owner can explicitly enable administration through the setup action. Keep the bootstrap and private-service refresh settings disabled before changing the audience. Do not expose the Worker outside its trusted Sites dispatch boundary. See `docs/OPERATIONS.md` for the operational conditions.

## Current boundaries

- Generated AI answers and email delivery require actual configured provider access; search and in-app notifications work independently.
- Public content is currently a small reviewed collection. Inclusion does not certify spiritual authority or imply a community endorses Omnia.
- Custom date ranges, distance/geolocation search, and complete typed lineage relationships remain gaps against the full specification.
- Calendar exports are snapshots. Unknown-time entries cannot be exported as invented timed events; explicit all-day export support remains incomplete.
- Source candidates without a resolved event/institution need an editorial mapping workflow beyond the current event review control.
- Hosted recovery, full browser journeys and live integrations must be supported by their recorded verification results.

## Project map

`components/OmniaApp.tsx` contains the connected interface. `lib/server.ts` owns user-scoped operations, organisation permissions and canonical event revisions. `lib/ingestion.ts` owns the reviewed source adapters. `lib/domain.ts` contains discovery/calendar rules. `lib/email.ts` implements personalised digest selection and the optional delivery adapter. `db/schema.ts` and `drizzle/` define durable storage. `app/api/` contains the route boundaries.

Read `AGENTS.md`, `docs/PRODUCT_SPEC.md`, `docs/ENVIRONMENT.md`, `tasks/progress.md` and the feature ledger before extending the application.
