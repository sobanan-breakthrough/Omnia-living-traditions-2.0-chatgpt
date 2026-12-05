import {requireUser,jsonError} from '@/lib/server';
import {digestFor} from '@/lib/email';
export const dynamic='force-dynamic';
export async function GET(){try{const user=await requireUser();return Response.json({events:await digestFor(user.id),message:'Selected from your saved events and followed profiles.'},{headers:{'Cache-Control':'private, no-store'}});}catch(e){return jsonError(e);}}
