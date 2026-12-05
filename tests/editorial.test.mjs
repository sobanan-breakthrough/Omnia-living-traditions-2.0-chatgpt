import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = path.join(root, '.sites-runtime/test-bundles');
await mkdir(directory, { recursive: true });
globalThis.__OMNIA_EDITORIAL_TEST_ENV = {};
const bundlePath = path.join(directory, 'editorial-under-test.mjs');
await build({
  stdin: { contents: "export {handleEditorialAction} from './lib/editorial.ts'; export {ensurePublicSeed,publicData} from './lib/server.ts';", resolveDir: root, loader: 'ts' },
  outfile: bundlePath, bundle: true, platform: 'node', format: 'esm', target: 'node24', logLevel: 'silent',
  plugins: [{
    name: 'test-only-editorial-bindings',
    setup(builder) {
      builder.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: 'environment', namespace: 'test-host' }));
      builder.onResolve({ filter: /^@\/app\/chatgpt-auth$/ }, () => ({ path: 'identity', namespace: 'test-host' }));
      builder.onLoad({ filter: /.*/, namespace: 'test-host' }, ({ path: resolved }) => ({
        contents: resolved === 'environment' ? 'export const env = globalThis.__OMNIA_EDITORIAL_TEST_ENV;' : 'export async function getChatGPTUser() { return null; }', loader: 'js',
      }));
      builder.onResolve({ filter: /^\.\/ingestion$/ }, () => ({ path: './ingestion', external: true }));
    },
  }],
});
const api = await import(pathToFileURL(bundlePath).href);
const migrationDirectory = path.join(root, 'drizzle');
const migrations = await Promise.all((await readdir(migrationDirectory)).filter(name => name.endsWith('.sql')).sort().map(name => readFile(path.join(migrationDirectory, name), 'utf8')));
const now = '2026-12-05T09:06:28.000Z';
const admin = { id: 'editor', email: 'editor@example.invalid', name: 'Editor', role: 'admin' };
const ordinary = { id: 'alice', email: 'alice@example.invalid', name: 'Alice', role: 'user' };
let sqlite;
let beforeBatch;

class Statement {
  constructor(database, sql, bindings = []) { this.database = database; this.sql = sql; this.bindings = bindings; }
  bind(...values) { return new Statement(this.database, this.sql, values); }
  async first(column) { const value = this.database.prepare(this.sql).get(...this.bindings); return value ? (column ? value[column] : { ...value }) : null; }
  async all() { return { success: true, results: this.database.prepare(this.sql).all(...this.bindings).map(value => ({ ...value })), meta: { changes: 0 } }; }
  runSync() {
    const prepared = this.database.prepare(this.sql);
    if (prepared.columns().length) return { success: true, results: prepared.all(...this.bindings), meta: { changes: 0 } };
    const result = prepared.run(...this.bindings);
    return { success: true, results: [], meta: { changes: Number(result.changes) } };
  }
  async run() { return this.runSync(); }
}

beforeEach(async () => {
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON');
  for (const migration of migrations) sqlite.exec(migration);
  beforeBatch = undefined;
  globalThis.__OMNIA_EDITORIAL_TEST_ENV.DB = {
    prepare(sql) { return new Statement(sqlite, sql); },
    async batch(statements) {
      const hook = beforeBatch; beforeBatch = undefined; hook?.();
      sqlite.exec('BEGIN IMMEDIATE');
      try { const results = statements.map(statement => statement.runSync()); sqlite.exec('COMMIT'); return results; }
      catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    },
  };
  await api.ensurePublicSeed();
  for (const user of [admin, ordinary, { ...ordinary, id: 'bob', email: 'bob@example.invalid' }]) {
    sqlite.prepare('INSERT INTO app_users(id,email,name,role,preferences,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run(user.id, user.email, user.name, user.role, '{}', now, now);
  }
});
afterEach(() => sqlite.close());
const row = (sql, ...bindings) => sqlite.prepare(sql).get(...bindings);
const rows = (sql, ...bindings) => sqlite.prepare(sql).all(...bindings).map(value => ({ ...value }));
const entity = id => JSON.parse(row('SELECT payload FROM entities WHERE id=?', id).payload);
const event = id => JSON.parse(row('SELECT payload FROM events WHERE id=?', id).payload);
const merge = (sourceId, targetId, user = admin) => api.handleEditorialAction({ action: 'admin_entity_merge', sourceId, targetId, reason: 'Reviewed the source evidence and confirmed these are duplicate profiles.' }, user);
const withdraw = (id, user = admin) => api.handleEditorialAction({ action: 'admin_entity_withdraw', id, reason: 'The public evidence no longer supports promoting this profile.' }, user);
const withStatus = status => error => error?.status === status;

function cloneEntity(sourceId, targetId) {
  const original = entity(sourceId);
  const copy = { ...original, id: targetId, slug: targetId, name: `Canonical ${original.name}`, sourceUrl: 'https://canonical.example.invalid/evidence', sourceTitle: 'Canonical evidence retained', relatedIds: [], traditionIds: [...original.traditionIds] };
  sqlite.prepare('INSERT INTO entities(id,slug,kind,name,payload,publication,updated_at) VALUES(?,?,?,?,?,?,?)').run(copy.id, copy.slug, copy.kind, copy.name, JSON.stringify(copy), 'published', now);
  return copy;
}
function bookmark(table, userId, entityId) { sqlite.prepare(`INSERT INTO ${table}(id,user_id,entity_id,created_at) VALUES(?,?,?,?)`).run(`${table}:${userId}:${entityId}`, userId, entityId, now); }
function membership(userId, institutionId) { sqlite.prepare('INSERT INTO organisation_memberships(id,user_id,institution_id,created_at) VALUES(?,?,?,?)').run(`membership:${userId}:${institutionId}`, userId, institutionId, now); }
function privatePlan(entityId) {
  sqlite.prepare('INSERT INTO learning_plans(id,user_id,title,description,created_at,updated_at) VALUES(?,?,?,?,?,?)').run('private-plan', ordinary.id, 'Private learning plan', 'A private intention', now, now);
  sqlite.prepare('INSERT INTO plan_steps(id,plan_id,title,type,entity_id,completed,position) VALUES(?,?,?,?,?,?,?)').run('private-step', 'private-plan', 'My original learning note', 'practice', entityId, 1, 2);
}

test('editorial actions enforce admin authority, kind compatibility and canonical published targets', async () => {
  await assert.rejects(withdraw('buddhism', ordinary), withStatus(403));
  await assert.rejects(merge('buddhism', 'vedanta', ordinary), withStatus(403));
  await assert.rejects(merge('buddhism', 'buddhism'), withStatus(400));
  await assert.rejects(merge('buddhism', 'buddhist-meditation'), withStatus(400));
  await assert.rejects(merge('missing', 'buddhism'), withStatus(404));
  await assert.rejects(api.handleEditorialAction({ action: 'admin_entity_withdraw', id: 'buddhism', reason: 'short' }, admin));
  sqlite.prepare("UPDATE entities SET publication='withdrawn' WHERE id=?").run('vedanta');
  await assert.rejects(merge('buddhism', 'vedanta'), withStatus(409));
  assert.equal(row('SELECT publication FROM entities WHERE id=?', 'buddhism').publication, 'published');
  assert.equal(row('SELECT count(*) AS n FROM audit_log').n, 0);
});

test('merging canonicalises public and private references without changing event IDs or evidence', async () => {
  const sourceId = 'buddhist-meditation';
  const targetId = 'canonical-meditation';
  const target = cloneEntity(sourceId, targetId);
  target.relatedIds = [sourceId];
  sqlite.prepare('UPDATE entities SET payload=? WHERE id=?').run(JSON.stringify(target), targetId);
  for (const table of ['saved_entities', 'follows']) {
    bookmark(table, 'alice', sourceId); bookmark(table, 'alice', targetId); bookmark(table, 'bob', sourceId);
  }
  privatePlan(sourceId);
  const eventId = 'lbc-lunchtime-2026-12-07';
  const original = event(eventId);
  const proposed = { ...original, practiceIds: [sourceId, targetId] };
  sqlite.prepare('UPDATE events SET payload=? WHERE id=?').run(JSON.stringify(proposed), eventId);
  sqlite.prepare('INSERT INTO event_submissions(id,user_id,institution_id,payload,status,reason,created_at) VALUES(?,?,?,?,?,?,?)').run('pending-submission', 'alice', proposed.institutionId, JSON.stringify(proposed), 'pending', '', now);
  sqlite.prepare('INSERT INTO review_items(id,event_id,source_id,kind,payload,status,created_at) VALUES(?,?,?,?,?,?,?)').run('pending-patch', eventId, proposed.sourceId, 'source_change', JSON.stringify({ message: 'Preserve this review evidence', proposed: { practiceIds: [sourceId, targetId] } }), 'pending', now);
  const other = entity('london-buddhist-centre'); other.relatedIds.push(sourceId, targetId);
  sqlite.prepare('UPDATE entities SET payload=? WHERE id=?').run(JSON.stringify(other), other.id);
  const result = await merge(sourceId, targetId);
  assert.equal(result.targetId, targetId);
  assert.equal(row('SELECT publication FROM entities WHERE id=?', sourceId).publication, 'withdrawn');
  assert.equal(entity(sourceId).sourceUrl, 'https://www.londonbuddhistcentre.com/explore/meditation');
  assert.equal(entity(targetId).sourceUrl, target.sourceUrl);
  assert.equal(entity(targetId).sourceTitle, target.sourceTitle);
  assert.deepEqual(entity(targetId).relatedIds, [], 'Merge must not create a self edge');
  assert.equal(entity(other.id).relatedIds.filter(id => id === targetId).length, 1);
  assert.ok(!entity(other.id).relatedIds.includes(sourceId));
  for (const table of ['saved_entities', 'follows']) {
    assert.deepEqual(rows(`SELECT user_id,entity_id FROM ${table} ORDER BY user_id`), [{ user_id: 'alice', entity_id: targetId }, { user_id: 'bob', entity_id: targetId }]);
  }
  const step = row('SELECT * FROM plan_steps WHERE id=?', 'private-step');
  assert.equal(step.entity_id, targetId); assert.equal(step.completed, 1); assert.equal(step.title, 'My original learning note'); assert.equal(step.position, 2);
  const updated = event(eventId);
  assert.equal(updated.id, original.id); assert.equal(updated.startAt, original.startAt); assert.equal(updated.status, original.status);
  assert.equal(updated.sourceUrl, original.sourceUrl); assert.equal(updated.sourceId, original.sourceId); assert.deepEqual(updated.practiceIds, [targetId]);
  assert.equal(updated.revision, 1); assert.equal(row('SELECT protected_state FROM events WHERE id=?', eventId).protected_state, 1);
  assert.deepEqual(JSON.parse(row('SELECT payload FROM event_submissions WHERE id=?', 'pending-submission').payload).practiceIds, [targetId]);
  const review = JSON.parse(row('SELECT payload FROM review_items WHERE id=?', 'pending-patch').payload);
  assert.deepEqual(review.proposed, { practiceIds: [targetId] }, 'A partial review patch must not gain null or empty fields');
  assert.equal(review.message, 'Preserve this review evidence');
  const alias = JSON.parse(row('SELECT value FROM app_settings WHERE key=?', `entity-alias:${sourceId}`).value);
  assert.deepEqual({ id: alias.id, slug: alias.slug, kind: alias.kind, targetId: alias.targetId }, { id: sourceId, slug: 'buddhist-meditation', kind: 'practice', targetId });
  assert.equal(row('SELECT count(*) AS n FROM events').n, 16);
  const publicData = await api.publicData();
  assert.ok(!publicData.entities.some(item => item.id === sourceId));
  assert.ok(publicData.entities.some(item => item.id === targetId));
  assert.match(row("SELECT details FROM audit_log WHERE action='entity_merge'").details, /duplicate profiles/);
});

test('institution merges refuse differing ownership and preserve identical memberships without expanding access', async () => {
  const sourceId = 'london-buddhist-centre';
  const targetId = 'canonical-lbc';
  cloneEntity(sourceId, targetId);
  membership('alice', sourceId);
  await assert.rejects(merge(sourceId, targetId), withStatus(409));
  assert.equal(row('SELECT publication FROM entities WHERE id=?', sourceId).publication, 'published');
  assert.equal(event('lbc-lunchtime-2026-12-07').institutionId, sourceId);
  membership('alice', targetId);
  sqlite.prepare('INSERT INTO organisation_claims(id,user_id,institution_id,evidence,status,reason,created_at) VALUES(?,?,?,?,?,?,?)').run('original-claim', 'alice', sourceId, 'Original independent role evidence', 'approved', 'Reviewed', now);
  await merge(sourceId, targetId);
  assert.deepEqual(rows('SELECT user_id,institution_id FROM organisation_memberships'), [{ user_id: 'alice', institution_id: targetId }]);
  assert.equal(row('SELECT institution_id FROM organisation_claims WHERE id=?', 'original-claim').institution_id, targetId);
  assert.equal(row('SELECT institution_id FROM events WHERE id=?', 'lbc-lunchtime-2026-12-07').institution_id, targetId);
  assert.equal(event('lbc-lunchtime-2026-12-07').institutionId, targetId);
  assert.equal(event('lbc-lunchtime-2026-12-07').sourceId, 'source-lbc');
});

test('successive merges flatten old aliases and cannot introduce an alias cycle', async () => {
  cloneEntity('buddhist-meditation', 'canonical-first');
  cloneEntity('buddhist-meditation', 'canonical-final');
  await merge('buddhist-meditation', 'canonical-first');
  await merge('canonical-first', 'canonical-final');
  for (const oldId of ['buddhist-meditation', 'canonical-first']) assert.equal(JSON.parse(row('SELECT value FROM app_settings WHERE key=?', `entity-alias:${oldId}`).value).targetId, 'canonical-final');
  await assert.rejects(merge('canonical-final', 'buddhist-meditation'), withStatus(409));
  assert.equal(event('lbc-lunchtime-2026-12-07').practiceIds[0], 'canonical-final');
  assert.equal(row('SELECT count(*) AS n FROM app_settings WHERE key LIKE ?', 'editorial-guard:%').n, 0);
});

test('withdrawal removes public promotion, preserves private references and never fabricates cancellation', async () => {
  const entityId = 'buddhist-meditation';
  const eventId = 'lbc-lunchtime-2026-12-07';
  bookmark('saved_entities', 'alice', entityId); bookmark('follows', 'alice', entityId); privatePlan(entityId);
  sqlite.prepare('INSERT INTO saved_events(id,user_id,event_id,created_at) VALUES(?,?,?,?)').run('saved-occurrence', 'alice', eventId, now);
  sqlite.prepare('INSERT INTO journal_entries(id,user_id,title,body,event_id,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run('reflection', 'alice', 'My private reflection', 'Preserve my personal experience.', eventId, now, now);
  const before = event(eventId);
  const result = await withdraw(entityId);
  assert.ok(result.affectedEvents > 0);
  assert.equal(row('SELECT publication FROM entities WHERE id=?', entityId).publication, 'withdrawn');
  const held = event(eventId);
  assert.equal(held.publicationStatus, 'needs_review'); assert.equal(held.status, before.status); assert.equal(held.id, before.id); assert.equal(held.startAt, before.startAt); assert.equal(held.checkedAt, before.checkedAt);
  assert.equal(row('SELECT protected_state FROM events WHERE id=?', eventId).protected_state, 1);
  assert.equal(row('SELECT entity_id FROM saved_entities WHERE user_id=?', 'alice').entity_id, entityId);
  assert.equal(row('SELECT entity_id FROM plan_steps WHERE id=?', 'private-step').entity_id, entityId);
  assert.equal(row('SELECT body FROM journal_entries WHERE id=?', 'reflection').body, 'Preserve my personal experience.');
  assert.equal(row('SELECT event_id FROM saved_events WHERE id=?', 'saved-occurrence').event_id, eventId);
  const publicData = await api.publicData();
  assert.ok(!publicData.entities.some(item => item.id === entityId));
  assert.ok(!publicData.events.some(item => item.id === eventId));
  assert.ok(row("SELECT count(*) AS n FROM review_items WHERE kind='entity_withdrawal'").n > 0);
  const repeated = await withdraw(entityId);
  assert.equal(repeated.alreadyWithdrawn, true);
  assert.equal(row("SELECT count(*) AS n FROM audit_log WHERE action='entity_withdraw'").n, 1);
});

test('withdrawal holds direct institution, tradition and teacher references while preserving unrelated events', async () => {
  const teacher = { ...entity('buddhist-meditation'), id: 'test-teacher', slug: 'test-teacher', kind: 'teacher', name: 'Test Teacher', relatedIds: [] };
  sqlite.prepare('INSERT INTO entities(id,slug,kind,name,payload,publication,updated_at) VALUES(?,?,?,?,?,?,?)').run(teacher.id, teacher.slug, teacher.kind, teacher.name, JSON.stringify(teacher), 'published', now);
  const satsang = event('ramana-satsang-2026-12-12');
  satsang.teacherIds = [teacher.id];
  sqlite.prepare('UPDATE events SET payload=? WHERE id=?').run(JSON.stringify(satsang), satsang.id);
  const before = new Map(rows('SELECT id,payload FROM events').map(value => [value.id, JSON.parse(value.payload)]));
  await withdraw(teacher.id);
  assert.equal(event('ramana-satsang-2026-12-12').publicationStatus, 'needs_review');
  assert.equal(event('lbc-lunchtime-2026-12-07').publicationStatus, 'published');
  await withdraw('quakerism');
  assert.equal(event('westminster-sunday-2026-12-06').publicationStatus, 'needs_review');
  await withdraw('inayatiyya-uk');
  assert.equal(event('inayatiyya-monthly-2026-12-06').publicationStatus, 'needs_review');
  for (const record of rows('SELECT id,payload FROM events')) assert.equal(JSON.parse(record.payload).status, before.get(record.id).status);
});

test('a late write failure rolls back every merge or withdrawal mutation', async () => {
  cloneEntity('buddhist-meditation', 'canonical-meditation');
  bookmark('saved_entities', 'alice', 'buddhist-meditation'); privatePlan('buddhist-meditation');
  sqlite.exec("CREATE TRIGGER fail_editorial_audit BEFORE INSERT ON audit_log WHEN NEW.action IN ('entity_merge','entity_withdraw') BEGIN SELECT RAISE(ABORT,'simulated final audit failure'); END;");
  const original = event('lbc-lunchtime-2026-12-07');
  await assert.rejects(merge('buddhist-meditation', 'canonical-meditation'), /simulated final audit failure/);
  assert.equal(row('SELECT publication FROM entities WHERE id=?', 'buddhist-meditation').publication, 'published');
  assert.equal(row('SELECT entity_id FROM saved_entities WHERE user_id=?', 'alice').entity_id, 'buddhist-meditation');
  assert.equal(row('SELECT entity_id FROM plan_steps WHERE id=?', 'private-step').entity_id, 'buddhist-meditation');
  assert.deepEqual(event(original.id), original);
  assert.equal(row('SELECT count(*) AS n FROM app_settings WHERE key LIKE ?', 'entity-alias:%').n, 0);
  await assert.rejects(withdraw('buddhist-meditation'), /simulated final audit failure/);
  assert.deepEqual(event(original.id), original);
  assert.equal(row("SELECT count(*) AS n FROM review_items WHERE kind='entity_withdrawal'").n, 0);
  assert.equal(row('SELECT count(*) AS n FROM app_settings WHERE key LIKE ?', 'editorial-guard:%').n, 0);
});

test('transaction guards reject a concurrent profile or membership change without partial migration', async () => {
  cloneEntity('london-buddhist-centre', 'canonical-lbc');
  beforeBatch = () => { membership('alice', 'london-buddhist-centre'); };
  await assert.rejects(merge('london-buddhist-centre', 'canonical-lbc'), withStatus(409));
  assert.equal(row('SELECT publication FROM entities WHERE id=?', 'london-buddhist-centre').publication, 'published');
  assert.equal(event('lbc-lunchtime-2026-12-07').institutionId, 'london-buddhist-centre');
  beforeBatch = () => { const current = entity('buddhism'); current.summary = 'A concurrent editorial correction'; sqlite.prepare('UPDATE entities SET payload=? WHERE id=?').run(JSON.stringify(current), 'buddhism'); };
  await assert.rejects(withdraw('buddhism'), withStatus(409));
  assert.equal(entity('buddhism').summary, 'A concurrent editorial correction');
  assert.equal(row('SELECT publication FROM entities WHERE id=?', 'buddhism').publication, 'published');
  assert.equal(row('SELECT count(*) AS n FROM audit_log').n, 0);
});
