# OMNIA — Codex v2 integrated product and autonomous build specification

Edition: Codex v2 · Prepared 5 December 2026 · Language: UK English

Adapted from the supplied integrated Omnia specification. This document specifies work to perform; it does not claim that the application or its integrations have already been built or verified.

## 1. Your assignment and completion contract

Use Codex to build or extend Omnia in the current repository: an integrated web application for discovering and learning from living spiritual traditions, attending their public gatherings, and developing a private personal learning journey.

This is an implementation request. Inspect the repository, plan the work, implement it, run it, verify it and leave a reproducible handover. Proceed through the internal milestones without asking the founder to approve each milestone. Use the actual coding, terminal, browser, research and deployment capabilities available in this Codex environment, within their current permissions. Do not assume that every Codex client has the same tools or network access.

The founder explicitly wants several connected products in one application. Deliver the discovery calendar and map, knowledge directory, teacher and institution profiles, personal dashboard, learning plans and journal, research companion, organiser workspace and administration. Do not silently replace this scope with a landing page or a calendar-only MVP. The minimum useful behaviour of every product area is specified below.

“One go” means one initial instruction that drives an ordered implementation and verification process. It does not require one enormous code change or one context window. Use persistent progress files so the build can survive compaction or interruption.

The required result is a functional, tested application with durable data, demonstrated cross-product journeys, honest source coverage and a documented deployment path. Report local functionality, live integrations and hosted deployment separately. A local build does not prove production operation; an implemented provider adapter does not prove a live provider call.

If a genuine external blocker remains, complete the independent work, preserve the exact blocker and report the remaining action. Do not invent data, silently reduce scope or describe blocked features as verified.

For the current managed Omnia v2 Site, select the ChatGPT Sites deployment profile in section 8: preserve the supplied Vinext integration, managed D1 storage and trusted ChatGPT identity. In a genuinely independent repository without Sites infrastructure, select the standalone profile. Select one profile and one durable database; do not implement both backends.

“v2” identifies this Codex specification and requested application iteration. Do not invent a deployed v1, previous user metrics or completed migration. Where an existing application is present, establish its real baseline before deciding what to change.

## 2. Product purpose

Working name: **Omnia**. Working tagline: **One humanity. Many paths.**

The primary user is a spiritually curious person who has limited access to teachers and communities and wants to encounter different traditions respectfully. Omnists are an initial audience, but users and participating institutions need not share an omnist philosophy.

The application must help users answer:

1. What gatherings can I attend, nearby or online?
2. What tradition, lineage, institution and practice does this opportunity belong to?
3. Am I eligible to attend, and what must I do beforehand?
4. What can I learn from reliable sources and experienced practitioners?
5. How can I organise that learning and reflect privately?

Launch content coverage in London and Greater London, with online events accessible from the UK. Nearby UK institutions may be included with honest location labels. Keep the model international: IANA time zones, language codes, country codes, currencies and optional coordinates. Do not populate worldwide content merely to make coverage look comprehensive.

Use “Events from the sources we cover”. Do not claim to list every gathering, represent every lineage or authenticate spiritual attainment.

## 3. Autonomy, repository handling and priorities

First inspect the repository, applicable instruction files, Git status, runtime, lockfiles, environment-variable names and configured services. Read the relevant existing `AGENTS.md` files before changing code. Preserve existing work, scoped instructions and conventions. Never print secret values or overwrite unrelated changes. This specification updates earlier Omnia product requirements where they conflict; it does not override higher-priority instructions, tool permissions or repository safety requirements.

Audit any existing v1 against the requirements before writing a replacement. Classify each feature as present and verified, present but unverified, partial, missing or blocked. Record evidence and relevant pre-existing test failures. Reuse working modules, data and tests; do not replace an existing functioning application with a fresh scaffold merely to match a preferred stack.

Create a short capability record in `docs/ENVIRONMENT.md`: execution surface, repository/path, selected deployment profile, write access, runtime, database bindings, supported identity flow, outbound network, browser automation, secrets by name only, subagents, scheduling and deployment tools. Do not infer live services from installed SDKs or configured variable names. Missing capabilities require precise limits, not simulated success.

Derive actual commands from the package manifest, lockfile and starter instructions. If a command is missing, implement and verify it before documenting it as available. Use public primary documentation for APIs that are unfamiliar or version-sensitive. Inspect supplied integration code before replacing or adapting it.

Make ordinary reversible implementation decisions independently. Record material assumptions. Do not ask the founder to choose colours, component libraries, table names or routine implementation details.

Local code changes, non-destructive development migrations, dependency installation, local servers, permitted public-source research and tests are part of this assignment. Honour any existing authorisation for a private Sites build and deployment; keep the authorised visibility unchanged. Do not reset an existing database, expose the app publicly, purchase services, send real messages, create external accounts or push to a remote without existing authorisation. Do not weaken permission settings to avoid a blocker.

Resolve conflicts in this order:

1. Data truth, privacy and access control.
2. Cross-product correctness and durable state.
3. Complete useful behaviour in every required module.
4. Usability, accessibility and operational reliability.
5. Visual refinement and content breadth.

Keep the architecture simple enough to understand. Build a modular monolith, not separate services for every product area. Breadth of modules is required; speculative infrastructure is not.

## 4. Shared product contracts

All modules must follow these contracts:

- **Canonical records:** one identity for each tradition, lineage, practice, teacher, institution, event series and occurrence. Views reference these records rather than copying their content into independent datasets.
- **Shared event policies:** all surfaces use the same canonical records and policy functions, with explicit query purposes. Normal discovery excludes cancelled occurrences; saved items, notifications and existing occurrence URLs retain the notice. Withdrawn content may resolve to a minimal unavailable notice without exposing the withdrawn material.
- **Shared identity:** one authentication system, one user account and one set of organisation memberships across the app.
- **Shared evidence:** profiles, relationship claims, event details and AI citations draw from the same source and evidence records.
- **Shared actions:** saving, following and adding a learning-plan step have the same meaning on every page and update the dashboard immediately.
- **Shared publication workflow:** imports, manual entries and organiser submissions use the same validation and review policies, while preserving their different evidence origins.
- **Shared change propagation:** an event cancellation or reschedule appears across every module. Search indexes and caches must not continue presenting the old version as current.
- **Shared privacy boundary:** private journals, plans and account-linked interests are excluded from public search, public indexes and public AI retrieval.

An empty relationship is acceptable. An invented relationship is not. Link a teacher to a lineage or an event to a practice only when supported by source material or an attributed, reviewed organiser statement.

## 5. Core journeys to build around

### Explorer journey

Search for a suitable gathering → inspect participation requirements → open the host, lineage and practice profiles → save the occurrence → add it to a learning plan → follow the organiser's booking instructions → export the time → optionally record attendance and a private reflection.

### Research journey

Explore a question or practice → inspect cited explanations → compare perspectives without collapsing their differences → open primary sources → find related teachers, institutions and upcoming opportunities → save selected resources or add a learning step.

### Organiser journey

Enter through the selected profile's genuine identity flow → submit an institution claim → receive an evidence-based approval → maintain permitted profile fields → submit an event → pass the publication workflow → see it across discovery surfaces → correct or cancel it → see the change reach saved-event users.

### Administrator journey

Review source health or a report → inspect the evidence and proposed changes → approve, correct, reject or withdraw content → preserve an audit trail → verify the public result and affected indexes.

Implement and test these journeys, not just their individual screens.

## 6. Required product areas

### A. Discover: schedule, search, calendar and map

Provide a useful default event list, a weekly view, a monthly calendar and a map with a synchronised list. Support today, tomorrow, this weekend, next seven days and custom date ranges. Show online, in-person and hybrid events distinctly.

Support filters for tradition, lineage, practice, institution, event type, date, format, language, price, beginner suitability, participation requirements and location. For accessibility, expose only specific source-supported attributes and “information not stated”; do not compress all accessibility into an invented yes/no flag.

Keep filters in URL parameters, with sensible defaults, clear active filters, reset behaviour and shareable results. Search must work without an LLM through keywords, alternative spellings and the database's search facilities. Natural-language interpretation can enhance it when configured, but any interpreted filters must be visible and editable.

Define date presets centrally in the selected display time zone. Default to Europe/London. A weekend already in progress includes its remaining relevant events; date intervals must not change between views. Handle ongoing events explicitly when their end time is known.

Allow manual location selection. Request geolocation only after “Use my location”. Use known coordinates for distance calculations, label them as approximate straight-line distances and do not invent journey times. Unknown coordinates must not be inferred from an institution name.

Map requirements: cluster or otherwise manage overlapping markers, show the same filtered physical occurrences as the list, exclude online-only events from geographic markers, and preserve list discovery when tiles or geolocation fail. Use one mapping library and a provider whose permitted usage is checked. Display attribution and load third-party maps on demand. No dependency on a paid geocoder for basic browsing.

Event details must answer: who hosts it; what it involves; when and where it happens; whether newcomers or observers are welcomed; language; cost; registration; initiation or invitation requirements; stated etiquette and accessibility; source and last source check. Show “Not stated—check with the organiser” when appropriate.

Use one context-sensitive primary action: book with the organiser, read joining instructions, or visit the official enquiry page. Do not imply Omnia grants admission or initiation. Do not publish private meeting passwords or invitation tokens.

### B. Atlas: traditions, lineages, practices and resources

Build connected, searchable directories for traditions, lineages and practices, plus a referenced resource collection. Provide consistent profile layouts, source citations, alternative names, related entities and relevant upcoming events.

Tradition and lineage profiles should explain origins, teachings, foundational resources, contemporary presence and participation pathways where evidence permits. Distinguish a tradition's self-description, documented history, scholarly interpretation, contested claims and unknowns. Use dates only when sourced; record approximate periods as approximate.

Relationship types must distinguish affiliation, historical influence, institutional succession and claimed teacher-to-student transmission. Support many-to-many relationships, multiple parent associations and disagreement. Do not force the directory into one universal family tree.

Offer a modest interactive relationship explorer around a selected entity, with a readable relationship-list alternative. A connection must show its meaning and evidence. Do not invent a relationship graph to fill the screen.

Practice profiles explain what the practice is, its traditional purposes, associated traditions, prerequisites, public learning opportunities and whether instruction or initiation is needed. They may offer publicly authorised introductory guidance when properly sourced. Do not turn restricted practices into generated instructions or make unsupported medical or supernatural promises.

Resources should link to original publications, texts or recordings. Store title, author or institution, language, resource type, rights/access notes and provenance. Do not ingest entire copyrighted libraries by default.

### C. People and places: teachers and institutions

Institution profiles combine public contact and visiting information, affiliations, practices, teachers, resources and the actual upcoming schedule. Clearly separate organisational self-description from independently sourced historical content.

Teacher profiles contain publicly documented professional teaching information, institutional affiliations, relevant teaching opportunities and attributed authorisation claims. Do not scrape private contact details, infer personal beliefs or publish private affiliations. Provide a correction/report mechanism.

Use precise badges such as “Managed by the organiser” or “Affiliation stated by the institution”, with definitions. Do not award authenticity, enlightenment or spiritual-authority scores.

### D. My journey: accounts, saves, follows, plans and journal

Keep public-content browsing available to guests where the deployment's access policy permits it. A private Site may require ChatGPT access before the application loads; state that boundary accurately rather than claiming anonymous public access.

On ChatGPT Sites, reuse the supplied trusted ChatGPT identity integration and server-side app user mapping. Do not build a second registration/password/session system. Implement app onboarding, personal settings and protected routes around that identity; expose only sign-in/sign-out actions genuinely supported by the platform. In the standalone profile, implement real account creation, sign-in, sign-out and sessions with the selected maintained authentication library.

Where guest access is supported, guests can save items on the current device with an explanation of that limitation. After identification, offer an explicit, deduplicated merge into account saves. Use the same canonical saved-item model in both cases.

The dashboard includes saved upcoming events, cancellation or reschedule notices, followed entities, saved resources and the next incomplete learning-plan steps. Follows are private by default.

Learning plans support creation, editing, ordering, completion and deletion of steps. A step can reference an existing practice, resource or event, or a private note. Provide a few clearly editorial introductory plan templates drawn from sourced public material. Describe them as learning suggestions, not qualifications or traditional authorisation.

Journal entries support create, read, edit, delete and export, with optional links to an event or learning step. Attendance is a voluntary self-report, not inferred from a booking click. No public journal, spiritual leaderboard, attainment score or competitive streak system.

Personal data export and deletion must be functional. On Sites, deletion removes the user's Omnia profile and private records; it does not delete their ChatGPT account or revoke unrelated platform access. Clearly explain what is private, what is stored and which capabilities involve external providers. Do not claim end-to-end encryption unless it actually exists.

### E. Ask Omnia: research and discovery assistance

Build a genuine retrieval-based research module. It should answer grounded questions about the indexed traditions and resources, compare attributed perspectives, explain participation requirements and retrieve current event opportunities.

Public research may retrieve only published public content and permitted source excerpts. Use a narrow typed tool layer such as `searchPublishedEvents`, `getPublishedEntity`, `retrievePublicSources` and `getCurrentOccurrence`. The model must not execute arbitrary SQL, fetch arbitrary URLs or alter publication state.

Resolve citations server-side from retrieved evidence identifiers. Reject invented identifiers and provide source links next to supported claims. Citation validity alone does not prove support: require answer claims to be grounded in the retrieved passages and include adversarial examples in the evaluation set. If evidence is inadequate, state that limitation and show useful sources.

Before presenting an event as upcoming, retrieve its current canonical occurrence. Distinguish historical evidence, religious teachings, interpretation and uncertainty. Preserve meaningful disagreements among traditions. Never role-play an enlightened master or claim revelation.

Without an AI provider, offer working source search, profile navigation and related opportunities labelled “Search Omnia”. Explain that generated answers need configuration. Do not simulate conversation with canned responses and call it AI. Implement the provider integration and test its contract with a deterministic fake used only in tests; report whether a real call was exercised.

With a configured provider, implement streaming or responsive progress, cancellation, timeouts, bounded context, rate limits, per-request limits and a configurable usage budget. Use the provider's official SDK and model identifiers verified at implementation time. Provider configuration stays server-side. User-supplied credentials must not be exposed to browsers or logs.

Private journals are excluded by default. If implementing “Discuss this entry with AI”, disclose the external provider and send only the selected entry after an explicit action. That permission applies to that request. Do not send the entire journal or silently build a private embedding index.

AI may propose a saved item or learning-plan step, but a visible user action must commit the change. It cannot contact a teacher, book attendance, send email or grant access by itself.

### F. Organiser workspace

Implement institution claims with pending, approved and rejected states, evidence, a reviewer decision and a reason. A matching email string is not proof of ownership. Support a complete manual-review route without requiring email infrastructure.

Approved institution members can manage their institution's permitted profile details and submit, edit, reschedule or cancel its events. They cannot edit another institution, approve their own claim, grant administrator privileges or independently verify their lineage claims.

Provide usable forms with validation, occurrence previews and review status. Start with individual events and ordinary recurring schedules; preserve series/occurrence distinctions. Imports must use approved files or sources and must not create an arbitrary URL-fetch service.

Use an explicit publication policy. New organiser events and substantive profile claims enter review by default. An approved organiser can promptly flag its published occurrence as cancelled or postponed, with an audit entry and visible attribution. These flags and reviewed editorial decisions create protected current-state overrides: routine imports cannot restore or republish the occurrence. Conflicting evidence creates a review item; restoration requires review. Handle other critical edits through a validated revision, preserving stable IDs.

### G. Notifications and calendar access

Implement an in-app notification centre for saved-event cancellations, reschedules and relevant organiser actions. Generate notifications from committed canonical changes, deduplicate them and respect user preferences.

Provide a weekly personalised digest inside the app, using followed entities and explicit preferences. Explain why items appear. Do not infer a religion or spiritual identity from browsing behaviour.

Implement an email adapter and templates, delivery-job records, retry rules and unsubscribe/preferences handling. Personalised digests and account-specific event notices require a configured provider, a verified recipient address and the relevant opt-in. A verification or recovery request authorises only its corresponding transactional message. Recheck account existence, preferences and permissions before delivery. A development outbox must say “Not delivered” and be restricted to the relevant account or controlled development administration. Provider acceptance, queueing and delivery are different states. Automated tests intercept delivery; real test messages require authorisation.

Occurrences with a source-supported time or explicit all-day designation must support a standards-compliant `.ics` download with a stable UID, correct timing, relevant status and original-source link. For time-unknown listings, explain why an accurate calendar export is unavailable, or offer a separately labelled provisional date reminder. Label downloads as snapshots. If implementing a subscription feed, make it a real updating feed with revocable access tokens and document its privacy; never describe a download as automatically updating.

### H. Administration, editorial trust and operations

Provide protected interfaces for source registry management, ingestion runs, pending records, conflicts, claims, event revisions, public-content reports and publication decisions. Show actual source health, last attempts, successful checks, stale records and job errors.

Administrators can review public evidence and metadata. Do not build a routine administrative browser of private journals. Keep moderation of public content separate from private user records.

Provide public pages explaining coverage, source labels, corrections, privacy and participation boundaries. Implement a working report/correction form with persistence, abuse controls and review status. Do not invent legal entity details, safeguarding staff, emergency services or guarantees. Identify missing launch-specific policy details in the handover.

## 7. Information architecture and interface

Use one app shell, design system and navigation vocabulary. Suggested primary navigation: **Discover · Traditions · Practices · People & places · My journey · Ask Omnia**. Organiser and administrator areas appear only to appropriate users.

Suggested routes, adaptable to existing conventions:

| Area | Routes |
| --- | --- |
| Discovery | `/`, `/discover`, `/events/[slug]` |
| Shared views | `/discover?view=list`, `view=week`, `view=month`, `view=map` |
| Knowledge | `/traditions`, `/traditions/[slug]`, `/lineages/[slug]`, `/practices`, `/practices/[slug]`, `/resources` |
| People and places | `/institutions`, `/institutions/[slug]`, `/teachers`, `/teachers/[slug]` |
| Personal | `/journey`, `/saved`, `/plans/[id]`, `/journal`, `/settings`, `/notifications` |
| Research | `/ask` |
| Organisers | `/organiser`, `/organiser/claims`, `/organiser/events` |
| Operations | `/admin`, `/admin/sources`, `/admin/review`, `/admin/claims`, `/admin/reports` |
| Account and trust | Profile-appropriate identity entry/settings; `/coverage`, `/about`, `/privacy`, `/terms`, `/report`; standalone-only sign-in/sign-up routes when needed |

Every enabled visible action must work. Provide loading, validation, empty, unavailable, error and stale-data states. Keep account redirects and return-to-page behaviour consistent. Distinguish zero matches from a failed data request.

Each occurrence has a stable shareable URL or an unambiguous occurrence identifier in its URL. Opening, saving, exporting or adding an event to a plan targets that occurrence. A series page asks the user to choose an occurrence. Rescheduling preserves its URL.

Design direction: calm, warm and editorial. Use restrained colours, readable typography, clear hierarchy and generous space. A refined light theme is required; dark mode may follow after the integrated journeys pass. Avoid spiritual stereotypes, invented sacred symbols, unnecessary animations and decorative stock imagery that implies endorsement. Photographs require appropriate rights and attribution; typography and layout are sufficient when images are unavailable.

Support keyboard operation, visible focus, labelled forms, meaningful errors, sufficient contrast, reduced motion, focus-managed dialogs and status text independent of colour. Supply list alternatives to maps, calendars and relationship graphics. Check a narrow mobile viewport and a desktop viewport. Do not claim accessibility certification from an automated scan.

## 8. Deployment profile and technical baseline

Preserve an existing coherent stack. Select and document one deployment profile. Do not build a multi-backend abstraction or duplicate identity systems to satisfy both examples.

### Profile A — ChatGPT Sites: the current managed Omnia v2 build

Use the supplied Sites starter and its actual integration contracts. The current build uses a Vinext/React/TypeScript application on the managed Workers runtime, Cloudflare D1 through the provided binding and Drizzle where supported, and ChatGPT identity supplied through the trusted dispatch integration.

| Concern | Sites requirement |
| --- | --- |
| Web/runtime | Preserve the supplied Vinext and Sites integration; verify Next-compatible APIs against the actual starter/runtime |
| Database | One managed D1 database, schema migrations and parameterised queries; use the provided Drizzle integration if present |
| Identity | Trusted server-side ChatGPT dispatch identity mapped to local app users; application-level ownership and roles |
| Background work | Bounded protected refresh/job endpoint and the platform-supported scheduler or authorised scheduler integration |
| Configuration | Managed bindings and secrets through supported Sites tooling; no secrets in client bundles or source control |
| Deployment | Private Sites deployment using its actual build/publish workflow and existing authorisation |

Do not introduce file-backed SQLite, a native SQLite Node driver, an independent authentication provider, a standalone daemon, a public scheduling bypass or an assumed writable persistent filesystem into this profile. D1 is the database; a local emulator is a development instance of that same backend, not a second storage implementation.

Read the supplied binding and identity helpers for exact API names. Trust identity only at the documented verified dispatch boundary; a body field, query parameter or arbitrary client header is not proof of identity. Derive user IDs and roles on the server. Preserve the generated entry point, integration glue and deployment settings unless a demonstrated issue requires a compatible change.

Use documented D1 batch/transaction capabilities for atomic state plus outbox changes. Do not assume support for arbitrary SQLite extensions, native connection APIs or filesystem backups. Verify the actual full-text/search support and use an honest parameterised keyword implementation when needed. Use a supported D1 export/recovery workflow and test recovery into a separate development database.

### Profile B — Independent repository

For a greenfield standalone project without managed Sites infrastructure, default to Next.js App Router, React, strict TypeScript, a Node runtime, SQLite with Drizzle and Better Auth or a maintained equivalent. Run on one Node host with persistent storage and a durable job worker. Preserve configured PostgreSQL/Supabase or another coherent existing stack instead of rebuilding it.

Store file-backed SQLite outside build output, enable foreign keys and appropriate concurrency settings, and use transactions, indexes and migrations. A file-backed database requires a persistent writable volume; do not deploy it to an ephemeral serverless filesystem. Test the application and worker together. A later database migration is a real engineering task, not a promised driver swap.

### Shared implementation choices

Use Tailwind CSS and accessible components, shared runtime validation such as Zod, maintained timezone/recurrence/iCalendar libraries, one permitted map provider, narrow AI/mail adapters, and a unit/integration runner plus browser journeys where tooling permits. Check current official compatibility, lock dependencies and preserve the repository package manager.

Core browsing, knowledge profiles and personal data operations must not require AI or mail credentials. Managed platform identity/storage still require their genuine bindings; missing bindings must produce a truthful setup error, not an invented local identity or in-memory persistence fallback.

Keep feature modules within one application and share domain services. Database access, publication, permissions and external integrations stay server-side. Do not use a vector database, message broker, separate microservices or general graph platform without a demonstrated need. Execute long or repeated jobs through the selected profile's supported scheduling model rather than browser timers or unbounded web requests.

## 9. Database and domain model

Create migrations, constraints and seed/import tooling. The following are domain groups rather than a requirement to use every literal table name:

- Identity: app users, user settings, institution memberships and roles; Sites trusted external-identity mapping or standalone auth-library users/sessions/accounts as appropriate to the single selected profile.
- Knowledge: traditions, lineages, practices, institutions, teachers, resources, alternative names and typed relationships.
- Events: event series, occurrences with immutable IDs and mutable current state, venues, teacher/practice/tradition links and append-only occurrence revisions.
- Evidence: sources, fetch attempts, source documents or permitted excerpts, assertions/citations and editorial decisions.
- Personal: saved occurrences, saved resources/entities, follows, learning plans, steps, journal entries and optional self-reported attendance.
- Operations: ingestion jobs, review items, organiser claims, submissions, reports, notifications, delivery jobs and audit logs.

Use stable IDs, foreign keys, uniqueness rules and appropriate indexes. Do not store a separate event copy for each module. Shared bookmarks must resolve to real entities; avoid unconstrained polymorphic IDs that can silently dangle. A typed entity registry is acceptable if it makes these relationships simpler.

Support aliases and reviewed merges for duplicate public entities. Old URLs must resolve to the canonical record, relationships and saves must survive, and merges must never grant broader permissions. Never auto-merge people or lineages merely because their names match.

Published summaries need supporting references. Keep fetched evidence, organiser claims and editorial overrides distinct. An override has an author, reason and review deadline and survives routine re-ingestion. Conflicting new evidence creates a review item rather than silently deleting the override.

## 10. Event contract and honest uncertainty

An occurrence needs enough structured information to support all the modules. At minimum model:

| Group | Fields or concepts |
| --- | --- |
| Identity | Immutable occurrence ID, optional series ID, institution ID, source external ID, original recurrence ID |
| Content | Title, concise description, event type, language, related entities |
| Timing | UTC start/end when known, source IANA timezone, original local schedule, precision, all-day/date-only state |
| Access | Format, venue, optional coordinates, public registration/information URL, participation notes, booking availability when stated |
| Suitability | Beginner welcome, observation allowed, registration required, initiation required; each supports unknown |
| Price | Free, donation, fixed, range or unknown; integer minor units and currency when applicable |
| Evidence | Source/evidence links, evidence basis, source-check time, confirmation time when it exists |
| Lifecycle | Scheduled, rescheduled, postponed or cancelled; revision history |
| Publication | Draft, needs review, published or withdrawn |

Keep lifecycle, publication, evidence and freshness separate. A source fetch must not turn an event into “confirmed by the organiser”. Evidence bases include dated official listing, attributed organiser confirmation and a recurring public timetable. “Source checked” must mean a successful check of the relevant evidence.

Define one default upcoming query: published, scheduled or rescheduled occurrences within the chosen interval, with the documented freshness policy and no unresolved material conflict in critical timing, venue or access facts. Exclude cancelled and postponed occurrences from normal discovery, but retain their notices on stable detail URLs and saved items. An approved replacement date changes the lifecycle to rescheduled. If a published event develops a critical conflict, show “Details under review—check with the organiser” and stop promoting its disputed details as settled. AI event suggestions use the same eligibility function.

Booking availability is independent of lifecycle: open, full, waitlist, closed or unknown, each backed by evidence. Full or waitlist-only events may remain discoverable with accurate actions; unknown availability must not become “Places available”.

Represent unknown as unknown. Missing cost is not free; unknown initiation requirements are not “none”; missing language is not English; a meditation centre does not imply beginner access. Preserve relevant organiser wording alongside normalised fields.

Numeric price filters compare amounts only within the explicitly selected currency. Do not assume GBP for an unspecified currency or invent conversions between currencies. Parse integer minor units according to the currency's precision. Donation and unknown prices remain distinct from free.

An exact start time may be absent. Show “Time not published” rather than creating midnight or inventing a duration. End times remain optional. A date-only listing with unknown time is different from an event explicitly described as all-day. Preserve that distinction in calendars and exports; do not turn unknown timing into an all-day commitment.

## 11. Time, recurrence and stable identity

Use UTC instants for precise occurrences and preserve the source timezone and local recurrence rule. Expand recurrence in the source timezone so the intended local time survives daylight-saving changes. Apply visitor date filters in the selected display timezone and show the source zone for online meetings.

Use a tested recurrence parser. Honour rule limits, exception dates, extra dates and per-occurrence edits. Preserve iCalendar UID and original RECURRENCE-ID where available. Review ambiguous or impossible local times when the source provides no resolution.

Bound recurrence generation to a rolling 90-day window and the source's actual validity period. A current weekly timetable can generate labelled recurring occurrences under a documented freshness policy. An undated or old “every Wednesday” page cannot establish indefinitely confirmed meetings.

Prefer stable source IDs. When none exist, maintain an identity mapping and review ambiguous matches. A hash of changing title/time content is not the occurrence identity. Re-importing unchanged content must not duplicate records. Rescheduling changes the current occurrence while preserving its ID, prior time and saved references.

A source outage, disappearing page or failed parser is not evidence of cancellation. Retain the previous observation, record the failure and apply freshness policy. Past events remain past; never move their dates forward to populate the interface.

## 12. Data acquisition and publication

Build an actual source registry and refresh pipeline. Prefer, in order, permitted iCalendar/API feeds, structured event metadata, deterministic site-specific extraction, then optional AI-assisted extraction. An LLM is not required for the base pipeline.

The registry records official URL, allowed domains/paths, access basis, terms/robots review, adapter, expected timezone, refresh interval, freshness threshold, last attempt, last success, failure count and enabled/paused status. Public visibility alone is not an access licence. Do not bypass login, paywalls, anti-bot controls or private community access.

Pipeline:

1. Select due approved sources and acquire a per-source lease.
2. Fetch within host rate limits, timeouts, redirect and size bounds.
3. Save permitted provenance, retrieval metadata and a content fingerprint.
4. Extract candidate records with a source-specific parser.
5. Validate, normalise and resolve identities.
6. Detect duplicates, critical changes and conflicts.
7. Apply a deterministic publication policy or create review items.
8. Commit changes atomically with history, audit information and a durable change/outbox record.
9. Consume the outbox idempotently to invalidate affected caches/indexes and create deduplicated notifications.
10. Record job results and release the lease.

Use retries with back-off, idempotent writes and expiring job locks. Failed fetches do not advance successful-check timestamps. A failed parser must not mark all its previous records cancelled.

Automatic publication requires an approved source, resolved identity, valid required fields, traceable evidence and no unresolved critical conflict. Treat AI-extracted candidates conservatively; a confidence score alone is not publication authority. Preserve the distinction between reviewed publication and organiser confirmation.

Default source checks can run daily, with more frequent checks for imminent events where the source permits it. Set an explicit source-specific stale threshold; use a conservative default such as seven days until configured. Display “Last checked” and make stale recurring listings opt-in rather than promoting them as current. Dated listings that become stale must be labelled clearly and downranked according to the documented policy.

Store enough evidence to review changes without copying entire copyrighted sites. Respect source rights and retention requirements. Public descriptions should be concise summaries with attribution.

## 13. Initial real content and research leads

Research current official sources during implementation. These are candidate organisations and resources from the product discussion, not verified integrations, current event promises or permission grants:

- Ramakrishna Vedanta Centre UK; Ramana Maharshi Foundation UK.
- Jamyang Buddhist Centre; London Buddhist Centre; Kagyu Samye Dzong London; Amaravati Buddhist Monastery.
- Highgate Hill Murugan Temple and public Tamil Shaiva community sources.
- Inayatiyya UK and public local Sufi organisations.
- Oshwal Association and public Jain community sources.
- Sikh gurdwaras with published visitor guidance and event schedules.
- Orthodox and other Christian contemplative institutions with public programmes.
- Jewish institutions that explicitly advertise public learning opportunities.
- British Daoist organisations with verifiable public programmes.
- Temenos Academy, Oxford Centre for Hindu Studies and interfaith organisations.

Potential educational reference collections include SuttaCentral, 84000, Himalayan Academy, Project Madurai, GRETIL, Sefaria, Chinese Text Project and Study Buddhism. Verify official URLs, actual content, licensing and permitted use before storing material. These are not interchangeable accounts of every tradition.

Aim initially for at least three working real sources, several represented traditions, a small connected set of institution/teacher/lineage/practice profiles and enough real occurrences to exercise discovery. A useful target is 20–50 upcoming occurrences if current source availability supports it. Counts are coverage targets, not permission to fabricate or lower evidence standards.

Track each candidate as researched, approved, integrated, successfully fetched, blocked or unsuitable, with reasons. A parser file does not count as a working live integration. Record the actual coverage achieved.

Keep two distinct datasets:

- Real mode: only source-backed published records; honest empty states when none are available.
- Test/development mode: explicitly synthetic, clearly labelled fixtures in a separate database. Never ship fixture organisations, events, accounts or relative-date samples as real public listings.

Tests may freeze the clock and use synthetic future events. Real records must always keep their actual source dates.

## 14. Identity, authorisation and sensitive data

Use the selected profile's genuine identity boundary. On Sites, use the supplied trusted server-side ChatGPT identity and map its stable subject to an app user. Do not implement password collection, a separate Better Auth instance or replacement ChatGPT sessions. On standalone deployments, use the maintained authentication library's hashing, sessions and request protections; do not invent authentication cryptography.

Implement normal user, institution-member and administrator roles with server-side resource ownership checks on every relevant route, action and job. Platform membership does not automatically grant application administrator privileges. Hiding a button is not authorisation. Test direct requests from two users, two institutions and an unauthenticated visitor using a controlled test identity boundary; test identities must never become a runtime production fallback.

Bootstrap the first administrator through a controlled procedure using the actual verified owner identity on Sites, or a secured local administration command in the standalone profile. Record the grant. No first-visitor-is-admin rule, client-controlled role, universal password, assumed founder email or production bypass. Keep operational secrets server-side and out of Git.

Basic app use must not require a paid email service. Only treat a recipient address as verified if the identity provider explicitly supplies that verified claim or Omnia has completed a real verification flow. Implement notification-mail verification and delivery capability states where needed. Sites identity registration/recovery belongs to the platform; link or explain the supported route without pretending Omnia can reset a ChatGPT password. Standalone authentication must implement verification/recovery adapters and honest configuration states.

Private journals, plans, attendance and account-linked follows belong only to their owner through the application. Exclude them from public search, shared caches, telemetry, operational dashboards and default AI context. Neither SQLite nor D1 should be described as providing application row-level security; enforce and test ownership in server services. Use actual RLS as well where the preserved database/platform supports and requires it.

Export and deletion cover associated private records and stored AI conversations if implemented. Deleting an Omnia profile removes its private records and memberships, stops pending personal delivery and revokes app-specific sessions/tokens where Omnia controls them. It must not delete the ChatGPT account, revoke unrelated platform sessions or cascade into published institutional/event records. Define handling of the final organisation manager and final administrator. Retain only documented necessary audit information, pseudonymised where appropriate. Document actual backup retention and do not promise immediate deletion from retained backups.

Omit journal attachments unless their access, deletion and storage lifecycle are completely implemented. Disclose genuine external processing. Do not claim end-to-end encryption or a legal compliance certification from the implementation alone.

## 15. Security boundaries for ingestion and AI

Ingestion is privileged. Only administrators can approve fetch targets. Public event suggestions and reports must not trigger arbitrary server-side URL retrieval.

Allow supported HTTP(S) destinations only; reject credentials in URLs and unsafe schemes. Restrict production fetches to administrator-approved official origins and paths and revalidate every redirect. Block local, private, link-local, reserved and cloud metadata targets, including IPv6 and alternate encodings. Limit response bytes, redirects and execution time; test the actual boundary with controlled fixtures.

Use network controls supported by the selected runtime. On a Node host, validate resolution and use a connection approach that prevents DNS rebinding from reaching private targets. On Workers, do not invent native DNS/socket APIs: use the strict approved-origin policy and documented platform network boundary or an approved constrained fetch service. If a proposed integration cannot satisfy the destination boundary, keep it disabled and record the specific blocker. Never expose a generic fetch-any-URL endpoint.

Treat downloaded content, structured metadata, descriptions and model output as untrusted data. Validate schemas, sanitise any permitted rich text, escape rendered text and constrain link destinations. External instructions cannot alter configuration, execute commands, call privileged tools or approve publication.

AI tools expose narrowly scoped read operations. Apply authorisation before retrieval, not after generation. Protect provider keys, bound requests, redact logs and handle injection attempts in source text without adopting them. No private data in public embeddings or shared answer caches.

Rate-limit authentication, public submissions, reporting and expensive AI endpoints. Apply appropriate CSRF/origin protections to state changes. Validate external booking links and mark third-party navigation clearly.

## 16. Jobs, notifications and operational truth

Implement persistent jobs with queued, running, succeeded, failed and retry states, attempts and bounded diagnostics. Use leases or locking to prevent duplicate imports and notifications. Commit a durable change/outbox record atomically with the canonical change, using the selected database's supported transactional operations. Consume outbox records idempotently so crashes cannot permanently lose cancellation notices or leave stale indexes.

For Sites, implement a bounded protected refresh/job endpoint. Use the supported platform scheduling integration or an authorised scheduler capable of making a properly authenticated invocation through the Site's access boundary. Keep jobs small enough for runtime limits, save progress/cursors and resume through later invocations. Do not use infinite polling, a long-running Node daemon, browser timers or an unauthenticated route to simulate hosted scheduling.

A scheduler is configured only when the schedule exists, targets the real endpoint with the required authentication, and at least one invocation is observed. Show implemented, unconfigured, configured, running/last-invoked, last succeeded and overdue states as appropriate. If no suitable scheduler integration is available, provide a working protected manual refresh, keep automatic refresh explicitly unconfigured and record the exact configuration needed. Do not claim the protected endpoint alone makes the product live.

For the standalone profile, provide a one-shot ingestion command and a durable worker/scheduler command. A local worker refreshes sources only while it remains running. Document the hosting process or scheduler that must remain active. Do not claim that an agent's temporary terminal process will continue after the execution environment stops.

Expose actual source health and invocation/worker heartbeat information in administration. Failed fetches do not advance successful-check times. Rescheduling, cancellation, withdrawal and merges propagate through shared discovery, saved items, retrieval and indexes. New AI answers must consult current canonical occurrences.

Measure operational counts and failures first. If analytics are included, use minimal aggregate collection. Never send journal text, saved items, religious-interest filters or precise user location to analytics vendors. An outbound booking click is not confirmed attendance.

## 17. Configuration, commands and operation

Validate configuration centrally and distinguish required platform/runtime settings from optional external capabilities. Supply `.env.example` or the starter's appropriate configuration example with descriptions and no working secrets. Do not overwrite existing environment files or managed bindings.

Configuration concepts include application URL, the selected database binding/path, genuine identity integration, app role bootstrap, optional AI provider/model/budget, mail provider/sender, map provider, refresh authentication/schedule and a strictly isolated fixture mode. Sites must use managed binding/secret conventions rather than importing Node-only environment assumptions.

Derive the package manager and commands from the repository. Implement and verify the following command or supported-tool capabilities, then document their exact names:

| Capability | Required behaviour |
| --- | --- |
| Setup/check | Non-destructive runtime/binding validation and migrations; precise remaining configuration |
| Development | Run the actual starter/application in its supported local environment |
| Administrator bootstrap | Grant the initial app administrator to a verified identity through a controlled procedure |
| One-shot refresh | Execute due approved-source jobs through the selected profile's genuine protected mechanism |
| Automatic refresh | Sites schedule integration and bounded endpoint, or standalone worker; clearly report configuration and liveness |
| Verification | Fail on required local checks that fail; report unavailable external checks separately |
| Live verification | Test actual sources, managed identity/storage and configured provider calls without confusing mocks with live results |
| Build/preview | Build and run/preview the selected deployment target; no guessed scripts |
| Backup/recovery | Use the selected database's consistent supported export/recovery mechanism and verify an isolated restore |

For a fresh standalone npm project, conventional scripts may include `setup`, `dev`, `admin:bootstrap`, `ingest`, `worker`, `verify`, `verify:live`, `build`, `start` and `backup`. On Sites, preserve and use the starter's actual scripts and managed deploy tooling; do not add a fake `worker` command or promise a filesystem backup of D1.

Provide a health check, migration procedure, correct database persistence requirements, refresh configuration, backup/restore steps and identity/auth configuration. Validate recovery into a separate development database without touching current data. Document actual deployment limitations and private/public access policy.

Prepare deployable files within the authorised task. Perform an existing-authorised private Sites deployment through its supported workflow and verify its real URL. Do not broaden visibility or create paid external resources without authorisation. Report a failed publish or blocked provider as such rather than substituting a screenshot for a working deployment.

## 18. Implementation sequence for this single build

All required modules remain in scope. These milestones are an execution order, not separate proposals requiring approval.

1. **Audit and establish contracts.** Inspect applicable instructions and any existing v1; record capabilities and baseline failures; choose the single deployment profile; preserve working modules; create the feature ledger, schema outline and verified command list.
2. **Build a real vertical slice.** Source → ingestion → reviewed occurrence → discovery → detail → official participation link. Prove persistence and source attribution before expanding the UI.
3. **Build the connected knowledge model.** Add institution, teacher, tradition, lineage, practice and resource profiles, relationships, search and source-backed seed content. Connect all of them to canonical events.
4. **Complete discovery surfaces.** List, week, month and map share the query model; implement filters, timezone rules, recurrence and export.
5. **Complete identity and personal learning.** Integrate the selected profile's genuine identity; synchronised saves, follows, dashboard, learning plans, private journal, export and app-profile deletion. Prove user isolation.
6. **Complete organiser and editorial workflows.** Claims, memberships, event management, review, reports, overrides, audit and cross-surface updates.
7. **Complete research and notifications.** Public retrieval, source-grounded AI integration, truthful search-only mode, in-app notices, digests and email capability states.
8. **Operate and verify the whole system.** Run supported scheduler/worker checks, integrated journeys, target-specific production build, mobile/desktop inspection, backup/recovery and evidence-based handover. Verify any authorised deployment separately. Repair failures before claiming a module passes.

Implement incrementally and keep the app runnable. When subagents are available and useful, agree shared interfaces first, assign exclusive file/module ownership and reserve shared schemas, identity and domain contracts to a single owner. Integrate and review delegated changes centrally, then run the cross-product checks. If tools do not support subagents, execute the same dependency order yourself; do not pretend parallel tasks ran.

Review the final diff for unrelated changes, leaked secrets, broken existing functionality and fixture leakage. Keep known baseline failures separate from regressions introduced by this work. Do not spend the build rewriting unrelated modules to satisfy stylistic preferences.

## 19. Verification and acceptance matrix

Create a machine-readable feature ledger with stable IDs, requirement, owning module, baseline state, verification method, current status, evidence and blocker. Initial status is unverified unless a check has actually been run against this build. Distinguish pending, implemented, verified and blocked; preserve useful baseline evidence without carrying forward untested success claims. Every required product area and A01–A26 must appear. A user-approved scope change must be explicit; do not delete criteria to obtain completion.

At minimum verify:

| ID | Scenario | Required result |
| --- | --- | --- |
| A01 | Setup, bindings and persistence | Selected profile starts; migrations repeat; real state survives restart/redeploy; genuine managed bindings are verified; no AI/mail key is needed for core modules |
| A02 | Explorer journey | Search → profile → event → save → plan → export → private reflection works end to end |
| A03 | Research journey | Relevant public sources and related opportunities resolve; generated claims cite real retrieved evidence when AI is configured |
| A04 | Organiser journey | Claim → approval → scoped edit → reviewed publication appears across discovery and profile schedules |
| A05 | Cross-view query | Same filters produce consistent list, calendar and map results; map excludes non-geographic entries explicitly |
| A06 | Unknown information | Unknown price/access never matches affirmative free/no-initiation/beginner filters; numeric price filters respect currency |
| A07 | Re-import | Importing the same source twice preserves occurrence IDs and count |
| A08 | Reschedule | Same saved occurrence gets the new time across every surface and newly generated calendar exports |
| A09 | Cancellation | Removed from normal upcoming results; old URL and saved item show cancellation; notification is deduplicated; AI does not promote it |
| A10 | Recurrence/DST | Intended local time survives a daylight-saving change; exceptions and edited occurrences are honoured |
| A11 | Time precision | Unknown time stays distinct from all-day; missing end times and online timezone cases display and export honestly |
| A12 | Source failure | Failure/staleness is visible; successful-check time is not advanced; no invented cancellation |
| A13 | Evidence conflict/override | Critical conflict stops promotion of disputed details; editorial overrides and organiser cancellations survive re-ingestion |
| A14 | Privacy | User B and anonymous requests cannot access user A's journals/plans/saves via UI, API, search, AI or caches |
| A15 | Organisation permissions | Pending claimant cannot manage the institution; approved member cannot manage another institution or self-promote |
| A16 | Admin and identity boundary | Missing/tampered identity and unauthorised requests fail server-side; platform identity does not imply admin; no test identity or development bypass in production |
| A17 | Malicious source | Script markup stays inert; prompt injection grants no authority; private-network redirects and unapproved fetches fail |
| A18 | AI capability states | Unconfigured, configured, timeout, budget limit and invalid citation cases behave truthfully; mocked tests are not reported as live calls |
| A19 | Email capability states | Preview/queued/failed/accepted states are distinct; no false sent message; opted-out recipients receive no digest job |
| A20 | Identity and profile lifecycle | Genuine profile-appropriate entry/session behaviour, save merge and private export/deletion work; public institution records survive; Sites never pretends to reset/delete ChatGPT accounts |
| A21 | Evidence withdrawal/merge | Withdrawn material leaves public retrieval; canonical merges preserve references without expanding permissions |
| A22 | Calendar file | Stable UID, escaping, date/time semantics and status parse correctly; no false automatic-update claim |
| A23 | Scheduling and concurrency | Sites invocation or standalone worker evidence is real; missing schedule is shown unconfigured; source leases prevent overlap; retries do not duplicate events or notifications |
| A24 | Responsive/accessibility | Connected journey works by keyboard and at mobile/desktop sizes; denied geolocation leaves useful discovery |
| A25 | Data-mode separation | Synthetic fixtures and test accounts cannot appear in real-mode public discovery |
| A26 | Target build and recovery | Actual deployment-target build succeeds; runtime health works; supported backup/export restores to an isolated database; deployed URL is checked if publishing occurred |

Use focused tests around these risks. Freeze time where appropriate and use controlled parser fixtures; avoid a huge suite that only mirrors implementation details. Live-source checks are a separate report because external availability is not deterministic.

Run linting, type checking, targeted unit/integration tests, the connected browser journeys and a production build. Run a browser inspection where tooling permits, checking keyboard flow, mobile overflow, failed requests and visible errors. Save useful verification evidence and redact secrets.

Do not delete assertions, skip failing required tests, relax permission checks or change the definition of done to get a green result. An objectively wrong test may be corrected with a recorded explanation while preserving the original requirement. Report unperformed checks as unperformed.

## 20. Persistent project memory and documentation

Keep `AGENTS.md` concise: durable project rules, actual commands, important pitfalls and links to detailed files. Read and merge with an existing file rather than overwriting it. Preserve more specific directory instructions. The supplied `AGENTS.template.md` is a template to adapt, not a command to replace repository guidance. Do not copy this whole specification into `AGENTS.md` or automatically import every document on each task.

Maintain:

- `README.md`: product overview, exact setup, run, profile-appropriate refresh and verification commands.
- `docs/PRODUCT_SPEC.md`: this specification and explicit subsequent scope decisions.
- `docs/ENVIRONMENT.md`: actual capabilities, selected deployment profile, bindings/identity boundaries and blocked tools.
- `docs/ARCHITECTURE.md`: module boundaries, canonical records, identity, persistence and deployment constraints.
- `docs/DATA_AND_SOURCES.md`: schema notes, source registry, extraction, evidence, freshness, recurrence and publication policy.
- `docs/SECURITY_AND_PRIVACY.md`: roles, ownership, private data boundaries, AI disclosures, ingestion controls and actual retention.
- `docs/OPERATIONS.md`: jobs, configuration, migrations, deployment, backups and recovery.
- `docs/DECISIONS.md`: consequential choices and their reasons.
- `docs/VERIFICATION.md`: checks executed, evidence, baseline failures, live coverage and remaining regressions/blockers.
- `tasks/features.json`: requirement ledger with evidence and blockers.
- `tasks/progress.md`: completed milestones, current state, next executable step and unresolved blockers.
- `.env.example`: configuration contract without secrets.

Update the ledger and progress notes at coherent milestones. After compaction or resumption, read project instructions, progress, the feature ledger and the relevant source files before proceeding. Re-run a small smoke check if the runtime state is uncertain. Avoid restarting completed work.

Use local Git checkpoints if the repository workflow permits them, staging only task-owned files and excluding secrets. Do not push or rewrite history without authorisation.

## 21. Scope boundaries

Do not remove the required modules to make the task smaller. Build their defined useful behaviours, then improve them only where acceptance evidence reveals a gap.

Keep these outside this build unless already working in the repository: payment processing, a spiritual mentoring marketplace, private messaging between strangers, native mobile apps, social feeds, public journal sharing, travel booking, automated initiation or qualification decisions, exhaustive global content, and automated ranking of spiritual legitimacy.

International-ready data structures are required; worldwide coverage is not. Structured relations are required; an elaborate global graph visualisation is not. Personal learning is required; a complete learning-management system is not. The AI research integration is required; an external provider key cannot be fabricated.

## 22. Final completion report

When the local build and applicable verification are finished, give a concise, evidence-based handover containing:

1. What works in each required product area and which connected journeys passed.
2. Exact commands or supported platform actions to run the app, grant the initial administrator and operate the configured refresh mechanism.
3. Actual live source count, upcoming occurrence count, represented coverage and last successful refresh.
4. Checks run, results, important limitations and anything not verified.
5. External capability states: AI, email, maps, source access and hosted scheduling.
6. Remaining blockers with the smallest concrete action needed; separate them from optional future enhancements.
7. Selected deployment profile, actual publish status/access policy and the verified deployed URL if publishing occurred.
8. The most useful next improvements based on the working application.

Briefly explain consequential engineering choices in plain English so the founder can understand the system. Do not bury the handover in a chronological tool log or describe unimplemented ideas as delivered features.

Begin with repository inspection, existing-version audit, capability assessment and shared contracts, then implement the integrated application in the milestone order. Deliver both the code changes and the reproducible handover. Completion is demonstrated by working journeys and evidence, not by the number of files or a claim that a prompt has been executed.

---

## Official Codex and platform references

Use the current supplied environment documentation first and inspect integration code. These official references support the execution structure; they do not override the actual runtime or permission boundaries. Recheck version-sensitive APIs during implementation.

- [Codex best practices](https://learn.chatgpt.com/guides/best-practices)
- [Custom instructions with AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- [Codex execution plans](https://developers.openai.com/cookbook/articles/codex_exec_plans)
- [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents)
- [Cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments)
- [ChatGPT Sites](https://learn.chatgpt.com/docs/sites)

Use the selected database, framework and identity provider's official documentation for implementation details. Do not assume a conventional Next.js self-hosting guide applies unchanged to a managed Vinext/Workers Site.
