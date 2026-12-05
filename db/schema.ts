import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const settings = sqliteTable('app_settings', { key: text('key').primaryKey(), value: text('value').notNull() });
export const users = sqliteTable('app_users', {
  id: text('id').primaryKey(), email: text('email').notNull(), name: text('name').notNull(),
  role: text('role').notNull().default('user'), preferences: text('preferences').notNull().default('{}'),
  createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
});
export const entities = sqliteTable('entities', {
  id: text('id').primaryKey(), slug: text('slug').notNull().unique(), kind: text('kind').notNull(),
  name: text('name').notNull(), payload: text('payload').notNull(), publication: text('publication').notNull().default('published'),
  updatedAt: text('updated_at').notNull(),
}, t => [index('entities_kind_idx').on(t.kind)]);
export const sources = sqliteTable('sources', {
  id: text('id').primaryKey(), payload: text('payload').notNull(), status: text('status').notNull(),
  lastAttempt: text('last_attempt'), lastSuccess: text('last_success'), lastError: text('last_error'), leaseUntil: text('lease_until'),
});
export const events = sqliteTable('events', {
  id: text('id').primaryKey(), slug: text('slug').notNull().unique(), institutionId: text('institution_id').notNull().references(() => entities.id),
  sourceId: text('source_id').notNull().references(() => sources.id), startAt: text('start_at').notNull(), status: text('status').notNull().default('scheduled'),
  publication: text('publication').notNull().default('published'), payload: text('payload').notNull(), protectedState: integer('protected_state').notNull().default(0), revision: integer('revision').notNull().default(0), updatedAt: text('updated_at').notNull(),
}, t => [index('events_discovery_idx').on(t.publication,t.status,t.startAt), index('events_host_idx').on(t.institutionId)]);
export const savedEvents = sqliteTable('saved_events', {
  id: text('id').primaryKey(), userId: text('user_id').notNull().references(() => users.id,{onDelete:'cascade'}), eventId: text('event_id').notNull().references(() => events.id), createdAt: text('created_at').notNull(),
}, t=>[uniqueIndex('saved_events_unique').on(t.userId,t.eventId)]);
export const savedEntities = sqliteTable('saved_entities', {
  id: text('id').primaryKey(), userId: text('user_id').notNull().references(() => users.id,{onDelete:'cascade'}), entityId: text('entity_id').notNull().references(() => entities.id), createdAt: text('created_at').notNull(),
}, t=>[uniqueIndex('saved_entities_unique').on(t.userId,t.entityId)]);
export const follows = sqliteTable('follows', {
  id: text('id').primaryKey(), userId: text('user_id').notNull().references(() => users.id,{onDelete:'cascade'}), entityId: text('entity_id').notNull().references(() => entities.id), createdAt: text('created_at').notNull(),
}, t=>[uniqueIndex('follows_unique').on(t.userId,t.entityId)]);
export const plans = sqliteTable('learning_plans', {
  id:text('id').primaryKey(), userId:text('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}), title:text('title').notNull(), description:text('description').notNull(), createdAt:text('created_at').notNull(), updatedAt:text('updated_at').notNull(),
}, t=>[index('plans_owner_idx').on(t.userId)]);
export const planSteps = sqliteTable('plan_steps', {
  id:text('id').primaryKey(), planId:text('plan_id').notNull().references(()=>plans.id,{onDelete:'cascade'}), title:text('title').notNull(), type:text('type').notNull(),
  eventId:text('event_id').references(()=>events.id), entityId:text('entity_id').references(()=>entities.id), completed:integer('completed').notNull().default(0), position:integer('position').notNull().default(0),
});
export const journal = sqliteTable('journal_entries', {
  id:text('id').primaryKey(), userId:text('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}), title:text('title').notNull(), body:text('body').notNull(), eventId:text('event_id').references(()=>events.id), createdAt:text('created_at').notNull(), updatedAt:text('updated_at').notNull(),
}, t=>[index('journal_owner_idx').on(t.userId)]);
export const claims = sqliteTable('organisation_claims', {
  id:text('id').primaryKey(), userId:text('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}), institutionId:text('institution_id').notNull().references(()=>entities.id), evidence:text('evidence').notNull(), status:text('status').notNull().default('pending'), reason:text('reason').notNull().default(''), createdAt:text('created_at').notNull(),
});
export const memberships = sqliteTable('organisation_memberships', {
  id:text('id').primaryKey(), userId:text('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}), institutionId:text('institution_id').notNull().references(()=>entities.id), createdAt:text('created_at').notNull(),
}, t=>[uniqueIndex('memberships_unique').on(t.userId,t.institutionId)]);
export const submissions = sqliteTable('event_submissions', {
  id:text('id').primaryKey(), userId:text('user_id').references(()=>users.id,{onDelete:'set null'}), institutionId:text('institution_id').notNull().references(()=>entities.id), payload:text('payload').notNull(), status:text('status').notNull().default('pending'), reason:text('reason').notNull().default(''), createdAt:text('created_at').notNull(),
});
export const reports = sqliteTable('content_reports', {
  id:text('id').primaryKey(), userId:text('user_id').references(()=>users.id,{onDelete:'set null'}), targetId:text('target_id').notNull(), message:text('message').notNull(), status:text('status').notNull().default('open'), createdAt:text('created_at').notNull(),
});
export const outbox = sqliteTable('change_outbox', {
  id:text('id').primaryKey(), eventId:text('event_id').notNull().references(()=>events.id), kind:text('kind').notNull(), payload:text('payload').notNull(), status:text('status').notNull().default('pending'), createdAt:text('created_at').notNull(),
});
export const notifications = sqliteTable('notifications', {
  id:text('id').primaryKey(), userId:text('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}), eventId:text('event_id').references(()=>events.id), changeId:text('change_id'), title:text('title').notNull(), body:text('body').notNull(), read:integer('read').notNull().default(0), createdAt:text('created_at').notNull(),
},t=>[uniqueIndex('notification_change_unique').on(t.userId,t.changeId),index('notifications_owner_idx').on(t.userId)]);
export const runs = sqliteTable('source_runs', {
  id:text('id').primaryKey(), sourceId:text('source_id').notNull().references(()=>sources.id), status:text('status').notNull(), startedAt:text('started_at').notNull(), finishedAt:text('finished_at'), message:text('message').notNull().default(''), changed:integer('changed').notNull().default(0),
});
export const reviewItems = sqliteTable('review_items', {
  id:text('id').primaryKey(), eventId:text('event_id').references(()=>events.id), sourceId:text('source_id').references(()=>sources.id), kind:text('kind').notNull(), payload:text('payload').notNull(), status:text('status').notNull().default('pending'), createdAt:text('created_at').notNull(),
});
export const audit = sqliteTable('audit_log', {
  id:text('id').primaryKey(), actorId:text('actor_id'), action:text('action').notNull(), targetId:text('target_id').notNull(), details:text('details').notNull(), createdAt:text('created_at').notNull(),
});
export const rateLimits = sqliteTable('rate_limits', { key:text('key').primaryKey(), count:integer('count').notNull(), expiresAt:text('expires_at').notNull() });
export const emailJobs = sqliteTable('email_jobs', {
  id:text('id').primaryKey(), userId:text('user_id').notNull().references(()=>users.id,{onDelete:'cascade'}), kind:text('kind').notNull(), status:text('status').notNull(), payload:text('payload').notNull(), createdAt:text('created_at').notNull(),
});
