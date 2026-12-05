import { env } from 'cloudflare:workers';
export type Binding = string | number | null | ArrayBuffer | Uint8Array;
export function db():D1Database {if(!env.DB)throw new Error('Persistent storage is not configured.');return env.DB;}
export async function query<T=Record<string,unknown>>(sql:string,...bindings:Binding[]):Promise<T[]> {const r=await db().prepare(sql).bind(...bindings).all<T>();return r.results;}
export async function one<T=Record<string,unknown>>(sql:string,...bindings:Binding[]):Promise<T|null> {return db().prepare(sql).bind(...bindings).first<T>();}
export async function execute(sql:string,...bindings:Binding[]) {return db().prepare(sql).bind(...bindings).run();}
export const nowISO=()=>new Date().toISOString();
export const id=()=>crypto.randomUUID();
