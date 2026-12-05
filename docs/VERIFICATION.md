# Verification record — 5 December 2026

This record separates controlled tests, browser observations and hosted checks.
It is not a certification of a spiritual community or an exhaustive UK directory.

## Controlled implementation checks

`npm run verify` passed TypeScript and 68 tests after editorial integration:

- 12 shared-domain tests cover discovery, freshness, prices, URLs and calendar semantics.
- 17 ingestion tests cover approved fetching, malicious content, recurrence, DST, identities and source adapters.
- 8 seed tests validate the real researched catalogue and withheld conflict.
- 23 server tests use actual SQLite migrations and a D1 adapter to exercise private ownership, organiser authority, atomic event revisions, source-only research and optional email behaviour.
- 8 editorial tests exercise atomic merges, withdrawal, reference preservation, membership boundaries and rollback after an injected failure.

Provider calls are mocked in controlled tests. No AI answer or email delivery is
claimed as live-tested. Test-only identities are confined to test bundles and
never shipped as production authentication fallbacks.

The first production-target Sites build passed. The full lint run had no errors;
six unused-variable warnings were then corrected, and the targeted application lint rerun passed without warnings. Final release checks are recorded below.

## Browser observations

The managed preview loaded the real D1 seed: 27 profiles, 15 published events,
six sources. The conflicting sixteenth event was not shown in discovery.

Observed through the visible interface:

1. Keyword search for Ramana narrowed discovery to two occurrences.
2. The weekly calendar retained that filter and showed the same two canonical links in the following week.
3. Event detail showed exact dates, source evidence, unknown requirements and public organiser instructions.
4. A device bookmark appeared in Saved discoveries and survived a page reload.
5. Source search for Advaita Vedanta returned three attributed public results and explicitly described AI generation as unconfigured.
6. The map list excluded seven online-only occurrences and retained the eight geographical results.

A development reload initially caught an incomplete JSX edit; the completed
edit passed type checking and the saved route was subsequently reloaded
successfully. The original OpenStreetMap embed required WebGL, which is disabled
in the managed browser. It was replaced with a raster Leaflet map. The browser rendered all three grouped venue markers on actual map tiles, opened a marker popup by keyboard, and updated the selected marker/list relationship through the popup action.

## Checks not yet completed at this checkpoint

- Hosted ChatGPT identity and complete signed-in explorer journey.
- Mobile viewport observation and a formal accessibility audit.

AI generation and email require external credentials. Hosted disaster recovery,
full UK coverage, typed historical relationship evidence and advanced location
filters are separate from the verified behaviours above.

This record describes checks on the original Sites implementation. The public snapshot omits private deployment records and living-person profiles.
