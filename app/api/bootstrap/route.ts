import {bootstrap,jsonError} from '@/lib/server';
export const dynamic='force-dynamic';
export async function GET(){try{return Response.json(await bootstrap(),{headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});}catch(e){return jsonError(e);}}
