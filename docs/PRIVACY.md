# Privacy and data boundaries

This is an implementation note, not a legal certification or a completed organisation-specific privacy policy. The service's actual operator details, retention decisions and any public-launch policy require a deliberate operational decision.

## Identity and records

The private Site uses trusted ChatGPT identity supplied by its managed dispatch integration. Omnia stores an app user ID, account email/display name, app role and preferences. It does not collect a second password or delete/reset a ChatGPT account.

Account saves, follows, plans, steps, journal entries and notifications are scoped to the authenticated app user in server queries. They are not public profiles. The app's normal administration UI exposes public-content review data and operational information, not a journal-reading interface. Infrastructure operators with database access are a separate trust boundary; this application does not claim end-to-end encryption.

Guest bookmarks, where the deployment permits guest use, are kept in that browser's local storage. An explicit merge action adds them to account saves. A private Site's outer access gate remains in effect even though the app supports guest logic.

## External processing

Published-source search uses public profiles and eligible events. If the user requests generated research and the provider is configured, the research question and selected public excerpts are sent to that provider. The current research path does not retrieve journals, private plans, saves or follows as model context. Citation identifiers are checked, but generation can still be mistaken.

The selected-venue map connects to OpenStreetMap only when loaded. That provider receives an ordinary external request and the selected venue coordinates. The current app does not collect browser geolocation. Booking/resource links lead to their original external providers.

Optional email digests use the stored recipient address, selected public events and notification preferences. The adapter checks opt-in and current preferences before delivery. No actual provider delivery is implied while configuration or live verification is absent. Recipient-verification and retention assumptions must be confirmed before enabling broader mail use.

## Public contributions and review

Institution profile edits are attributed to an approved representative or administrator. Claims, event submissions and correction reports go to the review workflow. Free-text evidence can contain personal information; collect only what is necessary to review the claim or correction. Do not add private teacher contacts, invitation tokens or spiritual-authority scores to public data.

Source adapters use reviewed official origins and remove joining credentials from extracted metadata/evidence. Source failures remain operational errors rather than fabricated cancellations or new dates.

## Export and deletion

The export endpoint returns the current user's profile/preferences, saves, follows, plans, journal and notifications. It is not a complete administrative export of public contributions, source material or retained audit records.

Deleting an ordinary Omnia profile cascades private records and memberships while preserving published institutional/event records. Retained audit actor references are cleared by the current handler. Reports/submissions associated with public administration can remain as separate records. The last administrator cannot delete their profile until administration is transferred; individual private entries can still be deleted.

ChatGPT identity persists. A later request while signed in can create a fresh empty Omnia profile. Deletion does not erase a ChatGPT account, unrelated platform sessions or provider backups. Do not promise immediate erasure from backups; the actual backup retention and operational deletion process remain to be documented and verified.

The last-institution-manager handover and complete public-contribution retention/export policies remain operational gaps. They must be resolved before presenting deletion as an exhaustive organisation-wide erasure service.

## Security scope

The app applies parameterised database access, server-side ownership/role checks, origin checks for writes, rate limits and bounded approved-source fetching. Controlled tests cover important isolation and mutation boundaries. Those tests do not certify the hosted dispatch boundary, all browser states or complete resistance to malicious model/source content.

Keep private bootstrap/service settings tied to owner-only deployment. Changing audience or hosting outside the supplied dispatch integration requires an explicit security review of those concrete assumptions.
