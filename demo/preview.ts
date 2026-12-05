import catalogue from '../lib/seed-content.json';
import { APP_VERSION, DEFAULT_TIMEZONE } from '../lib/domain';
import type { Bootstrap } from '../lib/types';

const snapshotDate = '2026-12-05T09:06:28Z';
const entities = catalogue.entities as Bootstrap['entities'];
const sources = catalogue.sources as Bootstrap['sources'];
const events = catalogue.events as Bootstrap['events'];

export const preview = {
  now: snapshotDate,
  data: {
    user: null,
    entities,
    events,
    sources,
    savedEventIds: [],
    savedEntityIds: [],
    followedIds: [],
    plans: [],
    journal: [],
    notifications: [],
    claims: [],
    submissions: [],
    memberships: [],
    settings: { timezone: DEFAULT_TIMEZONE, digestEnabled: false, emailNotifications: false },
    capabilities: {
      ai: false, email: false, maps: true, scheduledRefresh: false,
      persistence: 'browser bookmarks', auth: 'unavailable', mode: 'real',
    },
    meta: {
      checkedAt: snapshotDate,
      sourceCount: sources.length,
      eventCount: events.length,
      lastRefresh: null,
      version: APP_VERSION,
    },
  } satisfies Bootstrap,
};
