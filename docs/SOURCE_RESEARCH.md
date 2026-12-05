# Omnia content research — 5 December 2026

## What was delivered

`lib/seed-content.json` contains 24 connected entities, 16 occurrences and six source records. Fifteen occurrences are published; one has a timing conflict and is `needs_review`. The source observations were recorded at `2026-12-05T09:06:28Z`.

This is a manually researched seed dataset. A source being approved for limited metadata checking does not demonstrate that an automated adapter or scheduler is working. All source rows initially have `lastSuccess: null` and `adapter: manual_observation`. Do not change those into integration-success claims without an actual validated run.

## Calendar evidence

### London Buddhist Centre

Official pages:

- https://www.londonbuddhistcentre.com/explore/meditation
- https://www.londonbuddhistcentre.com/explore/buddhism

The current dated cards show:

| Occurrence | Published time, London | Mode | Price/access evidence |
| --- | --- | --- | --- |
| 7 December: lunchtime meditation | 13:00–14:00 | In person | Newcomers; drop-in; suggested donation £10 |
| 7 December: Dharma Night | 19:15–21:30 | Hybrid | Suggested donation £15 |
| 8 December: Tuesday meditation | 19:15–21:30 | In person | Introductory option; drop-in; suggested donation £15 |
| 9 December: daytime Buddhism | 10:35–12:30 | Hybrid | Suggested donation £10; timing conflict below |

The weekly schedule says 10:30 for Wednesday; its dated card says 10:35. The fourth record remains in review. Donations are represented as `priceType: donation`, with no invented mandatory charge. Teacher, language and initiation details remain unknown when absent.

`robots.txt` returned HTTP 200 with a sitemap and no disallow directive. This is not a blanket content licence; use concise factual metadata and attribution.

### Inayatiyya UK

Calendar: https://inayatiyya.org.uk/events/

Detailed supporting pages:

- London classes: https://inayatiyya.org.uk/events/in-person-monday-classes-london-sep-nov-2026/
- Online classes: https://inayatiyya.org.uk/events/monday-online-sufi-classes-sep-dec-2026/
- Kinship: https://inayatiyya.org.uk/events/the-path-of-friendship-kinship-gathering-via-zoom/
- Vigil: https://inayatiyya.org.uk/events/vigil-for-healing-our-relationship-with-nature-by-inayatiyya-healing-uk-via-zoom-196-364/

| Date | Occurrence | London time | Mode |
| --- | --- | --- | --- |
| 6 December | Monthly group | 10:00–11:30 | Online |
| 7 December | Dance and Message class | 18:15–20:00 | In person |
| 7 December | Online Message class | 19:00–20:15 | Online |
| 8 December | Path of Friendship | 19:00–20:30 | Online |
| 14 December | Dance and Message class | 18:15–20:00 | In person |
| 16 December | Reconciliation vigil | 19:00–19:45 | Online |
| 20 December | Gatha group | 10:00–11:30 | Online |

The London class is at Beauchamp Lodge, 2 Warwick Crescent, in the fifth-floor Universel room. Advance registration is explicitly unnecessary; suggested donation £10–£15. The online Monday page offers a £12/£8 donation route and an office-contact route without donating. The Kinship page requires requesting a link. The vigil welcomes any faith or none; its published joining credentials are deliberately not copied into Omnia.

The December monthly group date comes from the calendar; the evergreen detail page confirms the first-Sunday rule. The 14 December online Message class is excluded because a term-end heading conflicts with its timetable. An additional listing had mismatched times and was excluded. Protected coordinator training is excluded.

Direct `robots.txt` retrieval returned HTTP 403. Source status is `research_only`; no automated bypass is authorised.

### Westminster Quakers

Canonical source: https://www.quaker.org.uk/meetings/westminster

The national organisation lists Sundays 11:00–12:00 and Wednesdays 18:15–19:00, with first/third-Tuesday lunchtime meetings. Seed dates 6, 9 and 13 December are generated from that current recurring schedule, not marked individually reconfirmed.

Sunday participation is parallel on the first Sunday and blended on the second; Wednesday is blended. Joining credentials remain on the organiser’s site. Costs and registration requirements remain unknown. The local homepage welcomes newcomers, while its calendar sometimes presents an access-check page; no bypass was attempted.

`https://www.quaker.org.uk/robots.txt` returned HTTP 200 with a comment and no disallow rule. Source approval concerns limited attributed public metadata.

### Ramana Maharshi Foundation UK

Current programme: https://ramana-uk.netlify.app/

This page lists explicit remaining 2026 in-person dates and online schedules. Seed occurrences are Monday 7 December meditation, 19:00–20:30, and Saturday 12 December satsang, 14:00 with no published end. Both are labelled recurring. Users must request joining details.

The page’s terms permit textual reuse unless otherwise stated, while separately restricting reuse of video, audio and printed material. `robots.txt` returned 404. The seed does not reproduce those restricted resources.

The older page at https://www.advaita.org.uk/ramana/ is explicitly last updated 19 March 2020 and contains different venues and schedules. It is excluded as a source of current events.

## Reference-only institutions and source conflicts

### Ramakrishna Vedanta Centre

- Institution: https://vedantauk.org/
- Order and teaching account: https://vedantauk.org/ramakrishna-order
- Address corroboration from the parent organisation: https://belurmath.org/ramakrishna-vedanta-centre-bourne-end-united-kingdom/

Its public site describes spiritual-discussion appointment windows. These are not confirmed booked meetings, so no event dates were fabricated. Source status remains `research_only` until a future programme and access conditions are reviewed.

### Jamyang

- Institution and resident teacher: https://jamyang.co.uk/about/
- Course: https://jamyang.co.uk/courses/discovering-buddhism-self-study/
- Closure evidence: https://jamyang.co.uk/whats-on/week/2026-12-30/
- Additional canonical venue calendar: https://jamyang.co.uk/venue/jamyang-buddhist-centre/

Some indexed December recurrence pages still show classes, while the venue/week pages list centre closure from 30 November 2026 through 3 January 2027. No December in-person events were imported. The institution, public course are retained as reference profiles.

## Knowledge-profile evidence

Descriptions are short attributed paraphrases. Religious interpretations are identified as those of the relevant community; none are presented as scientific proof or certification of spiritual attainment.

| Profiles supported | Official source |
| --- | --- |
| London Buddhist Centre | https://www.londonbuddhistcentre.com/about-us/about-the-lbc |
| Triratna affiliation | https://www.londonbuddhistcentre.com/about-us/live-a-buddhist-life |
| Buddhist meditation and study | The two official LBC calendar/category pages above |
| Inayatiyya’s historical account | https://inayatiyya.org.uk/history-tradition/our-roots/ |
| Kinship as a practice | https://inayatiyya.org.uk/activities-of-the-sufi-order/kinship/ |
| Quaker introductory profile/resource | https://www.quaker.org.uk/faith/introducing-quakers |
| Quaker worship | https://www.quaker.org.uk/communities/quaker-worship |
| Ramana teaching, self-enquiry and linked book | https://www.sriramanateachings.org/happiness_art_being.html |
| Vedanta, Ramakrishna Order and service | https://vedantauk.org/ramakrishna-order |
| Jamyang’s Tibetan Mahayana affiliation | https://jamyang.co.uk/about/ |

## Geographic evidence

Only three approximate map positions were populated. Addresses come from the official institutions; geographic evidence is separate:

| Institution | Latitude | Longitude | Coordinate source |
| --- | --- | --- | --- |
| London Buddhist Centre | 51.52803 | -0.05126 | https://mapcarta.com/N261269886 — identifies OpenStreetMap node 261269886 |
| London Sufi Centre, 2 Warwick Crescent | 51.5208 | -0.1814 | https://gb.britishlistedbuildings.co.uk/101238937-2-warwick-crescent-w2-westbourne-ward/maps — Historic England-derived building record |
| Westminster Quaker Meeting entrance | 51.5108 | -0.1268 | https://britishlistedbuildings.co.uk/101264792-52-53-st-martins-lane-ward — identifies the entrance to the meeting house |

These are approximate orientation markers, not accessible entrances or navigation guarantees. Other coordinates remain absent. Keep map attribution appropriate to the eventual tile and data providers.

## Validation performed

- Unique entity and occurrence IDs.
- All entity links, institution references, tradition/practice/teacher IDs and source references resolve.
- Fixed source dates preserved, with all seeded occurrences after 5 December 2026 midnight UTC.
- End time follows start time when supplied; unspecified end remains null.
- No joining password/token stored in booking URLs.
- One explicit conflicting-time record withheld from publication.
- No arbitrary current-date shifting, synthetic organisations or invented teacher authorisation claims.

The application still needs its own runtime ingestion checks, source-freshness handling and scheduled operation. The dataset is initial evidence, not a substitute for those behaviours.
