import { z } from 'zod';
import { db, one, id as newId, nowISO, type Binding } from './database';
import { AppError, requireAdmin } from './server';
import type { AppUser, Entity, EntityKind } from './types';

/** A retained old identity resolves to this canonical public profile. */
export type EntityAlias = { id: string; slug: string; kind: EntityKind; targetId: string; createdAt: string };
type EntityRow = { id: string; slug: string; kind: EntityKind; payload: string; publication: string };
const identifier = z.string().trim().min(1).max(160);
const reason = z.string().trim().min(15).max(3000);
const inputSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('admin_entity_withdraw'), id: identifier, reason }).strict(),
  z.object({ action: z.literal('admin_entity_merge'), sourceId: identifier, targetId: identifier, reason }).strict(),
]);

function statement(sql: string, bindings: Binding[] = []): D1PreparedStatement {
  return db().prepare(sql).bind(...bindings);
}
function entityReferences(column: string, entityId: string) {
  return {
    sql: `(json_extract(${column}, '$.institutionId')=? OR ${['traditionIds', 'practiceIds', 'teacherIds'].map(key => `EXISTS(SELECT 1 FROM json_each(${column}, '$.${key}') WHERE value=?)`).join(' OR ')})`,
    bindings: [entityId, entityId, entityId, entityId],
  };
}
function arrayReferences(column: string, keys: string[], entityId: string) {
  return {
    sql: `(${keys.map(key => `EXISTS(SELECT 1 FROM json_each(${column}, '$.${key}') WHERE value=?)`).join(' OR ')})`,
    bindings: keys.map(() => entityId),
  };
}

// JSON changes operate on the current database value inside one transaction.
// This avoids overwriting an unrelated edit made after our initial reads.
function mappedArray(column: string, jsonPath: string, sourceId: string, targetId: string, selfColumn?: string) {
  return {
    sql: `json((SELECT json_group_array(mapped) FROM (SELECT mapped, min(position) AS first_position FROM (SELECT CASE WHEN value=? THEN ? ELSE value END AS mapped, CAST(key AS INTEGER) AS position FROM json_each(${column}, '${jsonPath}')) ${selfColumn ? `WHERE mapped<>${selfColumn}` : ''} GROUP BY mapped ORDER BY first_position)))`,
    bindings: [sourceId, targetId],
  };
}
function mappedEvent(column: string, sourceId: string, targetId: string) {
  const bindings: Binding[] = [sourceId, targetId];
  const fields = [`'$.institutionId', CASE WHEN json_extract(${column}, '$.institutionId')=? THEN ? ELSE json_extract(${column}, '$.institutionId') END`];
  for (const key of ['traditionIds', 'practiceIds', 'teacherIds']) {
    const mapped = mappedArray(column, `$.${key}`, sourceId, targetId);
    fields.push(`'$.${key}', ${mapped.sql}`);
    bindings.push(...mapped.bindings);
  }
  return { sql: `json_set(${column}, ${fields.join(', ')})`, bindings };
}
async function entity(entityId: string): Promise<EntityRow> {
  const found = await one<EntityRow>('SELECT id,slug,kind,payload,publication FROM entities WHERE id=?', entityId);
  if (!found) throw new AppError('The profile was not found.', 404);
  return found;
}

/** Guard failure must abort the whole D1 batch, not leave later statements running. */
function guard(operationId: string, condition: string, bindings: Binding[]) {
  return statement('INSERT INTO app_settings(key,value) SELECT ?, CASE WHEN ' + condition + " THEN 'active' ELSE NULL END", [`editorial-guard:${operationId}`, ...bindings]);
}
async function atomic(statements: D1PreparedStatement[]) {
  try { return await db().batch(statements); }
  catch (error) {
    if (/NOT NULL constraint failed: app_settings\.value/i.test(String(error))) {
      throw new AppError('These profiles or their permissions changed during the action. Reload and review them again.', 409);
    }
    throw error;
  }
}

export async function handleEditorialAction(input: unknown, user: AppUser): Promise<Record<string, unknown>> {
  if (!user) throw new AppError('Sign in to continue.', 401);
  requireAdmin(user);
  const action = inputSchema.parse(input);
  const timestamp = nowISO();
  const operationId = newId();

  if (action.action === 'admin_entity_withdraw') {
    const source = await entity(action.id);
    if (source.publication === 'withdrawn') return { ok: true, id: source.id, alreadyWithdrawn: true, affectedEvents: 0 };
    const references = entityReferences('events.payload', source.id);
    const affected = await one<{ n: number }>(`SELECT count(*) AS n FROM events WHERE publication<>'withdrawn' AND ${references.sql}`, ...references.bindings);
    const guardCondition = 'EXISTS(SELECT 1 FROM entities WHERE id=? AND publication=? AND payload=?)';
    const reviewReferences = entityReferences('events.payload', source.id);
    const statements = [
      guard(operationId, guardCondition, [source.id, source.publication, source.payload]),
      statement("UPDATE entities SET publication='withdrawn',updated_at=? WHERE id=?", [timestamp, source.id]),
      statement(`UPDATE events SET publication='needs_review',protected_state=1,revision=revision+1,updated_at=?,payload=json_set(payload,'$.publicationStatus','needs_review','$.revision',revision+1,'$.updatedAt',?) WHERE publication<>'withdrawn' AND ${references.sql}`, [timestamp, timestamp, ...references.bindings]),
      statement(`INSERT INTO review_items(id,event_id,source_id,kind,payload,status,created_at) SELECT ? || id,id,source_id,'entity_withdrawal',json_object('message',?,'withdrawnEntityId',?,'proposed',json(payload)),'pending',? FROM events WHERE publication='needs_review' AND ${reviewReferences.sql}`, [`entity-withdrawal:${operationId}:`, action.reason, source.id, timestamp, ...reviewReferences.bindings]),
      statement('INSERT INTO audit_log(id,actor_id,action,target_id,details,created_at) VALUES(?,?,?,?,?,?)', [operationId, user.id, 'entity_withdraw', source.id, JSON.stringify({ reason: action.reason, sourceUrl: (JSON.parse(source.payload) as Entity).sourceUrl }), timestamp]),
      statement('DELETE FROM app_settings WHERE key=?', [`editorial-guard:${operationId}`]),
    ];
    const results = await atomic(statements);
    return { ok: true, id: source.id, affectedEvents: results[2]?.meta.changes ?? affected?.n ?? 0 };
  }

  if (action.sourceId === action.targetId) throw new AppError('Choose two different profiles.');
  const [source, target] = await Promise.all([entity(action.sourceId), entity(action.targetId)]);
  if (source.kind !== target.kind) throw new AppError('Only profiles of the same kind can be merged.');
  if (source.publication !== 'published' || target.publication !== 'published') throw new AppError('Both profiles must be published canonical records before merging.', 409);
  if (await one("SELECT key FROM app_settings WHERE key IN (?,?)", `entity-alias:${source.id}`, `entity-alias:${target.id}`)) throw new AppError('Choose the current canonical profiles; an alias cannot be merged again.', 409);

  // Identical member sets guarantee this action does not expand anybody's access.
  const membershipDifference = '(EXISTS(SELECT user_id FROM organisation_memberships WHERE institution_id=? EXCEPT SELECT user_id FROM organisation_memberships WHERE institution_id=?) OR EXISTS(SELECT user_id FROM organisation_memberships WHERE institution_id=? EXCEPT SELECT user_id FROM organisation_memberships WHERE institution_id=?))';
  const membershipBindings = [source.id, target.id, target.id, source.id];
  if (source.kind === 'institution' && (await one<{ different: number }>(`SELECT ${membershipDifference} AS different`, ...membershipBindings))?.different) throw new AppError('Institution membership sets differ. Resolve ownership independently before merging.', 409);

  let condition = 'EXISTS(SELECT 1 FROM entities WHERE id=? AND publication=\'published\' AND payload=?) AND EXISTS(SELECT 1 FROM entities WHERE id=? AND publication=\'published\' AND payload=?) AND NOT EXISTS(SELECT 1 FROM app_settings WHERE key IN (?,?))';
  const guardBindings: Binding[] = [source.id, source.payload, target.id, target.payload, `entity-alias:${source.id}`, `entity-alias:${target.id}`];
  if (source.kind === 'institution') { condition += ` AND NOT ${membershipDifference}`; guardBindings.push(...membershipBindings); }
  const statements: D1PreparedStatement[] = [guard(operationId, condition, guardBindings)];
  for (const table of ['saved_entities', 'follows']) {
    statements.push(statement(`DELETE FROM ${table} WHERE entity_id=? AND user_id IN (SELECT user_id FROM ${table} WHERE entity_id=?)`, [source.id, target.id]));
    statements.push(statement(`UPDATE ${table} SET entity_id=? WHERE entity_id=?`, [target.id, source.id]));
  }
  statements.push(statement('UPDATE plan_steps SET entity_id=? WHERE entity_id=?', [target.id, source.id]));

  const eventPayload = mappedEvent('events.payload', source.id, target.id);
  const eventReferences = entityReferences('events.payload', source.id);
  statements.push(statement(`UPDATE events SET institution_id=CASE WHEN institution_id=? THEN ? ELSE institution_id END,payload=json_set(${eventPayload.sql},'$.revision',revision+1,'$.updatedAt',?),revision=revision+1,protected_state=1,updated_at=? WHERE institution_id=? OR ${eventReferences.sql}`, [source.id, target.id, ...eventPayload.bindings, timestamp, timestamp, source.id, ...eventReferences.bindings]));

  const entityFields: string[] = [];
  const entityBindings: Binding[] = [];
  for (const key of ['relatedIds', 'traditionIds']) {
    const mapped = mappedArray('entities.payload', `$.${key}`, source.id, target.id, 'entities.id');
    entityFields.push(`'$.${key}', ${mapped.sql}`);
    entityBindings.push(...mapped.bindings);
  }
  const profileReferences = arrayReferences('entities.payload', ['relatedIds', 'traditionIds'], source.id);
  statements.push(statement(`UPDATE entities SET payload=json_set(payload,${entityFields.join(', ')}),updated_at=? WHERE ${profileReferences.sql}`, [...entityBindings, timestamp, ...profileReferences.bindings]));

  // Pending submissions/reviews also need canonical references, otherwise a later
  // approval could accidentally reintroduce the withdrawn source identity.
  const submissionPayload = mappedEvent('event_submissions.payload', source.id, target.id);
  const submissionReferences = entityReferences('event_submissions.payload', source.id);
  statements.push(statement(`UPDATE event_submissions SET institution_id=CASE WHEN institution_id=? THEN ? ELSE institution_id END,payload=${submissionPayload.sql} WHERE institution_id=? OR ${submissionReferences.sql}`, [source.id, target.id, ...submissionPayload.bindings, source.id, ...submissionReferences.bindings]));
  for (const child of ['proposed', 'candidate']) {
    statements.push(statement(`UPDATE review_items SET payload=json_set(payload,'$.${child}.institutionId',?) WHERE json_extract(payload,'$.${child}.institutionId')=?`, [target.id, source.id]));
    for (const key of ['traditionIds', 'practiceIds', 'teacherIds']) {
      const mapped = mappedArray('review_items.payload', `$.${child}.${key}`, source.id, target.id);
      statements.push(statement(`UPDATE review_items SET payload=json_set(payload,'$.${child}.${key}',${mapped.sql}) WHERE EXISTS(SELECT 1 FROM json_each(review_items.payload,'$.${child}.${key}') WHERE value=?)`, [...mapped.bindings, source.id]));
    }
  }
  if (source.kind === 'institution') {
    statements.push(statement('DELETE FROM organisation_memberships WHERE institution_id=?', [source.id]));
    statements.push(statement('UPDATE organisation_claims SET institution_id=? WHERE institution_id=?', [target.id, source.id]));
  }

  const alias: EntityAlias = { id: source.id, slug: source.slug, kind: source.kind, targetId: target.id, createdAt: timestamp };
  // Flatten incoming aliases when their canonical target is subsequently merged.
  statements.push(statement("UPDATE app_settings SET value=json_set(value,'$.targetId',?) WHERE key LIKE 'entity-alias:%' AND json_extract(value,'$.targetId')=?", [target.id, source.id]));
  statements.push(statement('INSERT INTO app_settings(key,value) VALUES(?,?)', [`entity-alias:${source.id}`, JSON.stringify(alias)]));
  statements.push(statement("UPDATE entities SET publication='withdrawn',updated_at=? WHERE id=?", [timestamp, source.id]));
  statements.push(statement('INSERT INTO audit_log(id,actor_id,action,target_id,details,created_at) VALUES(?,?,?,?,?,?)', [operationId, user.id, 'entity_merge', target.id, JSON.stringify({ reason: action.reason, sourceId: source.id, targetId: target.id, sourceUrl: (JSON.parse(source.payload) as Entity).sourceUrl, retainedTargetSourceUrl: (JSON.parse(target.payload) as Entity).sourceUrl }), timestamp]));
  statements.push(statement('DELETE FROM app_settings WHERE key=?', [`editorial-guard:${operationId}`]));
  await atomic(statements);
  return { ok: true, sourceId: source.id, targetId: target.id, alias };
}
