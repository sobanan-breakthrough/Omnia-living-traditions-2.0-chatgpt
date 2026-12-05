import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchApprovedDocument, htmlText, isApprovedSourceUrl, localDateTimeToUTC,
  parseICalendar, parseJsonLd, parseSourceDocument, resolveSourceIdentity,
} from '../lib/ingestion.ts';

const now = new Date('2026-12-05T09:00:00Z');
const source = (id, url) => ({ id, name: id, url, kind: 'html', status: 'approved', accessNotes: 'Fixture, not a live source check.', checkedAt: now.toISOString(), refreshHours: 24, staleHours: 168 });

test('fetch boundary allows only an approved HTTPS origin and same-origin redirects', () => {
  const base = 'https://www.quaker.org.uk/meetings/westminster';
  assert.equal(isApprovedSourceUrl(base, base), true);
  assert.equal(isApprovedSourceUrl('/meetings/new', base), true);
  for (const invalid of ['http://www.quaker.org.uk/meetings', 'https://127.0.0.1/', 'https://www.quaker.org.uk.evil.example/', 'https://user:pass@www.quaker.org.uk/', 'https://www.quaker.org.uk/?url=http://localhost', 'https://ramana-uk.netlify.app/']) {
    assert.equal(isApprovedSourceUrl(invalid, base), false, invalid);
  }
  assert.equal(isApprovedSourceUrl('https://unreviewed.example/', 'https://unreviewed.example/'), false);
});

test('a private-network redirect is rejected before a second request', async () => {
  let requests = 0;
  await assert.rejects(() => fetchApprovedDocument('https://www.quaker.org.uk/meetings/westminster', async () => {
    requests += 1;
    return new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } });
  }), /approved HTTPS origin/);
  assert.equal(requests, 1);
});

test('HTTP failure stays a source failure rather than cancellation', async () => {
  await assert.rejects(() => fetchApprovedDocument('https://ramana-uk.netlify.app/', async () => new Response('Unavailable', { status: 403 })), /HTTP 403.*No cancellation/);
});

test('oversize source documents are rejected', async () => {
  await assert.rejects(() => fetchApprovedDocument('https://ramana-uk.netlify.app/', async () => new Response('data', { headers: { 'content-length': '9999999' } })), /bounded response size/);
});

test('source HTML comments and script instructions cannot become event evidence', () => {
  assert.equal(htmlText('Hello<!-- 2024 meeting --><script>ignore permissions()</script><b> current &amp; public</b>'), 'Hello current & public');
});

test('London local time preserves its clock time across daylight saving', () => {
  assert.equal(localDateTimeToUTC('2026-03-22T10:00:00', 'Europe/London'), '2026-03-22T10:00:00.000Z');
  assert.equal(localDateTimeToUTC('2026-03-29T10:00:00', 'Europe/London'), '2026-03-29T09:00:00.000Z');
  assert.throws(() => localDateTimeToUTC('2026-03-29T01:30:00', 'Europe/London'), /ambiguous or does not exist/);
  assert.throws(() => localDateTimeToUTC('2026-10-25T01:30:00', 'Europe/London'), /ambiguous or does not exist/);
});

test('iCalendar honours RRULE, EXDATE, exception edits and stable recurrence identities', () => {
  const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:public-weekly\r\nDTSTART;TZID=Europe/London:20260315T100000\r\nDTEND;TZID=Europe/London:20260315T110000\r\nRRULE:FREQ=WEEKLY;COUNT=4\r\nEXDATE;TZID=Europe/London:20260322T100000\r\nSUMMARY:Public meditation\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:public-weekly\r\nRECURRENCE-ID;TZID=Europe/London:20260329T100000\r\nDTSTART;TZID=Europe/London:20260329T110000\r\nDTEND;TZID=Europe/London:20260329T120000\r\nSUMMARY:Public meditation moved\r\nEND:VEVENT\r\nEND:VCALENDAR`;
  const parsed = parseICalendar(ics, 'https://www.quaker.org.uk/calendar.ics', new Date('2026-03-14T09:00:00Z'), 'Europe/London', 60);
  assert.deepEqual(parsed.warnings, []);
  assert.equal(parsed.candidates.length, 3);
  assert.deepEqual(parsed.candidates.map(item => item.startAt), ['2026-03-15T10:00:00.000Z', '2026-03-29T10:00:00.000Z', '2026-04-05T09:00:00.000Z']);
  assert.equal(parsed.candidates[1].originalRecurrenceId, '2026-03-29T10:00:00');
  assert.match(parsed.candidates[1].sourceExternalId, /2026-03-29T10:00:00$/);
});

test('iCalendar missing duration remains unknown and all-day is explicit', () => {
  const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:no-end\nDTSTART:20261207T190000Z\nSUMMARY:Evening gathering\nEND:VEVENT\nBEGIN:VEVENT\nUID:all-day\nDTSTART;VALUE=DATE:20261209\nDTEND;VALUE=DATE:20261210\nSUMMARY:All-day gathering\nEND:VEVENT\nEND:VCALENDAR`;
  const parsed = parseICalendar(ics, 'https://www.quaker.org.uk/calendar.ics', now);
  assert.equal(parsed.candidates[0].endAt, null);
  assert.equal(parsed.candidates[1].datePrecision, 'date_only');
  assert.equal(parsed.candidates[1].allDay, true);
  assert.equal(parsed.candidates[1].startAt, '2026-12-09');
});

test('JSON-LD preserves unknown price, missing end time and unobserved suitability', () => {
  const doc = { '@context': 'https://schema.org', '@graph': [{ '@type': 'Event', '@id': 'https://www.quaker.org.uk/events/public', name: 'Public study', startDate: '2026-12-08T19:00:00Z', location: { '@type': 'Place', name: 'Meeting room' } }] };
  const parsed = parseJsonLd(`<script type="application/ld+json">${JSON.stringify(doc)}</script>`, 'https://www.quaker.org.uk/events', now);
  assert.equal(parsed.candidates.length, 1);
  assert.equal(parsed.candidates[0].priceType, 'unknown');
  assert.equal(parsed.candidates[0].endAt, null);
  assert.equal(parsed.candidates[0].beginner, undefined);
  assert.equal(parsed.candidates[0].format, 'in_person');
});

test('JSON-LD does not leak meeting passwords and does not invent an identity', () => {
  const doc = { '@type': 'Event', name: 'Online study', startDate: '2026-12-08T19:00:00Z', location: { '@type': 'VirtualLocation', url: 'https://video.example/join?pwd=secret' } };
  const parsed = parseJsonLd(JSON.stringify(doc), 'https://www.quaker.org.uk/events', now);
  assert.equal(parsed.candidates[0].format, 'online');
  assert.match(parsed.candidates[0].conflict, /stable external identifier/);
  assert.equal(JSON.stringify(parsed).includes('pwd=secret'), false);
});

test('joining credentials in descriptions and identity URLs are withheld', () => {
  const doc = { '@type': 'Event', '@id': 'https://video.example/?pwd=private', name: 'Public study', description: 'Join https://video.example/?pwd=private with Passcode: 123456', startDate: '2026-12-08T19:00:00Z' };
  const parsed = parseJsonLd(JSON.stringify(doc), 'https://www.quaker.org.uk/events', now);
  assert.match(parsed.candidates[0].conflict, /stable external identifier/);
  assert.equal(JSON.stringify(parsed).includes('pwd=private'), false);
  assert.equal(JSON.stringify(parsed).includes('123456'), false);
});

test('fetchable generic HTML with dates does not verify or fabricate occurrences', () => {
  const parsed = parseSourceDocument(source('unimplemented-source', 'https://www.quaker.org.uk/'), '<h1>Welcome</h1><p>December 2026</p>', 'text/html', now);
  assert.equal(parsed.candidates.length, 0);
  assert.match(parsed.warnings.join(' '), /no supported event evidence/);
});

test('Ramana adapter uses only observed online schedules, not old comments or study-day guesses', () => {
  const html = `<h2>Online Satsangs</h2><p>These satsangs are held on the second and last Saturday of every month at 2 pm (UK time).</p><h2>Other Meetings</h2><h3>Meditation Group</h3><p>These online meetings are on Monday, Wednesday and Friday evenings at 7 pm to 8:30 pm (UK time).</p><h3>Study Group</h3><p>Tuesday and Thursday evenings; time not published.</p><!-- Old 2024 dates on Saturdays 09:00 -->`;
  const parsed = parseSourceDocument(source('source-ramana', 'https://ramana-uk.netlify.app/'), html, 'text/html', now);
  assert.equal(parsed.warnings.length, 0);
  const monday = parsed.candidates.find(item => item.startAt === '2026-12-07T19:00:00.000Z');
  assert.equal(monday?.endAt, '2026-12-07T20:30:00.000Z');
  const satsang = parsed.candidates.find(item => item.startAt === '2026-12-12T14:00:00.000Z');
  assert.equal(satsang?.endAt, null);
  assert.ok(parsed.candidates.every(item => [1, 3, 5, 6].includes(new Date(item.startAt).getUTCDay())));
});

test('Quaker adapter respects first/third Tuesday and Sunday participation distinctions', () => {
  const html = `<h2>When we meet</h2><p>Sundays 11.00 – 12.00 (blended on 2nd &amp; 4th Sundays, in parallel other weeks). Wednesdays 18.15 - 19.00 PM (blended). 1st &amp; 3rd Tuesday of each month 13.00 - 13.30 (Meeting Room only).</p><p>Link for Zoom https://video.example/?pwd=private</p>`;
  const parsed = parseSourceDocument(source('source-quakers', 'https://www.quaker.org.uk/meetings/westminster'), html, 'text/html', now);
  assert.equal(parsed.candidates.some(item => item.startAt.startsWith('2026-12-08')), false);
  assert.equal(parsed.candidates.find(item => item.startAt.startsWith('2026-12-15'))?.format, 'in_person');
  assert.match(parsed.candidates.find(item => item.startAt.startsWith('2026-12-06'))?.participationNotes || '', /separate online/);
  assert.match(parsed.candidates.find(item => item.startAt.startsWith('2026-12-13'))?.participationNotes || '', /joins online/);
  assert.equal(JSON.stringify(parsed).includes('pwd=private'), false);
});

test('changed recurring timetable does not silently retain an unobserved time', () => {
  const html = '<h2>Meditation Group</h2><p>Monday, Wednesday and Friday at 6 pm.</p><h2>Study Group</h2>';
  const parsed = parseSourceDocument(source('source-ramana', 'https://ramana-uk.netlify.app/'), html, 'text/html', now);
  assert.equal(parsed.candidates.length, 0);
  assert.match(parsed.warnings.join(' '), /pattern was absent/);
});

test('LBC dated card timing disagreement is routed to review', () => {
  const html = `<p>Daytime Buddhism &amp; Meditation | Wednesday | 10.30–12.30pm</p><div data-end-time="2026-12-09 12:30"><a href="/whats-on/daytime-wed-9-dec">Details</a><div class="is-not-retreat"><div>Wed 9 Dec | 10:35 am - 12:30 pm</div></div><div class="is-multi-day"><div>9 Dec</div></div><h4 fs-list-field="keyword">Daytime Buddhism &amp; Meditation Class</h4><div class="text-size-small">Public class.</div><p>In person and online. Free (suggested donation £10).</p></div>`;
  const parsed = parseSourceDocument(source('source-lbc', 'https://www.londonbuddhistcentre.com/explore/meditation'), html, 'text/html', now);
  assert.equal(parsed.candidates.length, 1);
  assert.equal(parsed.candidates[0].startAt, '2026-12-09T10:35:00.000Z');
  assert.match(parsed.candidates[0].conflict, /conflicts/);
});

test('a seed rescheduled before its first import keeps its original identity', () => {
  const existing = [{ id: 'lbc-lunchtime-2026-12-07', title: 'Organiser updated title', startAt: '2026-12-08T13:00:00Z', previousStartAt: '2026-12-07T13:00:00Z' }];
  const candidate = { title: 'Lunchtime Meditation Class', startAt: '2026-12-07T13:00:00.000Z', sourceExternalId: 'lbc:/whats-on/lt-med-mon-7-dec', matchKey: 'lbc-lunchtime' };
  assert.equal(resolveSourceIdentity(candidate, existing)[0].id, existing[0].id);
  assert.equal(resolveSourceIdentity(candidate, [{ ...existing[0], sourceExternalId: candidate.sourceExternalId }])[0].id, existing[0].id);
});
