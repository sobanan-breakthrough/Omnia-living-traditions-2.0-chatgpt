import type { SpiritualEvent, Entity } from './types';
export const APP_VERSION = '2.0.0';
export const DEFAULT_TIMEZONE = 'Europe/London';
export function sourceRefreshDue(lastAttempt:string|null|undefined,refreshHours:number,now=new Date()):boolean {
  if(!lastAttempt||!Number.isFinite(Date.parse(lastAttempt)))return true;
  // Daily wall-clock schedules can run slightly earlier than the previous
  // attempt, including the 23-hour day when UK clocks change. A bounded grace
  // window prevents an intended daily source from silently refreshing every
  // other day. Shorter intervals keep their exact configured threshold.
  const interval=Math.max(1,Number.isFinite(refreshHours)?refreshHours:24)*3_600_000;
  const grace=refreshHours>=24?2*3_600_000:0;
  return now.getTime()-Date.parse(lastAttempt)>=interval-grace;
}
export function isUpcoming(event: SpiritualEvent, now=new Date()):boolean {
  if(event.publicationStatus && event.publicationStatus!=='published') return false;
  if(!['scheduled','rescheduled'].includes(event.status)) return false;
  if(event.datePrecision==='date_only') return event.startAt.slice(0,10)>=now.toISOString().slice(0,10);
  const end=event.endAt?Date.parse(event.endAt):Date.parse(event.startAt);
  return Number.isFinite(end)&&end>=now.getTime();
}
export function isCurrentEvidence(event:SpiritualEvent, now=new Date(), staleHours=168):boolean {return Number.isFinite(Date.parse(event.checkedAt)) && now.getTime()-Date.parse(event.checkedAt)<=staleHours*3_600_000;}
export function canDiscover(event:SpiritualEvent, now=new Date()):boolean {return isUpcoming(event,now) && (event.evidenceBasis!=='recurring_schedule'||isCurrentEvidence(event,now));}
export function safeExternalUrl(value:unknown):string {if(typeof value!=='string'||value.length>2048)return '';try{const u=new URL(value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return '';return u.href;}catch{return '';}}
export function moneyLabel(event:SpiritualEvent):string {
  if(event.priceType==='free')return 'Free';if(event.priceType==='donation')return 'Donation';
  if(event.priceType==='fixed'&&event.priceAmount!==null&&event.currency){try{const formatter=new Intl.NumberFormat('en-GB',{style:'currency',currency:event.currency});const precision=formatter.resolvedOptions().maximumFractionDigits??2;return formatter.format(event.priceAmount/Math.pow(10,precision));}catch{return 'Check price';}}return 'Cost not stated';
}
export function eventDateLabel(event:SpiritualEvent, timezone=event.timezone):string {
  if(event.datePrecision==='date_only')return `${new Date(event.startAt.slice(0,10)+'T12:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'})} · Time not published`;
  return `${new Date(event.startAt).toLocaleString('en-GB',{timeZone:timezone})} (${timezone})`;
}
export function escapeIcal(s:string):string {return s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');}
export function foldIcal(line:string):string {const bytes=new TextEncoder();const parts:string[]=[];let current='';for(const c of line){if(bytes.encode(current+c).length>73){parts.push(current);current=' '+c;}else current+=c;}parts.push(current);return parts.join('\r\n');}
export function calendarText(event:SpiritualEvent, now=new Date()):string {
  if(event.datePrecision==='date_only')throw new Error('Time is not published. Check with the organiser before adding this event to a calendar.');
  const format=(d:string)=>new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z');
  const status=event.status==='cancelled'?'CANCELLED':event.status==='postponed'?'TENTATIVE':'CONFIRMED';
  const desc=[event.description,event.participationNotes,`Source: ${event.sourceUrl}`,'Downloaded snapshot. Check Omnia or the organiser for changes.'].filter(Boolean).join('\n\n');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Omnia//Living traditions//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${event.id}@omnia`,`DTSTAMP:${format(now.toISOString())}`,`DTSTART:${format(event.startAt)}`,...(event.endAt?[`DTEND:${format(event.endAt)}`]:[]),`SUMMARY:${escapeIcal(event.title)}`,`DESCRIPTION:${escapeIcal(desc)}`,`LOCATION:${escapeIcal(event.format==='online'?'Online — see organiser instructions':event.address||event.venue)}`,`URL:${safeExternalUrl(event.sourceUrl)}`,`STATUS:${status}`,'END:VEVENT','END:VCALENDAR'].map(foldIcal).join('\r\n')+'\r\n';
}
export function entityPath(entity:Entity):string {const plural:Record<string,string>={tradition:'traditions',lineage:'lineages',practice:'practices',institution:'institutions',teacher:'teachers',resource:'resources'};return `/${plural[entity.kind]}/${entity.slug}`;}
export function normaliseWords(value:string):string[] {return value.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(w=>w.length>2);}
export function scoreText(query:string,text:string):number {const hay=text.toLowerCase().normalize('NFKD');return normaliseWords(query).reduce((n,w)=>n+(hay.includes(w)?1:0),0);}
export function validTimezone(value:string):boolean {try{new Intl.DateTimeFormat('en-GB',{timeZone:value});return true;}catch{return false;}}
