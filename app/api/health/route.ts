import {one} from '@/lib/database';
export const dynamic='force-dynamic';
export async function GET(){try{await one('SELECT 1 AS healthy');return Response.json({status:'ok',version:'2.0.0',storage:'D1',checkedAt:new Date().toISOString()},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({status:'unavailable',message:'Database is not ready.'},{status:503});}}
