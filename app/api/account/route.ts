import {assertSameOrigin,requireUser,deleteUser,jsonError} from '@/lib/server';
export async function DELETE(request:Request){try{assertSameOrigin(request);return Response.json(await deleteUser(await requireUser()),{headers:{'Cache-Control':'no-store'}});}catch(e){return jsonError(e);}}
