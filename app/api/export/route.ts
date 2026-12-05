import {requireUser,exportUser,jsonError} from '@/lib/server';
export const dynamic='force-dynamic';
export async function GET(){try{const user=await requireUser();return Response.json(await exportUser(user),{headers:{'Cache-Control':'private, no-store','Content-Disposition':'attachment; filename="omnia-personal-export.json"'}});}catch(e){return jsonError(e);}}
