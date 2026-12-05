import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

// These mocks exist only in the test process. The real server, SQL migrations,
// ownership predicates and action handlers are used without modification.
const root = fileURLToPath(new URL('../', import.meta.url));
const bundleDirectory = path.join(root, '.sites-runtime/test-bundles');
await mkdir(bundleDirectory, { recursive: true });
const bundlePath = path.join(bundleDirectory, 'server-under-test.mjs');
globalThis.__OMNIA_TEST_ENV = {};
globalThis.__OMNIA_TEST_IDENTITY = null;
await build({
  entryPoints: [path.join(root, 'lib/server.ts')], outfile: bundlePath,
  bundle: true, platform: 'node', format: 'esm', target: 'node24', logLevel: 'silent',
  plugins: [{
    name: 'test-only-host-bindings',
    setup(builder) {
      builder.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: 'environment', namespace: 'test-host' }));
      builder.onResolve({ filter: /^@\/app\/chatgpt-auth$/ }, () => ({ path: 'identity', namespace: 'test-host' }));
      builder.onLoad({ filter: /.*/, namespace: 'test-host' }, ({ path: resolved }) => ({
        contents: resolved === 'environment'
          ? 'export const env = globalThis.__OMNIA_TEST_ENV;'
          : 'export async function getChatGPTUser() { return globalThis.__OMNIA_TEST_IDENTITY; }',
        loader: 'js',
      }));
      // Source-refresh integration is tested separately; these tests never invoke it.
      builder.onResolve({ filter: /^\.\/ingestion$/ }, () => ({ path: './ingestion', external: true }));
    },
  }],
});
const server = await import(pathToFileURL(bundlePath).href);
const emailBundlePath = path.join(bundleDirectory, 'email-under-test.mjs');
await build({
  entryPoints: [path.join(root, 'lib/email.ts')], outfile: emailBundlePath,
  bundle: true, platform: 'node', format: 'esm', target: 'node24', logLevel: 'silent',
  plugins: [{
    name: 'test-only-email-environment',
    setup(builder) {
      builder.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: 'environment', namespace: 'test-host' }));
      builder.onLoad({ filter: /.*/, namespace: 'test-host' }, () => ({ contents: 'export const env = globalThis.__OMNIA_TEST_ENV;', loader: 'js' }));
    },
  }],
});
const email = await import(pathToFileURL(emailBundlePath).href);
const domain = await import('../lib/domain.ts');
const migrationDirectory = path.join(root, 'drizzle');
const migrations = await Promise.all((await readdir(migrationDirectory)).filter((name) => name.endsWith('.sql')).sort().map((name) => readFile(path.join(migrationDirectory, name), 'utf8')));
const frozenNow = new Date('2026-12-05T09:06:28Z');
const firstEventId = 'lbc-lunchtime-2026-12-07';
let sqlite;

class TestD1Statement {
  constructor(database, sql, bindings = []) {
    this.database = database;
    this.sql = sql;
    this.bindings = bindings;
  }
  bind(...values) { return new TestD1Statement(this.database, this.sql, values); }
  async first(column) {
    const row = this.database.prepare(this.sql).get(...this.bindings);
    if (!row) return null;
    return column ? row[column] : { ...row };
  }
  async all() {
    const results = this.database.prepare(this.sql).all(...this.bindings).map((row) => ({ ...row }));
    return { success: true, results, meta: { changes: 0 } };
  }
  runSync() {
    const statement = this.database.prepare(this.sql);
    if (statement.columns().length) {
      return { success: true, results: statement.all(...this.bindings).map((row) => ({ ...row })), meta: { changes: 0 } };
    }
    const result = statement.run(...this.bindings);
    return { success: true, results: [], meta: { changes: Number(result.changes), last_row_id: Number(result.lastInsertRowid) } };
  }
  async run() { return this.runSync(); }
}

function d1Adapter(database) {
  return {
    prepare(sql) { return new TestD1Statement(database, sql); },
    async batch(statements) {
      database.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map((statement) => statement.runSync());
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

beforeEach(async () => {
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON');
  for (const migration of migrations) sqlite.exec(migration);
  for (const key of Object.keys(globalThis.__OMNIA_TEST_ENV)) delete globalThis.__OMNIA_TEST_ENV[key];
  globalThis.__OMNIA_TEST_ENV.DB = d1Adapter(sqlite);
  globalThis.__OMNIA_TEST_IDENTITY = null;
  await server.ensurePublicSeed();
});

afterEach(() => {
  globalThis.__OMNIA_TEST_IDENTITY = null;
  sqlite.close();
});

async function signIn(id = 'alice', role = 'user') {
  globalThis.__OMNIA_TEST_IDENTITY = { userId: id, email: `${id}@example.invalid`, displayName: id, fullName: id };
  await server.currentUser();
  if (role !== 'user') sqlite.prepare('UPDATE app_users SET role=? WHERE id=?').run(role, id);
  return server.currentUser();
}
const row = (sql, ...values) => sqlite.prepare(sql).get(...values);
const count = (table) => Number(row(`SELECT count(*) AS n FROM ${table}`).n);
const action = (user, input) => server.handleAction(input, user);
const rejectedWith = (status) => (error) => error?.status === status;

test('real migrations seed published content once and keep the conflicting occurrence private', async () => {
  assert.equal(row('PRAGMA foreign_keys').foreign_keys, 1);
  assert.equal(count('events'), 16);
  await server.ensurePublicSeed();
  assert.equal(count('events'), 16);
  const data = await server.publicData();
  assert.equal(data.events.length, 15);
  assert.ok(!data.events.some((event) => event.id === 'lbc-daytime-2026-12-09'));
  assert.equal(await server.eventById('lbc-daytime-2026-12-09'), null);
  assert.equal(row('SELECT publication FROM events WHERE id=?', 'lbc-daytime-2026-12-09').publication, 'needs_review');
  assert.equal(data.events.filter((event) => domain.canDiscover(event, frozenNow)).length, 15);
});

test('bootstrap isolates two users and anonymous visitors across private records', async () => {
  const alice = await signIn('alice');
  await action(alice, { action: 'save_event', eventId: firstEventId, saved: true });
  await action(alice, { action: 'follow_entity', entityId: 'quakerism', followed: true });
  await action(alice, { action: 'plan_create', title: 'Private Alice plan', description: 'Only Alice' });
  await action(alice, { action: 'journal_save', title: 'Alice reflection', body: 'Unique private journal marker zyxqprivatealice' });
  const own = await server.bootstrap();
  assert.equal(own.journal.length, 1);
  assert.equal(own.plans.length, 1);
  assert.deepEqual(own.savedEventIds, [firstEventId]);
  await signIn('bob');
  const other = await server.bootstrap();
  for (const key of ['journal', 'plans', 'savedEventIds', 'followedIds']) assert.deepEqual(other[key], []);
  globalThis.__OMNIA_TEST_IDENTITY = null;
  const anonymous = await server.bootstrap();
  assert.equal(anonymous.user, null);
  for (const key of ['journal', 'plans', 'savedEventIds', 'followedIds']) assert.deepEqual(anonymous[key], []);
  assert.equal((await server.searchPublic('zyxqprivatealice')).results.length, 0);
});

test('a second user cannot edit or delete the first user’s journal by guessing its ID', async () => {
  const alice = await signIn('alice');
  const created = await action(alice, { action: 'journal_save', title: 'Original', body: 'Private reflection body' });
  const bob = await signIn('bob');
  await assert.rejects(action(bob, { action: 'journal_save', id: created.id, title: 'Intrusion', body: 'Changed by another user' }), rejectedWith(404));
  await action(bob, { action: 'journal_delete', id: created.id });
  assert.equal(row('SELECT body FROM journal_entries WHERE id=?', created.id).body, 'Private reflection body');
  await action(alice, { action: 'journal_save', id: created.id, title: 'Revised', body: 'Owner’s updated reflection' });
  assert.equal(row('SELECT title FROM journal_entries WHERE id=?', created.id).title, 'Revised');
  await action(alice, { action: 'journal_delete', id: created.id });
  assert.equal(row('SELECT id FROM journal_entries WHERE id=?', created.id), undefined);
});

test('pending claims grant no permissions and independent approval grants only the claimed institution', async () => {
  const alice = await signIn('alice');
  await action(alice, { action: 'claim_create', institutionId: 'london-buddhist-centre', evidence: 'Test-only evidence provided for an independent manual review.' });
  const claim = row('SELECT * FROM organisation_claims WHERE user_id=?', alice.id);
  assert.equal(claim.status, 'pending');
  await assert.rejects(server.requireInstitution(alice, 'london-buddhist-centre'), rejectedWith(403));
  await assert.rejects(action(alice, { action: 'event_update', id: firstEventId, patch: { status: 'cancelled' } }), rejectedWith(403));
  const admin = await signIn('editor', 'admin');
  await action(admin, { action: 'admin_claim_review', id: claim.id, decision: 'approved', reason: 'The evidence was independently reviewed in this test.' });
  await server.requireInstitution(alice, 'london-buddhist-centre');
  await assert.rejects(server.requireInstitution(alice, 'inayatiyya-uk'), rejectedWith(403));
  assert.equal(count('organisation_memberships'), 1);
  await signIn('alice');
  assert.deepEqual((await server.bootstrap()).memberships, ['london-buddhist-centre']);
});

test('even an administrator cannot approve their own institution claim', async () => {
  const admin = await signIn('editor', 'admin');
  await action(admin, { action: 'claim_create', institutionId: 'westminster-quakers', evidence: 'The claimant must still receive independent review.' });
  const claim = row('SELECT * FROM organisation_claims WHERE user_id=?', admin.id);
  await assert.rejects(action(admin, { action: 'admin_claim_review', id: claim.id, decision: 'approved', reason: 'Attempted self-approval must fail.' }), rejectedWith(403));
  assert.equal(row('SELECT status FROM organisation_claims WHERE id=?', claim.id).status, 'pending');
  assert.equal(count('organisation_memberships'), 0);
});

test('institution edits require an independently approved membership or an administrator', async () => {
  const institutionId = 'london-buddhist-centre';
  const alice = await signIn('alice');
  await action(alice, { action: 'save_entity', entityId: institutionId, saved: true });
  await action(alice, { action: 'claim_create', institutionId, evidence: 'Evidence supplied for independent institution ownership review.' });
  await assert.rejects(action(alice, { action: 'institution_update', id: institutionId, patch: { summary: 'A pending claimant must not edit this institution.' } }), rejectedWith(403));
  const claim = row('SELECT id FROM organisation_claims WHERE user_id=?', alice.id);
  const admin = await signIn('editor', 'admin');
  await action(admin, { action: 'admin_claim_review', id: claim.id, decision: 'approved', reason: 'Institution ownership was independently checked for this test.' });
  const patch = { summary: 'Updated public institution introduction.', description: 'Updated public visitor information for this institution.', address: 'Example visitor entrance, London', website: 'https://www.londonbuddhistcentre.com/' };
  await action(alice, { action: 'institution_update', id: institutionId, patch });
  const updated = (await server.publicData()).entities.find((entity) => entity.id === institutionId);
  for (const [key, value] of Object.entries(patch)) assert.equal(updated[key], value);
  assert.equal(row('SELECT entity_id FROM saved_entities WHERE user_id=?', alice.id).entity_id, institutionId);
  assert.equal((await server.eventById(firstEventId)).institutionId, institutionId);
  const bob = await signIn('bob');
  await assert.rejects(action(bob, { action: 'institution_update', id: institutionId, patch: { summary: 'Unauthorised change' } }), rejectedWith(403));
  await assert.rejects(action(alice, { action: 'institution_update', id: 'westminster-quakers', patch: { summary: 'Unrelated institution change' } }), rejectedWith(403));
  await action(admin, { action: 'institution_update', id: 'westminster-quakers', patch: { summary: 'An administrator reviewed this visitor introduction.' } });
  assert.equal(JSON.parse(row('SELECT payload FROM entities WHERE id=?', 'westminster-quakers').payload).summary, 'An administrator reviewed this visitor introduction.');
});

test('institution edits cannot rewrite identity, source attribution, kind or unrelated profiles', async () => {
  const admin = await signIn('editor', 'admin');
  const institutionId = 'london-buddhist-centre';
  const original = JSON.parse(row('SELECT payload FROM entities WHERE id=?', institutionId).payload);
  const protectedValues = { id: 'hijacked-id', slug: 'hijacked-slug', kind: 'teacher', sourceUrl: 'https://unrelated.example.invalid/', sourceTitle: 'Unverified source replacement', traditionIds: ['quakerism'], relatedIds: [] };
  for (const [key, value] of Object.entries(protectedValues)) {
    // Rejecting unknown fields or stripping them are both safe whitelist policies.
    try {
      await action(admin, { action: 'institution_update', id: institutionId, patch: { [key]: value } });
    } catch (error) {
      assert.ok(error?.status === 400 || error?.name === 'ZodError', `Unexpected error for protected field ${key}: ${error}`);
    }
    const current = JSON.parse(row('SELECT payload FROM entities WHERE id=?', institutionId).payload);
    for (const protectedKey of Object.keys(protectedValues)) assert.deepEqual(current[protectedKey], original[protectedKey], protectedKey);
  }
  for (const website of ['javascript:alert(1)', 'data:text/html,hello', 'https://user:password@example.invalid/']) {
    await assert.rejects(action(admin, { action: 'institution_update', id: institutionId, patch: { website } }));
  }
  await assert.rejects(action(admin, { action: 'institution_update', id: 'buddhist-meditation', patch: { summary: 'Institution permission must not edit a practice.' } }), rejectedWith(404));
  await assert.rejects(action(admin, { action: 'institution_update', id: 'unknown-institution', patch: { summary: 'Missing profile' } }), rejectedWith(404));
  assert.equal(count('entities'), 24);
});

test('administrative actions and authenticated actions enforce their server-side guards', async () => {
  await assert.rejects(server.requireUser(), rejectedWith(401));
  const alice = await signIn('alice');
  assert.throws(() => server.requireAdmin(alice), rejectedWith(403));
  await assert.rejects(action(alice, { action: 'admin_report_resolve', id: 'any-report' }), rejectedWith(403));
  await assert.rejects(action(alice, { action: 'admin_claim_review', id: 'any-claim', decision: 'approved', reason: 'This should be rejected.' }), rejectedWith(403));
  await assert.rejects(action(alice, { action: 'owner_setup' }), rejectedWith(403));
  assert.throws(() => server.assertSameOrigin(new Request('https://omnia.example/api/actions', { method: 'POST', headers: { origin: 'https://other.example' } })), rejectedWith(403));
  assert.doesNotThrow(() => server.assertSameOrigin(new Request('https://omnia.example/api/actions', { method: 'POST', headers: { origin: 'https://omnia.example' } })));
});

test('cancelling a saved occurrence preserves identity and produces exactly one notice despite replay', async () => {
  const alice = await signIn('alice');
  await action(alice, { action: 'save_event', eventId: firstEventId, saved: true });
  await signIn('bob');
  const admin = await signIn('editor', 'admin');
  await action(admin, { action: 'event_update', id: firstEventId, patch: { status: 'cancelled' } });
  const cancelled = await server.eventById(firstEventId);
  assert.equal(cancelled.id, firstEventId);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(domain.canDiscover(cancelled, frozenNow), false);
  assert.equal(row('SELECT event_id FROM saved_events WHERE user_id=?', alice.id).event_id, firstEventId);
  assert.equal(row('SELECT count(*) AS n FROM notifications WHERE user_id=?', alice.id).n, 1);
  assert.equal(row('SELECT count(*) AS n FROM notifications WHERE user_id=?', 'bob').n, 0);
  await server.flushOutbox();
  await action(admin, { action: 'event_update', id: firstEventId, patch: { status: 'cancelled' } });
  await server.flushOutbox();
  assert.equal(row('SELECT count(*) AS n FROM notifications WHERE user_id=?', alice.id).n, 1);
  assert.equal(row('SELECT protected_state FROM events WHERE id=?', firstEventId).protected_state, 1);
  assert.ok(!(await server.searchPublic('lunchtime meditation')).results.some((result) => result.id === firstEventId));
});

test('rescheduling preserves a saved reference, the original time and calendar UID', async () => {
  const alice = await signIn('alice');
  await action(alice, { action: 'save_event', eventId: firstEventId, saved: true });
  const original = await server.eventById(firstEventId);
  const admin = await signIn('editor', 'admin');
  await action(admin, { action: 'event_update', id: firstEventId, patch: { status: 'rescheduled', startAt: '2026-12-08T16:00:00Z', endAt: '2026-12-08T17:00:00Z' } });
  const moved = await server.eventById(firstEventId);
  assert.equal(moved.id, original.id);
  assert.equal(moved.previousStartAt, original.startAt);
  assert.equal(moved.startAt, '2026-12-08T16:00:00Z');
  assert.equal(count('events'), 16);
  assert.match(domain.calendarText(moved, frozenNow), /DTSTART:20261208T160000Z/);
  assert.match(domain.calendarText(moved, frozenNow), new RegExp(`UID:${firstEventId}@omnia`));
  assert.equal(row('SELECT event_id FROM saved_events WHERE user_id=?', alice.id).event_id, firstEventId);
});

test('concurrent revisions cannot both win when timestamps have the same millisecond', async (t) => {
  const alice = await signIn('alice');
  await action(alice, { action: 'save_event', eventId: firstEventId, saved: true });
  const admin = await signIn('editor', 'admin');
  t.mock.timers.enable({ apis: ['Date'], now: frozenNow });
  sqlite.prepare('UPDATE events SET updated_at=? WHERE id=?').run(frozenNow.toISOString(), firstEventId);
  const original = await server.eventById(firstEventId);
  const attempts = await Promise.allSettled([
    server.commitEventRevision({ ...original, status: 'cancelled' }, admin.id, true),
    server.commitEventRevision({ ...original, status: 'postponed' }, admin.id, true),
  ]);
  assert.equal(attempts.filter((attempt) => attempt.status === 'fulfilled').length, 1, 'A concurrent stale revision must not overwrite the winner');
  const rejected = attempts.find((attempt) => attempt.status === 'rejected');
  assert.equal(rejected?.reason?.status, 409);
  assert.equal(row("SELECT count(*) AS n FROM audit_log WHERE action='event_revision'").n, 1);
  assert.equal(count('change_outbox'), 1);
  assert.equal(row('SELECT count(*) AS n FROM notifications WHERE user_id=?', alice.id).n, 1);
});

test('plan updates validate referenced records before replacing existing steps and enforce ownership', async () => {
  const alice = await signIn('alice');
  const created = await action(alice, { action: 'plan_create', title: 'A real learning plan' });
  await action(alice, { action: 'plan_update', id: created.id, steps: [{ id: 'first', title: 'Attend', type: 'event', referenceId: firstEventId, completed: false }] });
  await assert.rejects(action(alice, { action: 'plan_update', id: created.id, title: 'Must roll back', steps: [{ id: 'bad', title: 'Missing event', type: 'event', referenceId: 'does-not-exist', completed: false }] }), rejectedWith(404));
  assert.equal(row('SELECT title FROM learning_plans WHERE id=?', created.id).title, 'A real learning plan');
  assert.equal(row('SELECT event_id FROM plan_steps WHERE plan_id=?', created.id).event_id, firstEventId);
  await assert.rejects(action(alice, { action: 'plan_update', id: created.id, steps: [{ id: 'bad-kind', title: 'Wrong kind', type: 'practice', referenceId: 'london-buddhist-centre', completed: false }] }), rejectedWith(404));
  const bob = await signIn('bob');
  await assert.rejects(action(bob, { action: 'plan_update', id: created.id, title: 'Cross-user edit' }), rejectedWith(404));
  await action(bob, { action: 'plan_delete', id: created.id });
  assert.ok(row('SELECT id FROM learning_plans WHERE id=?', created.id));
});

test('event, practice and resource plan steps require a reference; only notes may omit one', async () => {
  const alice = await signIn('alice');
  const created = await action(alice, { action: 'plan_create', title: 'Reference integrity' });
  for (const type of ['event', 'practice', 'resource']) {
    await assert.rejects(action(alice, { action: 'plan_update', id: created.id, steps: [{ id: `missing-${type}`, title: 'Unlinked step', type, completed: false }] }), `${type} step must reject a missing referenceId`);
  }
  await assert.rejects(action(alice, { action: 'plan_update', id: created.id, steps: [{ id: 'unexpected-link', title: 'A note should not silently discard a reference', type: 'note', referenceId: firstEventId, completed: false }] }));
  await action(alice, { action: 'plan_update', id: created.id, steps: [{ id: 'note', title: 'A private reflection prompt', type: 'note', completed: false }] });
  assert.equal(row('SELECT type FROM plan_steps WHERE plan_id=?', created.id).type, 'note');
});

test('unsafe submission URLs are rejected before any organiser event is stored', async () => {
  const alice = await signIn('alice');
  sqlite.prepare('INSERT INTO organisation_memberships(id,user_id,institution_id,created_at) VALUES(?,?,?,?)').run('test-membership', alice.id, 'london-buddhist-centre', frozenNow.toISOString());
  const original = await server.eventById(firstEventId);
  for (const sourceUrl of ['javascript:alert(1)', 'data:text/html,hello', 'https://user:password@example.invalid/event']) {
    await assert.rejects(action(alice, { action: 'event_submit', event: { ...original, sourceUrl } }), rejectedWith(400));
  }
  await assert.rejects(action(alice, { action: 'event_submit', event: { ...original, startAt: undefined } }));
  assert.equal(count('event_submissions'), 0);
});

test('date-only submissions preserve unknown time and reject impossible dates or fabricated durations', async () => {
  const alice = await signIn('alice');
  sqlite.prepare('INSERT INTO organisation_memberships(id,user_id,institution_id,created_at) VALUES(?,?,?,?)').run('test-membership', alice.id, 'london-buddhist-centre', frozenNow.toISOString());
  const original = await server.eventById(firstEventId);
  for (const patch of [
    { datePrecision: 'date_only', startAt: '2026-02-30', endAt: null },
    { datePrecision: 'date_only', startAt: '2026-13-25', endAt: null },
    { datePrecision: 'date_only', startAt: '2026-12-25T00:00:00Z', endAt: null },
    { datePrecision: 'date_only', startAt: '2026-12-25', endAt: '2026-12-25T23:59:59Z' },
    { datePrecision: 'datetime', startAt: '2026-12-25T13:00:00', endAt: null },
    { timezone: 'Mars/Omnia' },
  ]) await assert.rejects(action(alice, { action: 'event_submit', event: { ...original, ...patch } }));
  assert.equal(count('event_submissions'), 0);
  await action(alice, { action: 'event_submit', event: { ...original, datePrecision: 'date_only', startAt: '2026-12-25', endAt: null } });
  const proposed = JSON.parse(row('SELECT payload FROM event_submissions').payload);
  assert.equal(proposed.startAt, '2026-12-25');
  assert.equal(proposed.endAt, null);
  assert.equal(proposed.datePrecision, 'date_only');
  assert.equal(proposed.publicationStatus, 'needs_review');
  assert.throws(() => domain.calendarText(proposed, frozenNow), /Time is not published/i);
});

test('submitted tradition, practice and teacher relationships must reference the corresponding kind', async () => {
  const alice = await signIn('alice');
  sqlite.prepare('INSERT INTO organisation_memberships(id,user_id,institution_id,created_at) VALUES(?,?,?,?)').run('test-membership', alice.id, 'london-buddhist-centre', frozenNow.toISOString());
  const original = await server.eventById(firstEventId);
  for (const patch of [
    { traditionIds: ['buddhist-meditation'] },
    { practiceIds: ['london-buddhist-centre'] },
    { teacherIds: ['buddhism'] },
  ]) await assert.rejects(action(alice, { action: 'event_submit', event: { ...original, ...patch } }), 'A valid ID of the wrong kind must not create a false relationship');
  assert.equal(count('event_submissions'), 0);
});

test('ordinary account deletion cascades private records while preserving public content and another account', async () => {
  const alice = await signIn('alice');
  await action(alice, { action: 'journal_save', title: 'Private', body: 'Delete this private reflection.' });
  const plan = await action(alice, { action: 'plan_create', title: 'Private plan' });
  await action(alice, { action: 'plan_update', id: plan.id, steps: [{ id: 'note', title: 'Private note', type: 'note', completed: false }] });
  await action(alice, { action: 'save_event', eventId: firstEventId, saved: true });
  await action(alice, { action: 'save_entity', entityId: 'buddhism', saved: true });
  await action(alice, { action: 'follow_entity', entityId: 'quakerism', followed: true });
  await action(alice, { action: 'claim_create', institutionId: 'westminster-quakers', evidence: 'Pending claim should disappear with private account records.' });
  await action(alice, { action: 'report_create', targetId: firstEventId, message: 'A public correction report is retained without its author.' });
  await server.recordAudit(alice.id, 'test_public_audit', firstEventId, 'Public action metadata');
  await signIn('bob');
  const publicCounts = [count('entities'), count('events'), count('sources')];
  await server.deleteUser(alice);
  assert.equal(row('SELECT id FROM app_users WHERE id=?', alice.id), undefined);
  assert.ok(row('SELECT id FROM app_users WHERE id=?', 'bob'));
  for (const table of ['journal_entries', 'learning_plans', 'plan_steps', 'saved_events', 'saved_entities', 'follows', 'organisation_claims']) assert.equal(count(table), 0, table);
  assert.deepEqual([count('entities'), count('events'), count('sources')], publicCounts);
  assert.equal(row('SELECT user_id FROM content_reports').user_id, null);
  assert.equal(row('SELECT actor_id FROM audit_log WHERE action=?', 'test_public_audit').actor_id, null);
});

test('last-admin deletion and unconfigured email remain honest capability boundaries', async () => {
  const alice = await signIn('alice');
  await assert.rejects(action(alice, { action: 'settings_update', emailNotifications: true }), rejectedWith(400));
  const admin = await signIn('editor', 'admin');
  await assert.rejects(server.deleteUser(admin), rejectedWith(409));
  assert.ok(row('SELECT id FROM app_users WHERE id=?', admin.id));
  const state = await server.bootstrap();
  assert.equal(state.capabilities.email, false);
  assert.equal(state.capabilities.ai, false);
  assert.equal(state.capabilities.scheduledRefresh, false);
});

test('unconfigured generated research and email never make outbound requests', async (t) => {
  const outbound = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected outbound request'); });
  const result = await server.research('meditation', true, null);
  assert.equal(result.mode, 'search');
  assert.ok(result.results.length > 0);
  assert.match(result.message, /not configured/i);
  const delivery = await email.queueAndDeliverDigests('https://omnia.example.invalid');
  assert.equal(delivery.configured, false);
  assert.equal(delivery.queued, 0);
  assert.equal(delivery.accepted, 0);
  assert.equal(count('email_jobs'), 0);
  assert.equal(outbound.mock.callCount(), 0);
});

test('configured research sends only public excerpts and rejects invented citation identifiers', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: frozenNow });
  const alice = await signIn('alice');
  await action(alice, { action: 'journal_save', title: 'My meditation journal', body: 'private-journal-secret-qzw981' });
  await action(alice, { action: 'plan_create', title: 'private-plan-secret-zay672', description: 'Meditation learning plan' });
  globalThis.__OMNIA_TEST_ENV.OPENAI_API_KEY = 'test-only-not-a-real-key';
  globalThis.__OMNIA_TEST_ENV.OPENAI_MODEL = 'test-only-model';
  let answer = 'An introduction to meditation is described by this source [S1].';
  const requests = [];
  const outbound = t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) });
    return Response.json({ output: [{ content: [{ type: 'output_text', text: answer }] }] });
  });
  await assert.rejects(server.research('meditation', true, null), rejectedWith(401));
  assert.equal(outbound.mock.callCount(), 0);
  const result = await server.research('meditation', true, alice);
  assert.equal(result.mode, 'ai');
  assert.equal(requests[0].url, 'https://api.openai.com/v1/responses');
  const input = JSON.parse(requests[0].body.input);
  assert.equal(input.question, 'meditation');
  assert.ok(input.sources.length > 0);
  assert.ok(input.sources.every((source) => /^S\d+$/.test(source.citationId) && /^https:\/\//.test(source.url)));
  assert.doesNotMatch(requests[0].body.input, /private-journal-secret|private-plan-secret|alice@example\.invalid/);
  assert.ok(!input.sources.some((source) => source.title === JSON.parse(row('SELECT payload FROM events WHERE id=?', 'lbc-daytime-2026-12-09').payload).title));
  answer = 'An unsupported explanation [S999].';
  const rejected = await server.research('meditation', true, alice);
  assert.equal(rejected.mode, 'search');
  assert.equal(rejected.answer, undefined);
  assert.ok(rejected.results.length > 0);
  assert.match(rejected.message, /citation/i);
});

test('a failed AI connection retains the usable published-source search results', async (t) => {
  const alice = await signIn('alice');
  globalThis.__OMNIA_TEST_ENV.OPENAI_API_KEY = 'test-only-not-a-real-key';
  globalThis.__OMNIA_TEST_ENV.OPENAI_MODEL = 'test-only-model';
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Simulated network failure'); });
  const result = await server.research('meditation', true, alice);
  assert.equal(result.mode, 'search');
  assert.ok(result.results.length > 0);
  assert.equal(result.answer, undefined);
  assert.match(result.message, /unavailable|try again|source results/i);
});

test('source search and digest email preserve a date-only event’s unknown time', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: frozenNow });
  const original = await server.eventById(firstEventId);
  const event = { ...original, title: 'Date-only meditation', datePrecision: 'date_only', startAt: '2026-12-07', endAt: null };
  sqlite.prepare('UPDATE events SET start_at=?,payload=? WHERE id=?').run(event.startAt, JSON.stringify(event), event.id);
  const result = await server.searchPublic('Date-only meditation');
  const excerpt = result.results.find((entry) => entry.id === event.id)?.excerpt;
  assert.ok(excerpt);
  assert.match(excerpt, /time (?:is )?not (?:published|stated)|time unknown/i);
  assert.doesNotMatch(excerpt, /00:00/);
  const html = email.digestHtml([{ ...event, title: '<img src=x onerror=alert(1)>', sourceUrl: 'javascript:alert(1)' }], 'https://omnia.example.invalid');
  assert.match(html, /time (?:is )?not (?:published|stated)|time unknown/i);
  assert.doesNotMatch(html, /00:00|<img|href="javascript:/);
  assert.match(html, /&lt;img/);
});

test('weekly digest honours opt-in, cancels queued opt-outs and does not duplicate accepted mail', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-07T09:00:00Z') });
  globalThis.__OMNIA_TEST_ENV.RESEND_API_KEY = 'test-only-not-a-real-key';
  globalThis.__OMNIA_TEST_ENV.MAIL_FROM = 'Omnia Test <noreply@example.invalid>';
  const alice = await signIn('alice');
  await action(alice, { action: 'save_event', eventId: firstEventId, saved: true });
  await action(alice, { action: 'journal_save', title: 'Private reflection', body: 'private-email-journal-marker-xzy672' });
  await action(alice, { action: 'settings_update', emailNotifications: true, digestEnabled: true });
  const bob = await signIn('bob');
  await action(bob, { action: 'save_event', eventId: firstEventId, saved: true });
  // Simulate a queued job whose recipient opted out before dispatch.
  sqlite.prepare('INSERT INTO email_jobs(id,user_id,kind,status,payload,created_at) VALUES(?,?,?,?,?,?)').run('old-bob-digest', bob.id, 'weekly_digest', 'queued', '{}', new Date().toISOString());
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, options, body: JSON.parse(options.body) });
    return Response.json({ id: 'test-provider-acceptance' }, { status: 202 });
  });
  const first = await email.queueAndDeliverDigests('https://omnia.example.invalid');
  assert.equal(first.queued, 1);
  assert.equal(first.accepted, 1);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://api.resend.com/emails');
  assert.deepEqual(requests[0].body.to, ['alice@example.invalid']);
  assert.match(requests[0].options.headers['Idempotency-Key'], /alice$/);
  assert.doesNotMatch(requests[0].body.html, /private-email-journal-marker/);
  assert.equal(row('SELECT status FROM email_jobs WHERE id=?', 'old-bob-digest').status, 'cancelled');
  assert.equal(row('SELECT status FROM email_jobs WHERE user_id=?', alice.id).status, 'accepted');
  const repeated = await email.queueAndDeliverDigests('https://omnia.example.invalid');
  assert.equal(repeated.queued, 0);
  assert.equal(repeated.accepted, 0);
  assert.equal(requests.length, 1, 'Replayed refresh must not send an accepted digest again');
});
