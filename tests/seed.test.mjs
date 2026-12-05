import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const seed = JSON.parse(await readFile(new URL('../lib/seed-content.json', import.meta.url), 'utf8'));
const entities = new Map(seed.entities.map((entity) => [entity.id, entity]));
const sources = new Map(seed.sources.map((source) => [source.id, source]));
const observedAt = '2026-12-05T09:06:28Z';
const frozenNow = new Date('2026-12-05T09:06:28Z');

function expectPublicUrl(raw, label) {
  const url = new URL(raw);
  assert.equal(url.protocol, 'https:', `${label}: HTTPS required`);
  assert.equal(url.username, '', `${label}: no embedded credentials`);
  assert.equal(url.password, '', `${label}: no embedded credentials`);
  for (const key of url.searchParams.keys()) {
    assert.ok(!/^(?:pwd|password|passcode|token|access_token|secret|api_key|key)$/i.test(key), `${label}: private joining/access token`);
  }
  assert.ok(!/(?:^|\.)zoom\.us$/i.test(url.hostname), `${label}: link to organiser instructions, not copied meeting credentials`);
}

test('seed contains the reviewed connected dataset with unique stable IDs', () => {
  assert.equal(seed.entities.length, 24);
  assert.equal(seed.events.length, 16);
  assert.equal(seed.sources.length, 6);
  assert.equal(entities.size, seed.entities.length);
  assert.equal(sources.size, seed.sources.length);
  assert.equal(new Set(seed.events.map((event) => event.id)).size, seed.events.length);
  assert.equal(seed.entities.filter((entity) => entity.kind === 'institution').length, 6);
  assert.equal(seed.entities.filter((entity) => entity.kind === 'teacher').length, 0);
  assert.ok(seed.entities.filter((entity) => ['tradition', 'lineage', 'practice'].includes(entity.kind)).length >= 10);
});

test('every entity relationship and event reference resolves to the correct kind', () => {
  for (const entity of seed.entities) {
    for (const id of entity.relatedIds) assert.ok(entities.has(id), `${entity.id}: missing related ${id}`);
    for (const id of entity.traditionIds) assert.equal(entities.get(id)?.kind, 'tradition', `${entity.id}: invalid tradition ${id}`);
  }
  for (const event of seed.events) {
    assert.equal(entities.get(event.institutionId)?.kind, 'institution', `${event.id}: invalid institution`);
    assert.ok(sources.has(event.sourceId), `${event.id}: missing source`);
    for (const id of event.traditionIds) assert.equal(entities.get(id)?.kind, 'tradition');
    for (const id of event.practiceIds) assert.equal(entities.get(id)?.kind, 'practice');
    for (const id of event.teacherIds) assert.equal(entities.get(id)?.kind, 'teacher');
  }
});

test('source dates remain the observed December 2026 dates, not shifted demonstration dates', () => {
  const expectedStarts = {
    'lbc-lunchtime-2026-12-07': '2026-12-07T13:00:00Z',
    'lbc-dharma-2026-12-07': '2026-12-07T19:15:00Z',
    'lbc-tuesday-2026-12-08': '2026-12-08T19:15:00Z',
    'lbc-daytime-2026-12-09': '2026-12-09T10:35:00Z',
    'inayatiyya-monthly-2026-12-06': '2026-12-06T10:00:00Z',
    'inayatiyya-london-2026-12-07': '2026-12-07T18:15:00Z',
    'inayatiyya-online-2026-12-07': '2026-12-07T19:00:00Z',
    'inayatiyya-friendship-2026-12-08': '2026-12-08T19:00:00Z',
    'inayatiyya-london-2026-12-14': '2026-12-14T18:15:00Z',
    'inayatiyya-vigil-2026-12-16': '2026-12-16T19:00:00Z',
    'inayatiyya-gatha-2026-12-20': '2026-12-20T10:00:00Z',
    'westminster-sunday-2026-12-06': '2026-12-06T11:00:00Z',
    'westminster-wednesday-2026-12-09': '2026-12-09T18:15:00Z',
    'westminster-sunday-2026-12-13': '2026-12-13T11:00:00Z',
    'ramana-meditation-2026-12-07': '2026-12-07T19:00:00Z',
    'ramana-satsang-2026-12-12': '2026-12-12T14:00:00Z',
  };
  assert.deepEqual(Object.fromEntries(seed.events.map((event) => [event.id, event.startAt])), expectedStarts);
  for (const event of seed.events) {
    assert.equal(event.checkedAt, observedAt);
    assert.equal(event.timezone, 'Europe/London');
    assert.equal(event.datePrecision, 'datetime');
    assert.ok(new Date(event.startAt) > frozenNow, event.id);
    if (event.endAt !== null) assert.ok(new Date(event.endAt) > new Date(event.startAt), event.id);
  }
  assert.equal(seed.events.find((event) => event.id === 'ramana-satsang-2026-12-12').endAt, null);
  for (const source of seed.sources) assert.equal(source.checkedAt, observedAt);
});

test('the conflicting LBC start time is withheld while fifteen eligible occurrences remain', () => {
  const publicOccurrences = seed.events.filter((event) => event.publicationStatus === 'published' && event.status === 'scheduled' && new Date(event.startAt) > frozenNow);
  assert.equal(publicOccurrences.length, 15);
  const disputed = seed.events.find((event) => event.id === 'lbc-daytime-2026-12-09');
  assert.equal(disputed.publicationStatus, 'needs_review');
  assert.match(disputed.participationNotes, /10:35/);
  assert.match(disputed.participationNotes, /10:30/);
  assert.ok(!publicOccurrences.includes(disputed));
  assert.ok(!seed.events.some((event) => event.institutionId === 'jamyang-london'), 'closure-conflicted December events are excluded');
});

test('recurrence evidence stays distinct from dated official listings', () => {
  const recurring = seed.events.filter((event) => event.evidenceBasis === 'recurring_schedule');
  assert.equal(recurring.length, 5);
  assert.ok(recurring.every((event) => ['source-quakers', 'source-ramana'].includes(event.sourceId)));
  assert.ok(seed.events.every((event) => ['dated_official_listing', 'recurring_schedule'].includes(event.evidenceBasis)));
});

test('links are public source or participation pages without meeting credentials', () => {
  for (const entity of seed.entities) {
    expectPublicUrl(entity.sourceUrl, entity.id);
    if (entity.website) expectPublicUrl(entity.website, entity.id);
  }
  for (const event of seed.events) {
    expectPublicUrl(event.sourceUrl, event.id);
    expectPublicUrl(event.bookingUrl, event.id);
  }
  for (const source of seed.sources) expectPublicUrl(source.url, source.id);
  assert.ok(!seed.events.some((event) => event.sourceUrl.includes('advaita.org.uk/ramana')), 'obsolete 2020 schedule excluded');
});

test('unknown participation and prices remain unknown; numeric money uses minor units', () => {
  for (const event of seed.events) {
    for (const key of ['beginner', 'registrationRequired', 'initiationRequired']) {
      assert.ok(event[key] === null || typeof event[key] === 'boolean', `${event.id}: ${key}`);
    }
    assert.ok(event.priceAmount === null || (Number.isInteger(event.priceAmount) && event.priceAmount >= 0), event.id);
    if (event.currency !== null) assert.match(event.currency, /^[A-Z]{3}$/);
    if (event.priceType === 'unknown') assert.equal(event.priceAmount, null);
    if (event.priceType === 'free') assert.equal(event.priceAmount, 0);
    if (event.format === 'online') {
      assert.equal(event.lat, null);
      assert.equal(event.lng, null);
      assert.equal(event.address, '');
    }
  }
  assert.ok(seed.events.filter((event) => event.sourceId === 'source-quakers').every((event) => event.priceType === 'unknown'));
  assert.ok(seed.events.every((event) => event.initiationRequired === null), 'no unsupported initiation inference');
});

test('manual evidence is not falsely represented as successful automated ingestion', () => {
  for (const source of seed.sources) {
    assert.equal(source.adapter, 'manual_observation');
    assert.equal(source.lastSuccess, null);
    assert.equal(source.lastAttempt, null);
  }
  assert.equal(sources.get('source-inayatiyya').status, 'research_only');
  assert.equal(seed.sources.filter((source) => source.status === 'approved').length, 3);
});
