import {eventById,jsonError,AppError,ensurePublicSeed} from '@/lib/server';
import {calendarText} from '@/lib/domain';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{await ensurePublicSeed();const {id}=await params;const e=await eventById(id);if(!e)throw new AppError('Event not found.',404);if(e.datePrecision==='date_only')throw new AppError('The source does not publish an exact time. Check with the organiser before adding a calendar event.');return new Response(calendarText(e),{headers:{'Content-Type':'text/calendar; charset=utf-8','Content-Disposition':`attachment; filename="omnia-${e.id.replace(/[^a-zA-Z0-9-]/g,'')}.ics"`,'Cache-Control':'no-cache'}});}catch(e){return jsonError(e);}}
