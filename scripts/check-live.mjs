import assert from 'node:assert/strict';
import { once } from 'node:events';

// Read-only by default. Service credentials are optional, stay in memory and
// must never be placed in a URL, committed file, log or command-line argument.
const flags = new Set(process.argv.slice(2));
let access = { origin: process.env.OMNIA_BASE_URL, token: process.env.OMNIA_SERVICE_TOKEN };
if (flags.has('--stdin-access')) {
  process.stdout.write('Ready for Site access JSON on stdin (input is hidden).\n');
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  let line = '';
  while (!line.includes('\n')) {
    const [chunk] = await once(process.stdin, 'data');
    line += chunk;
    if (line.length > 20000) throw new Error('Access input is too large.');
  }
  if (process.stdin.isTTY) process.stdin.setRawMode(false);
  process.stdin.pause();
  access = JSON.parse(line.trim());
}
if (!access.origin) throw new Error('Set OMNIA_BASE_URL, or provide access JSON with --stdin-access.');
const origin = new URL(access.origin).origin;
const parsed = new URL(origin);
assert.ok(parsed.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(parsed.hostname), 'Use HTTPS outside local development.');
const headers = { Accept: 'application/json' };
if (access.token) headers['OAI-Sites-Authorization'] = `Bearer ${access.token}`;

async function request(path, options = {}) {
  const response = await fetch(`${origin}${path}`, { ...options, headers: { ...headers, ...options.headers }, redirect: 'error', signal: AbortSignal.timeout(55000) });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}; no response body logged.`);
  return response.json();
}

const health = await request('/api/health');
assert.equal(health.status, 'ok', 'Health endpoint must reach the actual database.');
const initial = await request('/api/bootstrap');
assert.equal(initial.capabilities.mode, 'real');
assert.ok(initial.entities.length > 0 && initial.sources.length > 0, 'Public seed must exist.');
assert.ok(initial.events.every(event => !event.publicationStatus || event.publicationStatus === 'published'));
const ids = new Set(initial.entities.map(entity => entity.id));
assert.ok(initial.events.every(event => ids.has(event.institutionId)), 'Event institutions must resolve.');
const summary = { origin, healthy: true, entities: initial.entities.length, publishedEvents: initial.events.length, sources: initial.sources.length, authenticated: !!initial.user, capabilities: initial.capabilities };
if (flags.has('--refresh')) {
  const result = await request('/api/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(access.refreshParams || {}) });
  const after = await request('/api/bootstrap');
  summary.refresh = result;
  summary.after = { publishedEvents: after.events.length, lastRefresh: after.meta.lastRefresh, eventIds: after.events.map(event => event.id).sort() };
}
if (flags.has('--repeat-approved')) {
  const expected = initial.events.map(event => event.id).sort();
  summary.repeatedImports = [];
  for (const source of initial.sources.filter(source => source.status === 'approved')) {
    const refreshed = await request('/api/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceId: source.id }) });
    const after = await request('/api/bootstrap');
    const actual = after.events.map(event => event.id).sort();
    assert.deepEqual(actual, expected, `Repeated import for ${source.id} changed the published occurrence identities/count.`);
    const result = { sourceId: source.id, stableOccurrences: true, publishedEvents: actual.length, runs: refreshed.runs };
    summary.repeatedImports.push(result);
    process.stdout.write(`${JSON.stringify({ verifiedRepeat: result })}\n`);
  }
}
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
