import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ICAL from 'ical.js';
import { isUpcoming, isCurrentEvidence, canDiscover, moneyLabel, safeExternalUrl, calendarText, validTimezone, sourceRefreshDue } from '../lib/domain.ts';

const seed = JSON.parse(await readFile(new URL('../lib/seed-content.json', import.meta.url), 'utf8'));
const base = seed.events.find((event) => event.id === 'lbc-lunchtime-2026-12-07');
const frozenNow = new Date('2026-12-05T09:06:28Z');
const occurrence = (patch = {}) => ({ ...base, ...patch });
const parseEvent = (text) => new ICAL.Component(ICAL.parse(text)).getFirstSubcomponent('vevent');

test('daily source cadence tolerates morning setup and the UK spring clock change without alternating days', () => {
  assert.equal(sourceRefreshDue('2026-12-05T09:27:00Z', 24, new Date('2026-12-06T08:00:00Z')), true);
  assert.equal(sourceRefreshDue('2027-03-27T08:00:00Z', 24, new Date('2027-03-28T07:00:00Z')), true);
  assert.equal(sourceRefreshDue('2026-12-05T09:27:00Z', 24, new Date('2026-12-05T12:00:00Z')), false);
  assert.equal(sourceRefreshDue('2026-12-05T09:00:00Z', 1, new Date('2026-12-05T09:59:59Z')), false);
  assert.equal(sourceRefreshDue(null, 24, new Date('2026-12-05T09:00:00Z')), true);
});

test('discovery excludes cancelled, postponed, withdrawn and review-only records', () => {
  assert.equal(canDiscover(base, frozenNow), true);
  for (const status of ['cancelled', 'postponed']) assert.equal(canDiscover(occurrence({ status }), frozenNow), false);
  for (const publicationStatus of ['needs_review', 'withdrawn']) assert.equal(canDiscover(occurrence({ publicationStatus }), frozenNow), false);
  assert.equal(canDiscover(occurrence({ status: 'rescheduled' }), frozenNow), true);
});

test('ended events are past while a known ongoing event is discoverable', () => {
  assert.equal(isUpcoming(occurrence({ startAt: '2026-12-05T07:00:00Z', endAt: '2026-12-05T08:00:00Z' }), frozenNow), false);
  assert.equal(isUpcoming(occurrence({ startAt: '2026-12-05T08:00:00Z', endAt: '2026-12-05T10:00:00Z' }), frozenNow), true);
  assert.equal(isUpcoming(occurrence({ startAt: '2026-12-05T08:00:00Z', endAt: null }), frozenNow), false);
});

test('stale recurring schedules are excluded without silently cancelling the event', () => {
  const stale = occurrence({ evidenceBasis: 'recurring_schedule', checkedAt: '2026-11-20T09:00:00Z' });
  assert.equal(isCurrentEvidence(stale, frozenNow), false);
  assert.equal(canDiscover(stale, frozenNow), false);
  assert.equal(stale.status, 'scheduled');
  assert.equal(canDiscover({ ...stale, checkedAt: frozenNow.toISOString() }, frozenNow), true);
  assert.equal(canDiscover({ ...stale, evidenceBasis: 'dated_official_listing' }, frozenNow), true);
});

test('unknown cost and voluntary donations do not become free', () => {
  assert.equal(moneyLabel(occurrence({ priceType: 'unknown', priceAmount: null, currency: null })), 'Cost not stated');
  assert.equal(moneyLabel(occurrence({ priceType: 'donation', priceAmount: null, currency: 'GBP' })), 'Donation');
  assert.equal(moneyLabel(occurrence({ priceType: 'free', priceAmount: 0, currency: 'GBP' })), 'Free');
  assert.equal(moneyLabel(occurrence({ priceType: 'fixed', priceAmount: 1500, currency: 'GBP' })), '£15.00');
});

test('fixed prices respect currency minor-unit precision instead of assuming two decimals', () => {
  assert.equal(moneyLabel(occurrence({ priceType: 'fixed', priceAmount: 1500, currency: 'JPY' })), new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'JPY' }).format(1500));
  assert.equal(moneyLabel(occurrence({ priceType: 'fixed', priceAmount: 1500, currency: 'KWD' })), new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'KWD' }).format(1.5));
});

test('external navigation rejects script/data/file schemes, relative URLs and embedded credentials', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,hello', 'file:///etc/passwd', '//example.org/event', '/event', 'https://name:secret@example.org/event', undefined, null]) assert.equal(safeExternalUrl(value), '', String(value));
  assert.equal(safeExternalUrl('https://example.org/event'), 'https://example.org/event');
});

test('calendar downloads reject a date-only event instead of inventing a time', () => {
  assert.throws(() => calendarText(occurrence({ datePrecision: 'date_only', startAt: '2026-12-07' }), frozenNow), /Time is not published/i);
  const withoutEnd = calendarText(occurrence({ endAt: null }), frozenNow);
  assert.ok(!withoutEnd.includes('DTEND:'));
  assert.equal(parseEvent(withoutEnd).getFirstPropertyValue('dtstart').isDate, false);
});

test('calendar exports preserve UTC instants across an explicit London DST offset change', () => {
  const before = occurrence({ startAt: '2026-03-22T11:00:00+00:00', endAt: '2026-03-22T12:00:00+00:00' });
  const after = occurrence({ startAt: '2026-03-29T11:00:00+01:00', endAt: '2026-03-29T12:00:00+01:00' });
  assert.equal(parseEvent(calendarText(before, frozenNow)).getFirstPropertyValue('dtstart').toString(), '2026-03-22T11:00:00Z');
  assert.equal(parseEvent(calendarText(after, frozenNow)).getFirstPropertyValue('dtstart').toString(), '2026-03-29T10:00:00Z');
  assert.equal(parseEvent(calendarText(after, frozenNow)).getFirstPropertyValue('dtend').toString(), '2026-03-29T11:00:00Z');
});

test('cancellation and rescheduling keep the same exported UID and expose current state', () => {
  const initial = parseEvent(calendarText(base, frozenNow));
  const cancelled = parseEvent(calendarText(occurrence({ status: 'cancelled' }), frozenNow));
  const moved = parseEvent(calendarText(occurrence({ status: 'rescheduled', startAt: '2026-12-08T12:00:00Z', endAt: null }), frozenNow));
  assert.equal(cancelled.getFirstPropertyValue('status'), 'CANCELLED');
  assert.equal(cancelled.getFirstPropertyValue('uid'), initial.getFirstPropertyValue('uid'));
  assert.equal(moved.getFirstPropertyValue('uid'), initial.getFirstPropertyValue('uid'));
  assert.match(initial.getFirstPropertyValue('description'), /Downloaded snapshot/);
});

test('calendar escaping and UTF-8 folding preserve text without introducing another event', () => {
  const title = 'Ātma-vicāra, study; reflection\\practice '.repeat(7) + '\r\nBEGIN:VEVENT';
  const event = occurrence({ title, sourceUrl: 'javascript:alert(1)' });
  const text = calendarText(event, frozenNow);
  const calendar = new ICAL.Component(ICAL.parse(text));
  assert.equal(calendar.getAllSubcomponents('vevent').length, 1);
  assert.equal(calendar.getFirstSubcomponent('vevent').getFirstPropertyValue('summary'), title.replace('\r\n', '\n'));
  assert.ok(!text.includes('URL:javascript:'));
  for (const line of text.split('\r\n')) assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `Overlong iCalendar line: ${Buffer.byteLength(line)}`);
});

test('timezone validation accepts IANA zones and rejects invented offsets', () => {
  assert.equal(validTimezone('Europe/London'), true);
  assert.equal(validTimezone('Asia/Colombo'), true);
  assert.equal(validTimezone('Mars/Omnia'), false);
});
