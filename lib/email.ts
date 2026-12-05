import {env} from 'cloudflare:workers';
import {query,one,execute,nowISO} from './database';
import {canDiscover,eventDateLabel,moneyLabel,safeExternalUrl} from './domain';
import type {SpiritualEvent,UserSettings} from './types';

const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export async function digestFor(userId:string){
  const [follows,saved,rows]=await Promise.all([query<{entity_id:string}>('SELECT entity_id FROM follows WHERE user_id=?',userId),query<{event_id:string}>('SELECT event_id FROM saved_events WHERE user_id=?',userId),query<{payload:string}>("SELECT payload FROM events WHERE publication='published' ORDER BY start_at")]);
  const followed=new Set(follows.map(f=>f.entity_id)),saveIds=new Set(saved.map(s=>s.event_id));const now=new Date();const until=now.getTime()+7*86400000;
  return rows.map(r=>JSON.parse(r.payload) as SpiritualEvent).filter(e=>canDiscover(e,now)&&Date.parse(e.startAt)<=until).filter(e=>saveIds.has(e.id)||[e.institutionId,...e.traditionIds,...e.practiceIds,...e.teacherIds].some(x=>followed.has(x))).slice(0,12);
}
export function digestHtml(events:SpiritualEvent[],baseUrl:string){const base=new URL(baseUrl).origin;return `<main style="font:16px/1.6 system-ui;color:#17372f;max-width:600px;margin:auto"><h1>Your week with Omnia</h1><p>Upcoming gatherings from the communities and traditions you chose to follow.</p>${events.map(e=>`<section style="border-top:1px solid #ddd;padding:16px 0"><h2 style="font-size:20px"><a href="${base}/events/${encodeURIComponent(e.id)}">${escapeHtml(e.title)}</a></h2><p>${escapeHtml(eventDateLabel(e))} · ${escapeHtml(moneyLabel(e))}</p><p>${escapeHtml(e.venue||'Online')}</p><a href="${escapeHtml(safeExternalUrl(e.sourceUrl))}">Check the organiser's current information</a></section>`).join('')}<p>You receive this because you opted in. <a href="${base}/settings">Manage notifications or unsubscribe</a>.</p><p>Listings reflect published sources; participation requirements may change.</p></main>`;}
export async function queueAndDeliverDigests(baseUrl:string){
  if(!env.RESEND_API_KEY||!env.MAIL_FROM)return {configured:false,queued:0,accepted:0,message:'Email is not configured. No messages were queued or sent.'};
  const users=await query<{id:string;email:string;preferences:string}>('SELECT id,email,preferences FROM app_users');let queued=0,accepted=0;const period=new Date().toISOString().slice(0,10);
  // Daily refreshes only create the optional weekly digest on Monday (UTC).
  if(new Date().getUTCDay()===1){for(const u of users){const prefs=JSON.parse(u.preferences) as UserSettings;if(!prefs.emailNotifications||!prefs.digestEnabled)continue;const events=await digestFor(u.id);if(!events.length)continue;const jobId=`digest:${period}:${u.id}`;const result=await execute('INSERT OR IGNORE INTO email_jobs(id,user_id,kind,status,payload,created_at) VALUES(?,?,?,?,?,?)',jobId,u.id,'weekly_digest','queued',JSON.stringify({eventIds:events.map(e=>e.id),baseUrl:new URL(baseUrl).origin}),nowISO());queued+=result.meta.changes;}}
  const jobs=await query<{id:string;user_id:string;payload:string}>("SELECT id,user_id,payload FROM email_jobs WHERE status='queued' LIMIT 10");
  for(const job of jobs){const user=await one<{email:string;preferences:string}>('SELECT email,preferences FROM app_users WHERE id=?',job.user_id);if(!user){await execute("UPDATE email_jobs SET status='cancelled' WHERE id=?",job.id);continue;}const prefs=JSON.parse(user.preferences) as UserSettings;if(!prefs.emailNotifications||!prefs.digestEnabled){await execute("UPDATE email_jobs SET status='cancelled' WHERE id=?",job.id);continue;}
    const events=await digestFor(job.user_id);if(!events.length){await execute("UPDATE email_jobs SET status='cancelled' WHERE id=?",job.id);continue;}
    try{const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':job.id},signal:AbortSignal.timeout(15000),body:JSON.stringify({from:env.MAIL_FROM,to:[user.email],subject:'Your week with Omnia',html:digestHtml(events,baseUrl)})});await execute('UPDATE email_jobs SET status=? WHERE id=?',response.ok?'accepted':'failed',job.id);if(response.ok)accepted++;}catch{await execute("UPDATE email_jobs SET status='failed' WHERE id=?",job.id);}
  }return {configured:true,queued,accepted,message:'Provider acceptance is not a delivery receipt.'};
}
