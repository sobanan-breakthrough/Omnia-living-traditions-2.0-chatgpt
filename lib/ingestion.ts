import ICAL from 'ical.js';
import type { Entity, Source, SourceRun, SpiritualEvent } from './types';

// These are reviewed public sources, not a fetch-any-URL service. Expanding this
// boundary requires a source/permission review and a source-specific adapter.
const APPROVED_ORIGINS = new Set([
  'https://www.londonbuddhistcentre.com',
  'https://www.quaker.org.uk',
  'https://ramana-uk.netlify.app',
]);
const SOURCE_INSTITUTIONS: Record<string, string> = {
  'source-lbc': 'london-buddhist-centre',
  'source-quakers': 'westminster-quakers',
  'source-ramana': 'ramana-foundation-uk',
};
const MAX_BYTES = 750_000;
const MAX_CANDIDATES = 80;
const MAX_ITERATIONS = 5_000;
const WINDOW_DAYS = 30;
const FETCH_TIMEOUT_MS = 9_000;
const DAY = 86_400_000;

type Candidate = Partial<SpiritualEvent> & {
  title: string; startAt: string; endAt: string | null; timezone: string;
  datePrecision: SpiritualEvent['datePrecision']; sourceUrl: string;
  sourceExternalId: string; originalRecurrenceId?: string; matchKey?: string;
  sourceEvidence: string; conflict?: string; allDay?: boolean;
};
type Parsed = { candidates: Candidate[]; warnings: string[] };
type StoredEvent = SpiritualEvent & {
  sourceExternalId?: string; originalRecurrenceId?: string; sourceEvidence?: string;
  sourceMatchKey?: string; allDay?: boolean;
};
type EventRow = { id: string; payload: string; protected_state: number; updated_at: string };
type SourceRow = { id: string; payload: string; status: string; last_attempt: string | null; last_success: string | null; last_error: string | null; lease_until: string | null };
type Storage = typeof import('./database');
type IcalTime = InstanceType<typeof ICAL.Time>;

function decode<T>(value: string, fallback: T): T {
  try { return JSON.parse(value) as T; } catch { return fallback; }
}
function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function plain(value: unknown, limit = 600): string {
  return typeof value === 'string' ? redactJoiningSecrets(htmlText(value)).slice(0, limit) : '';
}
function redactJoiningSecrets(value: string): string {
  return value
    .replace(/https?:\/\/\S+/gi, link => /[?&](?:pwd|password|token|secret|auth|access_token|api_key|code)=/i.test(link) ? '[private joining link omitted]' : link)
    .replace(/\b(?:meeting\s+)?(?:password|passcode)\s*[:=]\s*\S+/gi, '[joining credential omitted]');
}
export function htmlText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(x[\da-f]+|\d+);/gi, (_all, code: string) => {
      const n = code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : parseInt(code, 10);
      return Number.isFinite(n) && n <= 0x10ffff && n > 0 ? String.fromCodePoint(n) : ' ';
    })
    .replace(/&(nbsp|amp|lt|gt|quot|apos|ndash|mdash|rsquo);/gi, (_all, key: string) => ({ nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", ndash: '–', mdash: '—', rsquo: '’' })[key.toLowerCase()] || ' ')
    .replace(/\s+/g, ' ').trim();
}
function cleanEvidence(value: string): string {
  // Joining tokens sometimes occur on public pages. Evidence snippets must not
  // copy them into the application or its review/log interfaces.
  return redactJoiningSecrets(value).replace(/https?:\/\/\S+/gi, '[link omitted]').slice(0, 600);
}
function publicUrl(value: unknown, base: string): string {
  try {
    const u = new URL(typeof value === 'string' && value ? value : base, base);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return base;
    if ([...u.searchParams.keys()].some(k => /^(pwd|password|token|secret|auth|access_token|api_key|code)$/i.test(k))) return base;
    return u.href;
  } catch { return base; }
}

export function isApprovedSourceUrl(candidate: string, initialUrl: string): boolean {
  try {
    const initial = new URL(initialUrl);
    const next = new URL(candidate, initial);
    return APPROVED_ORIGINS.has(initial.origin) && next.origin === initial.origin &&
      next.protocol === 'https:' && !next.username && !next.password &&
      !next.hash && ![...next.searchParams.keys()].some(k => /^(url|target|redirect|proxy)$/i.test(k));
  } catch { return false; }
}

export async function fetchApprovedDocument(initialUrl: string, fetcher: typeof fetch = fetch): Promise<{ body: string; url: string; contentType: string }> {
  if (!isApprovedSourceUrl(initialUrl, initialUrl)) throw new Error('This source is outside the reviewed public-source fetch boundary.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    let url = initialUrl;
    for (let redirects = 0; redirects <= 3; redirects += 1) {
      const response = await fetcher(url, {
        redirect: 'manual', signal: controller.signal,
        headers: { Accept: 'text/calendar, application/ld+json, application/json, text/html;q=0.8', 'User-Agent': 'Omnia/0.2 public-event-metadata' },
      });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        await response.body?.cancel();
        if (!location) throw new Error('Source redirected without a destination.');
        const destination = new URL(location, url).href;
        if (!isApprovedSourceUrl(destination, initialUrl)) throw new Error('Source redirect left its approved HTTPS origin.');
        if (redirects === 3) throw new Error('Source exceeded the redirect limit.');
        url = destination;
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`Official source returned HTTP ${response.status}. No cancellation was inferred.`);
      }
      const length = Number(response.headers.get('content-length') || 0);
      if (length > MAX_BYTES) { await response.body?.cancel(); throw new Error('Source exceeded the bounded response size.'); }
      if (!response.body) throw new Error('Source returned no readable document.');
      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > MAX_BYTES) { await reader.cancel(); throw new Error('Source exceeded the bounded response size.'); }
        chunks.push(chunk.value);
      }
      const joined = new Uint8Array(bytes);
      let offset = 0;
      for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.byteLength; }
      return { body: new TextDecoder('utf-8').decode(joined), url, contentType: response.headers.get('content-type') || '' };
    }
    throw new Error('Source redirect could not be resolved.');
  } finally { clearTimeout(timeout); }
}

function localParts(instant: number, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(instant));
  const p = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
}
export function localDateTimeToUTC(local: string, timezone: string): string {
  const normal = local.replace(' ', 'T').replace(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})$/, '$1:00');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(normal)) throw new Error('Source date/time has unsupported precision.');
  const naive = Date.parse(`${normal}Z`);
  if (!Number.isFinite(naive) || new Date(naive).toISOString().slice(0, 19) !== normal) throw new Error('Source date/time is invalid.');
  // Sample both sides of a timezone transition. Validate candidate instants,
  // rejecting ambiguous/non-existent local times rather than guessing a fold.
  const offsets = new Set<number>();
  for (const hours of [-36, -12, 0, 12, 36]) {
    const probe = naive + hours * 3_600_000;
    offsets.add(Date.parse(`${localParts(probe, timezone)}Z`) - probe);
  }
  const matches = [...offsets].map(offset => naive - offset).filter(candidate => localParts(candidate, timezone) === normal);
  if (matches.length !== 1) throw new Error('Source local time is ambiguous or does not exist; editorial review is required.');
  return new Date(matches[0]).toISOString();
}
function dateValue(value: unknown, timezone: string): { at: string; precision: SpiritualEvent['datePrecision'] } | null {
  if (typeof value !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value)) return { at: value, precision: 'date_only' };
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? { at: new Date(parsed).toISOString(), precision: 'datetime' } : null;
  }
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?$/.test(value)) return { at: localDateTimeToUTC(value, timezone), precision: 'datetime' };
  return null;
}
function inWindow(at: string, now: Date, days = WINDOW_DAYS): boolean {
  const stamp = Date.parse(at.length === 10 ? `${at}T12:00:00Z` : at);
  return stamp >= now.getTime() - DAY && stamp < now.getTime() + Math.min(days, 90) * DAY;
}
function normalTitle(value: string): string { return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function sameTime(left: string | null, right: string | null): boolean {
  return left === right || !!(left && right && left.length > 10 && right.length > 10 && Number.isFinite(Date.parse(left)) && Date.parse(left) === Date.parse(right));
}
function matchKey(title: string): string {
  const value = normalTitle(title);
  if (value.includes('lunchtime meditation')) return 'lbc-lunchtime';
  if (value.includes('dharma night')) return 'lbc-dharma';
  if (value.includes('daytime buddhism')) return 'lbc-daytime';
  if (value.includes('tuesday') && value.includes('meditation')) return 'lbc-tuesday';
  if (value.includes('sunday') && value.includes('quaker')) return 'westminster-sunday';
  if (value.includes('wednesday') && value.includes('quaker')) return 'westminster-wednesday';
  if (value.includes('ramana') && value.includes('meditation')) return 'ramana-meditation';
  if (value.includes('ramana') && value.includes('satsang')) return 'ramana-satsang';
  return value;
}

export function parseICalendar(body: string, sourceUrl: string, now = new Date(), defaultTimezone = 'Europe/London', days = WINDOW_DAYS): Parsed {
  const result: Parsed = { candidates: [], warnings: [] };
  const calendar = new ICAL.Component(ICAL.parse(body));
  const timezone = String(calendar.getFirstPropertyValue('x-wr-timezone') || defaultTimezone);
  const components = calendar.name === 'vevent' ? [calendar] : calendar.getAllSubcomponents('vevent');
  const exceptions = components.filter(component => component.hasProperty('recurrence-id'));
  for (const component of components.filter(item => !item.hasProperty('recurrence-id')).slice(0, MAX_CANDIDATES)) {
    try {
      const event = new ICAL.Event(component, { exceptions: exceptions.filter(item => item.getFirstPropertyValue('uid') === component.getFirstPropertyValue('uid')) });
      const uid = plain(event.uid, 400);
      if (!uid || !component.hasProperty('dtstart')) { result.warnings.push('An iCalendar entry lacked UID or DTSTART and requires review.'); continue; }
      const recurrent = event.isRecurring();
      const iterator = event.iterator();
      let iterations = 0;
      while (iterations++ < MAX_ITERATIONS && result.candidates.length < MAX_CANDIDATES) {
        const occurrence = recurrent ? iterator.next() : (iterations === 1 ? event.startDate : null);
        if (!occurrence) break;
        const details = event.getOccurrenceDetails(occurrence);
        const item = details.item;
        const itemComponent = item.component;
        const sourceZone = String(itemComponent.getFirstProperty('dtstart')?.getParameter('tzid') || component.getFirstProperty('dtstart')?.getParameter('tzid') || (details.startDate.zone.tzid === 'UTC' ? 'UTC' : timezone));
        const convert = (time: IcalTime): string => time.isDate ? time.toString().slice(0, 10) : localDateTimeToUTC(time.toString().replace(/Z$/, '').slice(0, 19), time.zone.tzid === 'UTC' ? 'UTC' : sourceZone);
        const startAt = convert(details.startDate);
        if (Date.parse(startAt) > now.getTime() + Math.min(days, 90) * DAY) break;
        if (!inWindow(startAt, now, days)) { if (!recurrent) break; continue; }
        const explicitEnd = itemComponent.hasProperty('dtend') || itemComponent.hasProperty('duration') || component.hasProperty('dtend') || component.hasProperty('duration');
        const endAt = explicitEnd ? convert(details.endDate) : null;
        const title = plain(item.summary || event.summary, 240);
        if (!title) { result.warnings.push('An iCalendar occurrence had no title.'); continue; }
        const location = plain(item.location || event.location, 300);
        const url = publicUrl(itemComponent.getFirstPropertyValue('url') || component.getFirstPropertyValue('url'), sourceUrl);
        const cancelled = String(itemComponent.getFirstPropertyValue('status') || component.getFirstPropertyValue('status') || '').toUpperCase() === 'CANCELLED';
        const recurrenceId = recurrent ? occurrence.toString() : undefined;
        result.candidates.push({
          title, startAt, endAt, timezone: sourceZone, datePrecision: details.startDate.isDate ? 'date_only' : 'datetime',
          allDay: details.startDate.isDate, sourceExternalId: `ical:${uid}${recurrenceId ? `:${recurrenceId}` : ''}`, originalRecurrenceId: recurrenceId,
          description: plain(item.description || event.description, 500), sourceUrl, bookingUrl: url,
          ...(location && !/^https?:/i.test(location) ? { venue: location } : {}),
          status: cancelled ? 'cancelled' : 'scheduled', evidenceBasis: recurrent ? 'recurring_schedule' : 'dated_official_listing',
          sourceEvidence: cleanEvidence(`${title}; UID ${uid}; DTSTART ${details.startDate.toString()}; ${cancelled ? 'STATUS CANCELLED' : ''}`),
        });
        if (!recurrent) break;
      }
      if (iterations >= MAX_ITERATIONS) result.warnings.push('A recurrence exceeded the bounded expansion limit; remaining occurrences were not imported.');
    } catch (error) { result.warnings.push(`iCalendar entry requires review: ${error instanceof Error ? error.message : 'unsupported entry'}`); }
  }
  if (result.candidates.length === MAX_CANDIDATES) result.warnings.push('The bounded occurrence limit was reached.');
  return result;
}

export function parseJsonLd(body: string, sourceUrl: string, now = new Date(), timezone = 'Europe/London'): Parsed {
  const result: Parsed = { candidates: [], warnings: [] };
  const documents: unknown[] = [];
  if (body.trim().startsWith('{') || body.trim().startsWith('[')) {
    try { documents.push(JSON.parse(body)); } catch { result.warnings.push('Source JSON could not be parsed.'); }
  }
  for (const script of body.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { documents.push(JSON.parse(script[1])); } catch { result.warnings.push('A structured-data block was invalid JSON.'); }
  }
  const nodes: Record<string, unknown>[] = [];
  let visited = 0;
  function walk(value: unknown, depth = 0): void {
    if (depth > 10 || visited++ > 1200) return;
    if (Array.isArray(value)) { for (const child of value) walk(child, depth + 1); return; }
    if (!value || typeof value !== 'object') return;
    const obj = record(value);
    const types = Array.isArray(obj['@type']) ? obj['@type'] : [obj['@type']];
    if (types.some(type => typeof type === 'string' && /(?:^|[/#:])[A-Za-z]*Event$/.test(type))) nodes.push(obj);
    for (const [key, child] of Object.entries(obj)) if (key !== '@context' && typeof child === 'object') walk(child, depth + 1);
  }
  for (const document of documents) walk(document);
  for (const obj of nodes.slice(0, MAX_CANDIDATES)) {
    try {
      const start = dateValue(obj.startDate, timezone);
      const title = plain(obj.name, 240);
      if (!start || !title || !inWindow(start.at, now)) continue;
      const end = obj.endDate ? dateValue(obj.endDate, timezone) : null;
      const location = record(Array.isArray(obj.location) ? obj.location[0] : obj.location);
      const locationType = String(location['@type'] || '');
      const mode = String(obj.eventAttendanceMode || '');
      const format = /MixedEventAttendanceMode$/.test(mode) ? 'hybrid' : /OnlineEventAttendanceMode$/.test(mode) || /VirtualLocation$/.test(locationType) ? 'online' : /OfflineEventAttendanceMode$/.test(mode) || /Place$/.test(locationType) ? 'in_person' : undefined;
      const address = typeof location.address === 'string' ? plain(location.address, 500) : Object.values(record(location.address)).filter(v => typeof v === 'string' && !v.startsWith('http')).join(', ').slice(0, 500);
      const offer = record(Array.isArray(obj.offers) ? obj.offers[0] : obj.offers);
      const currency = typeof offer.priceCurrency === 'string' && /^[A-Za-z]{3}$/.test(offer.priceCurrency) ? offer.priceCurrency.toUpperCase() : null;
      const amount = typeof offer.price === 'number' || (typeof offer.price === 'string' && /^\d+(\.\d+)?$/.test(offer.price)) ? Number(offer.price) : null;
      let priceAmount: number | null = null;
      if (amount !== null && amount >= 0 && currency) {
        const precision = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits || 0;
        priceAmount = Math.round(amount * 10 ** precision);
      }
      const free = obj.isAccessibleForFree === true || amount === 0;
      const eventStatus = String(obj.eventStatus || '');
      let external = typeof obj['@id'] === 'string' ? obj['@id'] : typeof obj.identifier === 'string' ? obj.identifier : typeof obj.url === 'string' ? obj.url : '';
      if (/^https?:/i.test(external) && publicUrl(external, sourceUrl) !== external) external = '';
      if (!external) { result.warnings.push(`Structured event “${title}” has no stable identifier; it requires editorial matching.`); }
      const availability = String(offer.availability || '');
      result.candidates.push({
        title, description: plain(obj.description, 500), startAt: start.at, endAt: end?.at || null, timezone, datePrecision: start.precision,
        sourceUrl, sourceExternalId: external ? `jsonld:${external}` : `unresolved:${normalTitle(title)}:${start.at.slice(0, 10)}`,
        bookingUrl: publicUrl(obj.url, sourceUrl), ...(format ? { format } : {}),
        ...(location.name ? { venue: plain(location.name, 300) } : {}), ...(address ? { address } : {}),
        priceType: free ? 'free' : priceAmount !== null ? 'fixed' : 'unknown', priceAmount: free ? 0 : priceAmount, currency,
        status: /EventCancelled$/.test(eventStatus) ? 'cancelled' : /EventPostponed$/.test(eventStatus) ? 'postponed' : /EventRescheduled$/.test(eventStatus) ? 'rescheduled' : 'scheduled',
        bookingStatus: /SoldOut$/.test(availability) ? 'full' : /InStock$/.test(availability) ? 'open' : 'unknown',
        evidenceBasis: 'dated_official_listing', sourceEvidence: cleanEvidence(`${title}; startDate ${String(obj.startDate)}; endDate ${String(obj.endDate || 'not stated')}`),
        ...(!external ? { conflict: 'Structured source lacks a stable external identifier.' } : {}),
      });
    } catch (error) { result.warnings.push(`Structured event requires review: ${error instanceof Error ? error.message : 'unsupported event'}`); }
  }
  return result;
}

function clock12(value: string): string | null {
  const match = value.match(/^(\d{1,2})[:.](\d{2})\s*(am|pm)$/i);
  if (!match) return null;
  const hour = Number(match[1]);
  if (hour < 1 || hour > 12 || Number(match[2]) > 59) return null;
  return `${String((hour % 12) + (match[3].toLowerCase() === 'pm' ? 12 : 0)).padStart(2, '0')}:${match[2]}`;
}
function parseLbc(html: string, sourceUrl: string, now: Date): Parsed {
  const result: Parsed = { candidates: [], warnings: [] };
  const safe = html.replace(/<!--[\s\S]*?-->/g, '');
  const starts = [...safe.matchAll(/<div\b[^>]*\bdata-end-time=["'](\d{4}-\d{2}-\d{2} \d{2}:\d{2})["'][^>]*>/g)];
  for (let i = 0; i < starts.length && result.candidates.length < MAX_CANDIDATES; i += 1) {
    try {
      const card = safe.slice(starts[i].index, starts[i + 1]?.index || safe.length);
      const title = htmlText(card.match(/<h4\b[^>]*fs-list-field=["']keyword["'][^>]*>([\s\S]*?)<\/h4>/i)?.[1] || '');
      const url = card.match(/href=["'](\/whats-on\/[^"']+)["']/i)?.[1];
      const timing = htmlText(card.match(/<div class=["']is-not-retreat["']>([\s\S]*?)<div class=["']is-multi-day/i)?.[1] || '');
      const date = starts[i][1].slice(0, 10);
      const visibleDate = timing.match(/\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/i);
      const clocks = [...timing.matchAll(/\b\d{1,2}[:.]\d{2}\s*(?:am|pm)\b/gi)];
      const startTime = clocks[0] ? clock12(clocks[0][0]) : null;
      if (!title || !url || !visibleDate || !startTime || clocks.length < 2) continue;
      const expectedMonth = new Date(`${date}T12:00:00Z`).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
      if (Number(visibleDate[1]) !== Number(date.slice(8)) || visibleDate[2].toLowerCase() !== expectedMonth.toLowerCase()) continue;
      const startAt = localDateTimeToUTC(`${date}T${startTime}:00`, 'Europe/London');
      const endAt = localDateTimeToUTC(starts[i][1], 'Europe/London');
      if (!inWindow(startAt, now) || endAt <= startAt) continue;
      const content = htmlText(card);
      const format = /in person and online/i.test(content) ? 'hybrid' : /in person/i.test(content) ? 'in_person' : /online/i.test(content) ? 'online' : undefined;
      const description = plain(card.match(/<div class=["']text-size-small["']>([\s\S]*?)<\/div>/i)?.[1] || '', 500);
      const conflict = /daytime buddhism/i.test(title) && startTime !== '10:30' && /Daytime Buddhism[\s\S]{0,90}Wednesday[\s\S]{0,40}10\.30/i.test(htmlText(safe)) ? 'Dated card start time conflicts with the source’s general Wednesday timetable.' : undefined;
      result.candidates.push({
        title, description, startAt, endAt, timezone: 'Europe/London', datePrecision: 'datetime', sourceUrl,
        sourceExternalId: `lbc:${url}`, matchKey: matchKey(title), bookingUrl: publicUrl(url, sourceUrl),
        ...(format ? { format } : {}), ...(format === 'in_person' || format === 'hybrid' ? { venue: 'London Buddhist Centre' } : {}),
        priceType: /suggested donation/i.test(content) ? 'donation' : /\bFree\b/.test(content) ? 'free' : 'unknown',
        beginner: /complete newcomers|learn to meditate from scratch/i.test(content) ? true : null,
        registrationRequired: /just turn up/i.test(content) ? false : null,
        participationNotes: /suggested donation/i.test(content) ? 'Suggested donation. Follow the organiser’s current participation and booking information.' : 'Check the organiser’s current participation information.',
        status: 'scheduled', evidenceBasis: 'dated_official_listing', category: 'Meditation and teaching',
        sourceEvidence: `${title}; dated card ${date}; ${startTime}–${starts[i][1].slice(11)} Europe/London.`, ...(conflict ? { conflict } : {}),
      });
    } catch (error) { result.warnings.push(`A dated LBC card requires review: ${error instanceof Error ? error.message : 'unsupported card'}`); }
  }
  if (!result.candidates.length) result.warnings.push('No complete upcoming dated cards matched the reviewed LBC adapter.');
  return result;
}

function recurringDates(now: Date): string[] {
  const localToday = localParts(now.getTime(), 'Europe/London').slice(0, 10);
  const base = Date.parse(`${localToday}T12:00:00Z`);
  return Array.from({ length: WINDOW_DAYS }, (_value, n) => new Date(base + n * DAY).toISOString().slice(0, 10));
}
function parseReviewedSchedules(source: Source, html: string, now: Date): Parsed {
  const text = htmlText(html);
  const result: Parsed = { candidates: [], warnings: [] };
  const add = (date: string, key: string, title: string, time: string, end: string | null, extras: Partial<Candidate>, evidence: string) => {
    const startAt = localDateTimeToUTC(`${date}T${time}:00`, 'Europe/London');
    if (startAt < now.toISOString()) return;
    result.candidates.push({ title, startAt, endAt: end ? localDateTimeToUTC(`${date}T${end}:00`, 'Europe/London') : null, timezone: 'Europe/London', datePrecision: 'datetime', sourceUrl: source.url, bookingUrl: source.url,
      sourceExternalId: `${key}:${date}`, matchKey: key, originalRecurrenceId: `${date}T${time}`, status: 'scheduled', evidenceBasis: 'recurring_schedule',
      description: 'An occurrence derived from the organiser’s published recurring timetable; this date has not been individually confirmed.',
      participationNotes: 'Recurring timetable. Check the official page before attending; joining details remain with the organiser.',
      sourceEvidence: cleanEvidence(evidence), ...extras });
  };
  if (source.id === 'source-quakers') {
    const section = text.match(/When we meet([\s\S]*?)(?:To hire a room|Contact details|Link for Zoom)/i)?.[1] || '';
    const sunday = /Sundays\s+11[.:]00[\s\S]{0,12}12[.:]00/i.test(section);
    const wednesday = /Wednesdays\s+18[.:]15\s*[-–—]\s*19[.:]00/i.test(section);
    const tuesday = /1st\s*&\s*3rd Tuesday of each month\s+13[.:]00\s*[-–—]\s*13[.:]30/i.test(section);
    for (const date of recurringDates(now)) {
      const d = new Date(`${date}T12:00:00Z`); const weekday = d.getUTCDay(); const nth = Math.floor((d.getUTCDate() - 1) / 7) + 1;
      if (weekday === 0 && sunday) add(date, 'westminster-sunday', 'Sunday Quaker worship', '11:00', '12:00', { format: 'hybrid', venue: 'Westminster Quaker Meeting', category: 'Worship', participationNotes: [2, 4].includes(nth) ? 'Recurring timetable: the second/fourth Sunday joins online and in-person participants. Check the host’s current arrangements.' : 'Recurring timetable: separate online and in-person meetings. Check the host’s current arrangements.' }, 'Sundays 11.00–12.00; blended on second and fourth Sundays, parallel at other times.');
      if (weekday === 3 && wednesday) add(date, 'westminster-wednesday', 'Wednesday Quaker worship', '18:15', '19:00', { format: 'hybrid', venue: 'Westminster Quaker Meeting', category: 'Worship' }, 'Wednesdays 18.15–19.00, blended.');
      if (weekday === 2 && [1, 3].includes(nth) && tuesday) add(date, 'westminster-tuesday', 'Tuesday Quaker worship', '13:00', '13:30', { format: 'in_person', venue: 'Westminster Quaker Meeting', category: 'Worship' }, 'First and third Tuesday of each month 13.00–13.30; meeting room only.');
    }
    if (!sunday || !wednesday || !tuesday) result.warnings.push('One or more reviewed Westminster timetable patterns were absent; those occurrences were not inferred.');
  } else if (source.id === 'source-ramana') {
    const meditation = text.match(/Meditation Group([\s\S]*?)(?:Study Group|Membership|$)/i)?.[1] || '';
    const satsang = text.match(/Online Satsangs([\s\S]*?)(?:Other Meetings|Meditation Group|$)/i)?.[1] || '';
    const meditationMatches = /Monday,?\s+Wednesday\s+and\s+Friday/i.test(meditation) && /7\s*pm\s+to\s+8[:.]30\s*pm\s*\(UK time\)/i.test(meditation);
    const satsangMatches = /second and last Saturday of every month at 2\s*pm\s*\(UK time\)/i.test(satsang);
    for (const date of recurringDates(now)) {
      const d = new Date(`${date}T12:00:00Z`); const day = d.getUTCDay(); const nth = Math.floor((d.getUTCDate() - 1) / 7) + 1;
      const isLast = new Date(d.getTime() + 7 * DAY).getUTCMonth() !== d.getUTCMonth();
      if ([1, 3, 5].includes(day) && meditationMatches) add(date, 'ramana-meditation', 'Ramana online meditation group', '19:00', '20:30', { format: 'online', venue: 'Online · joining details from organiser', category: 'Meditation', registrationRequired: true }, 'Online Meditation Group: Monday, Wednesday and Friday, 7 pm–8:30 pm UK time; email for the link.');
      if (day === 6 && (nth === 2 || isLast) && satsangMatches) add(date, 'ramana-satsang', 'Ramana online satsang', '14:00', null, { format: 'online', venue: 'Online · joining details from organiser', category: 'Satsang', registrationRequired: true }, 'Online satsangs: second and last Saturday, 2 pm UK time; contact the foundation for the link. End time not stated.');
    }
    if (!meditationMatches || !satsangMatches) result.warnings.push('A reviewed Ramana online timetable pattern was absent; no times were inferred for it.');
    // Tuesday/Thursday study times and commented-out old in-person dates are
    // deliberately not interpreted as current timed events.
  }
  return result;
}

export function parseSourceDocument(source: Source, body: string, contentType = '', now = new Date()): Parsed {
  if (source.kind === 'ical' || /text\/calendar/i.test(contentType) || /^\s*BEGIN:VCALENDAR/.test(body)) return parseICalendar(body, source.url, now);
  const structured = parseJsonLd(body, source.url, now);
  if (structured.candidates.length) return structured;
  if (source.id === 'source-lbc') return parseLbc(body, source.url, now);
  if (source.id === 'source-quakers' || source.id === 'source-ramana') return parseReviewedSchedules(source, body, now);
  return { candidates: [], warnings: [...structured.warnings, 'Source fetched successfully, but no supported event evidence was extracted. Existing event checks were not advanced.'] };
}

async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('').slice(0, 28);
}
export function resolveSourceIdentity(candidate: Candidate, events: StoredEvent[]): StoredEvent[] {
  const exact = events.filter(event => event.sourceExternalId === candidate.sourceExternalId);
  if (exact.length) return exact;
  const key = candidate.matchKey || matchKey(candidate.title);
  return events.filter(event => {
    // Curated seed IDs retain the observed occurrence identity even if an
    // organiser changes its title/date before the first automated refresh.
    const seedIdentity = event.id.match(/^(lbc-lunchtime|lbc-dharma|lbc-daytime|lbc-tuesday|westminster-sunday|westminster-wednesday|ramana-meditation|ramana-satsang)-(\d{4}-\d{2}-\d{2})$/);
    const eventKey = event.sourceMatchKey || seedIdentity?.[1] || matchKey(event.title);
    const originalDates = [event.startAt, event.previousStartAt, event.originalRecurrenceId, seedIdentity?.[2]].filter((value): value is string => !!value).map(value => value.slice(0, 10));
    return eventKey === key && originalDates.includes(candidate.startAt.slice(0, 10));
  });
}
async function createReview(storage: Storage, source: Source, candidate: Candidate, eventId: string | null, reason: string, stamp: string): Promise<void> {
  const reviewId = `review-${await digest(JSON.stringify([source.id, eventId, candidate.sourceExternalId, candidate.startAt, candidate.endAt, candidate.status, reason]))}`;
  await storage.execute('INSERT OR IGNORE INTO review_items(id,event_id,source_id,kind,payload,status,created_at) VALUES(?,?,?,?,?,?,?)', reviewId, eventId, source.id, 'source_conflict', JSON.stringify({ reason, candidate, sourceUrl: source.url, observedAt: stamp }), 'pending', stamp);
}

export async function refreshSources(sourceId?: string, actorId?: string): Promise<{ runs: SourceRun[]; message: string }> {
  const { sourceRefreshDue } = await import('./domain');
  const storage = await import('./database');
  const { assertEntity, commitEventRevision, flushOutbox } = await import('./server');
  const rows = sourceId
    ? await storage.query<SourceRow>('SELECT * FROM sources WHERE id=?', sourceId)
    : await storage.query<SourceRow>('SELECT * FROM sources ORDER BY COALESCE(last_attempt,\'\') ASC LIMIT 12');
  const runs: SourceRun[] = [];
  let attempted = 0;
  for (const row of rows) {
    const source = decode<Source | null>(row.payload, null);
    if (!source) continue;
    const startedAt = storage.nowISO();
    const run: SourceRun = { id: storage.id(), sourceId: row.id, status: 'running', startedAt, message: '', changed: 0 };
    const skipReason = row.status !== 'approved' || source.status !== 'approved' ? 'Not approved for automated access; no request was made.'
      : attempted >= 3 ? 'Deferred to a later bounded refresh run.'
      : !actorId && !sourceId && !sourceRefreshDue(row.last_attempt, source.refreshHours) ? 'Source is not due for its next refresh.' : '';
    if (skipReason) {
      run.status = 'skipped'; run.message = skipReason; run.finishedAt = startedAt;
      await storage.execute('INSERT INTO source_runs(id,source_id,status,started_at,finished_at,message,changed) VALUES(?,?,?,?,?,?,?)', run.id, row.id, run.status, startedAt, startedAt, run.message, 0);
      runs.push(run); continue;
    }
    const lease = new Date(Date.now() + 120_000).toISOString();
    const acquired = await storage.execute("UPDATE sources SET lease_until=?,last_attempt=? WHERE id=? AND status='approved' AND (lease_until IS NULL OR lease_until<?)", lease, startedAt, row.id, startedAt);
    if (!acquired.meta.changes) {
      run.status = 'skipped'; run.message = 'Another refresh holds the source lease.'; run.finishedAt = startedAt;
      await storage.execute('INSERT INTO source_runs(id,source_id,status,started_at,finished_at,message,changed) VALUES(?,?,?,?,?,?,?)', run.id, row.id, run.status, startedAt, startedAt, run.message, 0);
      runs.push(run); continue;
    }
    attempted += 1;
    await storage.execute('INSERT INTO source_runs(id,source_id,status,started_at,message,changed) VALUES(?,?,?,?,?,?)', run.id, row.id, run.status, startedAt, '', 0);
    let fetched = false;
    try {
      const document = await fetchApprovedDocument(source.url);
      fetched = true;
      const checkedAt = storage.nowISO();
      // HTTP/source health is not an event verification timestamp.
      await storage.execute('UPDATE sources SET last_success=?,last_error=NULL WHERE id=? AND lease_until=?', checkedAt, row.id, lease);
      const parsed = parseSourceDocument(source, document.body, document.contentType, new Date(checkedAt));
      const eventRows = await storage.query<EventRow>('SELECT id,payload,protected_state,updated_at FROM events WHERE source_id=?', row.id);
      const existing = eventRows.map(event => decode<StoredEvent | null>(event.payload, null)).filter((event): event is StoredEvent => event !== null);
      let institutionId = SOURCE_INSTITUTIONS[row.id] || existing[0]?.institutionId;
      try { institutionId = institutionId ? await assertEntity(institutionId, 'institution') : ''; }
      catch (error) { if (record(error).status !== 404) throw error; institutionId = ''; }
      const institutionRow = institutionId ? await storage.one<{ payload: string }>("SELECT payload FROM entities WHERE id=? AND kind='institution'", institutionId) : null;
      const institution = institutionRow ? decode<Entity | null>(institutionRow.payload, null) : null;
      let verified = 0; let reviews = 0; let protectedCount = 0;
      const seen = new Set<string>();
      const sourceSignatures = new Map<string, string>();
      const conflictingIdentities = new Set<string>();
      for (const item of parsed.candidates) {
        const signature = JSON.stringify([item.startAt, item.endAt, item.status, item.venue]);
        if (sourceSignatures.has(item.sourceExternalId) && sourceSignatures.get(item.sourceExternalId) !== signature) conflictingIdentities.add(item.sourceExternalId);
        sourceSignatures.set(item.sourceExternalId, signature);
      }
      for (const candidate of parsed.candidates.slice(0, MAX_CANDIDATES)) {
        if (seen.has(candidate.sourceExternalId)) continue;
        seen.add(candidate.sourceExternalId);
        if (conflictingIdentities.has(candidate.sourceExternalId)) candidate.conflict = 'Source supplied conflicting occurrence details for the same external identity.';
        const matches = resolveSourceIdentity(candidate, existing);
        if (matches.length > 1) { await createReview(storage, source, candidate, null, 'More than one stored event matches this source identity.', checkedAt); reviews += 1; continue; }
        const previous = matches[0];
        const latestRow = previous ? await storage.one<EventRow>('SELECT id,payload,protected_state,updated_at FROM events WHERE id=?', previous.id) : null;
        const current = latestRow ? decode<StoredEvent>(latestRow.payload, previous) : previous;
        if (latestRow?.protected_state) {
          protectedCount += 1;
          if (!sameTime(candidate.startAt, current.startAt) || (candidate.status && candidate.status !== current.status)) { await createReview(storage, source, candidate, current.id, 'Current organiser/editorial override is protected from source imports.', checkedAt); reviews += 1; }
          continue;
        }
        const conflictFields = current ? (['startAt', 'endAt', 'datePrecision', 'timezone', 'format', 'venue', 'address', 'registrationRequired', 'initiationRequired'] as const).filter(field => {
          if (candidate[field] === undefined || candidate[field] === null || current[field] === null || current[field] === '') return false;
          if (field === 'startAt' || field === 'endAt') return !sameTime(candidate[field], current[field]);
          return candidate[field] !== current[field];
        }) : [];
        const reason = candidate.conflict || (conflictFields.length ? `Critical source information changed (${conflictFields.join(', ')}); review before promotion.` : !institution ? 'The source has no resolved institution.' : !current && !candidate.format ? 'Participation format is not stated; no format was invented.' : '');
        if (reason) {
          await createReview(storage, source, candidate, current?.id || null, reason, checkedAt); reviews += 1;
          if (current && current.publicationStatus !== 'withdrawn' && current.publicationStatus !== 'needs_review') {
            try { await commitEventRevision({ ...current, publicationStatus: 'needs_review' }, actorId || null, false); }
            catch (error) { if (record(error).status !== 409) throw error; }
          }
          continue;
        }
        if (!institution) continue;
        const eventId = current?.id || `import-${await digest(`${row.id}:${candidate.sourceExternalId}`)}`;
        const base: SpiritualEvent = current || {
          id: eventId, slug: eventId, title: candidate.title, description: '', institutionId: institution.id,
          traditionIds: institution.traditionIds || [], practiceIds: [], teacherIds: [], startAt: candidate.startAt, endAt: null,
          timezone: candidate.timezone, datePrecision: candidate.datePrecision, format: candidate.format!, venue: '', address: '', lat: null, lng: null,
          priceType: 'unknown', priceAmount: null, currency: null, beginner: null, registrationRequired: null, initiationRequired: null,
          participationNotes: '', bookingUrl: source.url, sourceUrl: source.url, sourceId: source.id,
          status: 'scheduled', evidenceBasis: 'dated_official_listing', checkedAt, category: 'Gathering', language: 'Not stated', publicationStatus: 'published', bookingStatus: 'unknown',
        };
        const { matchKey: candidateKey, conflict: _conflict, ...observed } = candidate;
        void _conflict; // Conflict metadata is for review, not the published event.
        const next: StoredEvent = { ...base, ...observed, id: base.id, slug: base.slug, institutionId: base.institutionId, sourceId: source.id,
          sourceMatchKey: candidateKey || matchKey(candidate.title), checkedAt, updatedAt: checkedAt,
          startAt: sameTime(base.startAt, candidate.startAt) ? base.startAt : candidate.startAt,
          endAt: sameTime(base.endAt, candidate.endAt) ? base.endAt : candidate.endAt,
          publicationStatus: current?.publicationStatus || 'published', sourceEvidence: cleanEvidence(candidate.sourceEvidence) };
        try {
          next.institutionId = await assertEntity(next.institutionId, 'institution');
          next.traditionIds = await Promise.all(next.traditionIds.map(value => assertEntity(value, 'tradition')));
          next.practiceIds = await Promise.all(next.practiceIds.map(value => assertEntity(value, 'practice')));
          next.teacherIds = await Promise.all(next.teacherIds.map(value => assertEntity(value, 'teacher')));
        } catch (error) {
          if (record(error).status !== 404) throw error;
          await createReview(storage, source, candidate, current?.id || null, 'A referenced profile is no longer published; the occurrence needs editorial review.', checkedAt);
          reviews += 1; continue;
        }
        // A source does not silently restore an already cancelled/postponed record.
        if (current && ['cancelled', 'postponed'].includes(current.status) && next.status === 'scheduled') {
          await createReview(storage, source, candidate, current.id, 'Restoring a cancelled/postponed occurrence requires editorial review.', checkedAt); reviews += 1; continue;
        }
        if (!current && ['in_person', 'hybrid'].includes(next.format) && next.venue === institution.name) {
          next.address = institution.address || ''; next.lat = institution.lat ?? null; next.lng = institution.lng ?? null;
        }
        if (current) {
          try { await commitEventRevision(next, actorId || null, false); }
          catch (error) {
            if (record(error).status !== 409) throw error;
            await createReview(storage, source, candidate, current.id, 'The occurrence changed concurrently; the newer state was preserved.', checkedAt);
            reviews += 1; continue;
          }
        } else {
          await storage.db().batch([
            storage.db().prepare('INSERT OR IGNORE INTO events(id,slug,institution_id,source_id,start_at,status,publication,payload,protected_state,updated_at) VALUES(?,?,?,?,?,?,?,?,0,?)').bind(next.id, next.slug, next.institutionId, next.sourceId, next.startAt, next.status, next.publicationStatus || 'published', JSON.stringify(next), checkedAt),
            storage.db().prepare('INSERT INTO audit_log(id,actor_id,action,target_id,details,created_at) VALUES(?,?,?,?,?,?)').bind(storage.id(), actorId || null, 'source_event_import', next.id, JSON.stringify({ sourceId: source.id, sourceExternalId: candidate.sourceExternalId, evidenceBasis: next.evidenceBasis }), checkedAt),
          ]);
          existing.push(next);
        }
        verified += 1; run.changed += 1;
      }
      const count = await storage.one<{ count: number }>('SELECT COUNT(*) AS count FROM events WHERE source_id=?', row.id);
      const payload = { ...source, eventCount: count?.count || 0, lastDocumentFingerprint: await digest(document.body), lastFetchedUrl: document.url,
        adapter: source.id === 'source-lbc' ? 'lbc_dated_cards' : source.id === 'source-quakers' || source.id === 'source-ramana' ? 'reviewed_public_timetable' : source.kind };
      await storage.execute('UPDATE sources SET payload=? WHERE id=? AND lease_until=?', JSON.stringify(payload), row.id, lease);
      run.status = parsed.candidates.length && !parsed.warnings.length && !reviews ? 'succeeded' : 'limited';
      run.message = `Official source fetched; ${verified} occurrence evidence checks, ${reviews} review items, ${protectedCount} protected records retained. ${parsed.warnings.slice(0, 3).join(' ')}`.trim().slice(0, 2000);
      await flushOutbox();
    } catch (error) {
      run.status = 'failed';
      run.message = `${fetched ? 'Source was accessible, but processing did not complete. ' : ''}${error instanceof Error ? error.message : 'Refresh failed.'}`.slice(0, 1600);
      await storage.execute('UPDATE sources SET last_error=? WHERE id=? AND lease_until=?', run.message, row.id, lease);
    } finally {
      run.finishedAt = storage.nowISO();
      await storage.execute('UPDATE source_runs SET status=?,finished_at=?,message=?,changed=? WHERE id=?', run.status, run.finishedAt, run.message, run.changed, run.id);
      await storage.execute('UPDATE sources SET lease_until=NULL WHERE id=? AND lease_until=?', row.id, lease);
    }
    runs.push(run);
  }
  return { runs, message: rows.length ? `${attempted} approved source refresh${attempted === 1 ? '' : 'es'} attempted. Source accessibility and occurrence evidence are reported separately; no absence was treated as cancellation.` : 'No registered source matched this request.' };
}
