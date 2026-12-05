# Architecture

## Runtime and deployment profile

The selected profile is ChatGPT Sites: Vinext/React/TypeScript on the managed Workers runtime, with a D1 binding named `DB`. This is one database backend. The in-memory SQLite adapter used by tests implements the D1 method contract; it is not a production storage fallback.

The supplied worker entry point and connector integration remain in place. ChatGPT identity is obtained through `app/chatgpt-auth.ts` at the trusted Sites dispatch boundary. The application maps the stable subject to an `app_users` record and applies its own roles and ownership checks. It does not issue a replacement ChatGPT session or store passwords.

## Module boundaries

| Module | Responsibility |
| --- | --- |
| `components/OmniaApp.tsx` | Connected discovery, directories, personal workspace, research, organiser and admin interfaces. |
| `lib/server.ts` | Bootstrap, publication reads, ownership/role checks, validated actions, profile lifecycle, event revisions, outbox and research. |
| `lib/database.ts` | Parameterised D1 access; no browser-side database client. |
| `lib/domain.ts` | Discoverability, evidence freshness, money formatting, safe link handling and calendar serialization. |
| `lib/ingestion.ts` | Approved-origin fetching, parser selection, recurrence expansion, identity resolution and review conflicts. |
| `lib/email.ts` | User-specific digest queries, HTML rendering and credential-gated delivery jobs. |
| `app/api/` | HTTP validation/authentication boundary and no-store/private response policies. |

The UI receives one bootstrap payload containing published public records and only the authenticated user's personal records. Administrators receive public-content review metadata, not a separate routine browser for journals. The current collection is small and loaded as a single public set; large-scale pagination, database search and retrieval indexing are future engineering work.

## Canonical data

Entities share stable IDs and a kind: tradition, lineage, practice, institution, teacher or resource. Each has an attributed description and source link. `relatedIds` and `traditionIds` connect profiles. Reviewed merges and withdrawal are implemented in lib/editorial.ts; aliases preserve canonical profile links while references migrate atomically. These arrays do not yet implement typed, independently evidenced historical relationship edges.

Events have stable occurrence IDs. Timing, lifecycle, publication, participation requirements and source evidence remain distinct. Saves, plans and notices refer to the same occurrence. A source external ID and original recurrence identity are preserved when available; source-specific seed identities prevent a first refresh duplicating an occurrence that an organiser has already moved.

Tables cover identity/settings/memberships; public entities/sources/events; personal saves/follows/plans/steps/journal; claims/submissions/reports; source runs/reviews/audit; outbox/notifications; rate limits and optional mail jobs. JSON payloads hold the richer public domain record while indexed columns support lifecycle, source and ownership queries. Foreign keys protect relational references.

## Changes and review

Canonical event revisions use a monotonic revision comparison so concurrent edits cannot both win. State, audit and change-outbox writes are committed through the database's supported batch semantics. Outbox processing deduplicates saved-event notifications. Organiser cancellation and reviewed editorial overrides are protected from ordinary re-ingestion.

Imported critical timing, venue or participation changes create review items. Existing records are withheld from normal promotion while unresolved where the current workflow can identify the event. Review candidates without an event/institution mapping remain pending; a full mapping editor is not implemented.

## Source refresh

The production fetch boundary is restricted to the reviewed LBC, Quaker and current Ramana origins. Redirects must remain on the same approved HTTPS origin. Responses have timeout and size limits. Per-source leases prevent overlap; run records distinguish accessibility, extraction results and failures.

LBC uses observed dated cards. Quaker/Ramana adapters recognise specific current timetable text and derive a bounded 30-day window. iCalendar and JSON-LD parsers also exist and have controlled tests, but they are not additional live source integrations. Unsupported content does not update occurrence evidence, and failed retrieval never implies cancellation.

`last_success` records successful source retrieval. Event `checkedAt` advances only when that occurrence's evidence is processed. Source document fingerprints and concise per-occurrence evidence are distinct from a blanket claim of organiser confirmation.

## Research and maps

Research ranks published profiles and currently eligible events using keywords. A configured generation request sends the question and selected public excerpts to the research provider. Citation IDs are validated against that retrieved set. This does not automatically prove semantic support for every sentence; no claim-entailment certification is made. Journals and learning plans are excluded from this retrieval path.

The map is a client-only Leaflet map using OpenStreetMap raster tiles, loaded on user action. Known coordinates are grouped into venue markers with gathering counts and synchronised list selection. It needs no map key or WebGL and does not request device location.

## Operational limits

There is no standalone daemon in Workers. Refresh must be invoked by the protected endpoint through a real supported schedule or an administrator action. The current profile is owner-private; opening it to a wider audience requires revisiting bootstrap/service-access assumptions, operational policies and multi-user verification. External keys, a successful build and a configuration flag are not proof of live provider calls, deployment or scheduled operation.
