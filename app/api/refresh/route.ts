import {env} from 'cloudflare:workers';
import {assertSameOrigin,currentUser,requireAdmin,jsonError,AppError,ensurePublicSeed} from '@/lib/server';
import {refreshSources} from '@/lib/ingestion';
import {queueAndDeliverDigests} from '@/lib/email';
import {execute} from '@/lib/database';
import {z} from 'zod';
export async function POST(request:Request){try{assertSameOrigin(request);await ensurePublicSeed();const user=await currentUser();if(user)requireAdmin(user);else if(env.OMNIA_PRIVATE_REFRESH!=='enabled')throw new AppError('Refresh access is not configured.',403);
  // Non-user service calls are allowed only behind this confirmed owner-private
  // Site's dispatch authentication. Disable OMNIA_PRIVATE_REFRESH before sharing.
  const text=await request.text();if(text.length>3000)throw new AppError('Request is too large.',413);const input=z.object({sourceId:z.string().min(1).max(160).optional(),scheduleId:z.string().min(5).max(200).optional()}).strict().parse(text?JSON.parse(text):{});
  // Only record a schedule after the publishing operator has created and read
  // back the real linked automation. This route never creates one itself.
  if(input.scheduleId){await execute('INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','scheduled-refresh','enabled');await execute('INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','schedule-id',input.scheduleId);}
  const result=await refreshSources(input.sourceId,user?.id);const email=await queueAndDeliverDigests(new URL(request.url).origin);return Response.json({...result,email},{headers:{'Cache-Control':'no-store'}});}catch(e){return jsonError(e);}}
