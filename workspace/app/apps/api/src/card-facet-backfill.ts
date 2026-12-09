import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool, PoolClient } from 'pg';

type Facet = 'management' | 'development';
export type Source = { id:string; list_id:string; board_id:string|null; board_title:string|null; card_type_id:string|null; title:string; description:string; card_archived:boolean; list_archived:boolean|null; board_closed:boolean|null };
type Existing = { card_id:string; facet:Facet; content:unknown; origin:string; request_key:string; provenance?:unknown };
type Item = { card_id:string; facet:Facet; content:{title:string;description:string}; request_key:string; source_hash:string };
const hash = (value:unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const key = (id:string, facet:Facet) => `facet-backfill-v1:${id}:${facet}`;
export const sourceHash = (r:Source) => hash([r.id,r.card_type_id,r.title,r.description]);
export function planBackfill(source:Source[], existing:Existing[] = []) {
 const rows=[...source].sort((a,b)=>a.id.localeCompare(b.id));
 const planHash=hash(rows.map(r=>[r.id,r.list_id,r.board_id,r.board_title,r.card_type_id,r.title,r.description,r.card_archived,r.list_archived,r.board_closed]));
 const counts={cards:rows.length,byBoard:{} as Record<string,{title:string;count:number}>,byType:{} as Record<string,number>,cardArchived:0,listArchived:0,boardClosed:0,origins:{} as Record<string,number>,toCreate:0,equivalent:0,manualPreserved:0,conflicts:{unknownType:0,limit:0,orphan:0,facet:0}};
 for(const facet of existing) counts.origins[facet.origin]=(counts.origins[facet.origin]||0)+1;
 const items:Item[]=[];
 for(const r of rows){
  const board=r.board_id || '(orphan)'; const entry=counts.byBoard[board] ||= {title:r.board_title || '(orphan)',count:0}; entry.count++;
  const type=r.card_type_id || '(missing)'; counts.byType[type]=(counts.byType[type]||0)+1;
  if(r.card_archived) counts.cardArchived++; if(r.list_archived) counts.listArchived++; if(r.board_closed) counts.boardClosed++;
  if(!r.board_id || r.list_archived===null){counts.conflicts.orphan++;continue}
  const facet:Facet|undefined=r.card_type_id==='software-development'?'development':r.card_type_id==='business-management'?'management':undefined;
  if(!facet){counts.conflicts.unknownType++;continue}
  const content={title:r.title,description:r.description};
  // The API limit is stricter than PostgreSQL's 65536-byte jsonb limit.
  if(Buffer.byteLength(JSON.stringify(content),'utf8')>60000){counts.conflicts.limit++;continue}
  const item={card_id:r.id,facet,content,request_key:key(r.id,facet),source_hash:sourceHash(r)};
  const current=existing.find(x=>x.card_id===r.id && x.facet===facet);
  if(!current){counts.toCreate++;items.push(item)}
  else if(current.origin==='manual'){counts.manualPreserved++}
  else if(current.origin==='migration' && current.request_key===item.request_key && (current.provenance as {source_hash?:unknown}|null)?.source_hash===item.source_hash && current.content !== null && typeof current.content === 'object' && !Array.isArray(current.content) && Object.keys(current.content).length===2 && (current.content as Record<string,unknown>).title===content.title && (current.content as Record<string,unknown>).description===content.description){counts.equivalent++}
  else {counts.conflicts.facet++}
 }
 return {planHash,counts,items};
}
const hasConflicts=(p:ReturnType<typeof planBackfill>)=>Object.values(p.counts.conflicts).some(Boolean);
const sourceSql=`SELECT c.id::text,c.list_id::text,b.id::text AS board_id,b.title AS board_title,p.card_type_id,c.title,c.description,
 (c.archived_at IS NOT NULL) AS card_archived,CASE WHEN l.id IS NULL THEN NULL ELSE l.archived_at IS NOT NULL END AS list_archived,
 CASE WHEN b.id IS NULL THEN NULL ELSE b.closed_at IS NOT NULL END AS board_closed
 FROM cards c LEFT JOIN lists l ON l.id=c.list_id LEFT JOIN boards b ON b.id=l.board_id LEFT JOIN card_plugin_layouts p ON p.card_id=c.id ORDER BY c.id`;
export async function readPlan(client:Pick<PoolClient,'query'>) {
 const schema=await client.query("SELECT to_regclass('public.card_facets') IS NOT NULL AND to_regclass('public.card_facet_revisions') IS NOT NULL AS present");
 const source=await client.query<Source>(sourceSql);
 const existing=schema.rows[0].present ? (await client.query<Existing>('SELECT card_id::text,facet,content,origin,request_key,provenance FROM card_facets')).rows : [];
 return {...planBackfill(source.rows,existing),schema240: Boolean(schema.rows[0].present)};
}
export async function applyBatches(client:Pick<PoolClient,'query'>, expected:string, batchSize=25) {
 if(!/^[a-f0-9]{64}$/.test(expected)) throw new Error('Hash esperado inválido');
 let inserted=0;
 await client.query("SELECT pg_advisory_lock(hashtext('orbit-card-facet-backfill-v1'))");
 try { for(;;){
  await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
  try {
   await client.query('LOCK TABLE cards, lists, boards, card_plugin_layouts, card_facets IN SHARE ROW EXCLUSIVE MODE');
   const p=await readPlan(client);
   if(!p.schema240 || p.planHash!==expected || hasConflicts(p)) throw new Error('Schema ausente, fonte alterada ou conflito; lote cancelado');
   const batch=p.items.slice(0,batchSize);
   for(const item of batch){
    await client.query("INSERT INTO card_facets(card_id,facet,content,origin,provenance,request_key) VALUES($1,$2,$3::jsonb,'migration',$4::jsonb,$5)",[item.card_id,item.facet,JSON.stringify(item.content),JSON.stringify({source:'legacy-card',version:1,source_hash:item.source_hash}),item.request_key]);
   }
   await client.query('COMMIT'); inserted+=batch.length;
   if(batch.length===0) return inserted;
  } catch(error){await client.query('ROLLBACK');throw error}
 }} finally {await client.query("SELECT pg_advisory_unlock(hashtext('orbit-card-facet-backfill-v1'))")}
}
async function main(){
 const args=process.argv.slice(2); const apply=args[0]==='--apply';
 if(!(args.length===0 || (args.length===1 && args[0]==='--dry-run') || (apply && args.length===3 && args[1]==='--expected-plan-hash' && /^[a-f0-9]{64}$/.test(args[2])))) throw new Error('Uso: --dry-run | --apply --expected-plan-hash <sha256>');
 const expectedDir=resolve(__dirname,'..');
 if(realpathSync(process.cwd())!==realpathSync(expectedDir) || !expectedDir.endsWith('/workspace/app/apps/api')) throw new Error('Execute somente em workspace/app/apps/api');
 const url=process.env.DATABASE_URL; if(!url) throw new Error('DATABASE_URL obrigatório');
 const parsed=new URL(url);
 if(!['postgres:','postgresql:'].includes(parsed.protocol) || !['localhost','127.0.0.1','[::1]'].includes(parsed.hostname) || parsed.pathname!=='/orbit_native_prod' || parsed.search !== '') throw new Error('DATABASE_URL deve identificar o banco Workspace local orbit_native_prod');
 const pool=new Pool({connectionString:url}); const client=await pool.connect();
 try {
  const identity=await client.query('SELECT current_database() AS database, current_user AS username');
  if(identity.rows[0]?.database!=='orbit_native_prod' || identity.rows[0]?.username!=='orbit_prod_app') throw new Error('Identidade do banco Workspace inválida');
  if(apply){const inserted=await applyBatches(client,args[2]);console.log(JSON.stringify({inserted}));}
  else {await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');try {const p=await readPlan(client);await client.query('COMMIT');console.log(JSON.stringify({planHash:p.planHash,counts:p.counts,schema240:p.schema240,source:'Workspace / legacy cards and layouts'}));}catch(e){await client.query('ROLLBACK');throw e}}
 } finally {client.release();await pool.end()}
}
if(require.main===module) main().catch(()=>{console.error('Backfill interrompido; verifique argumentos, conexão, schema e conflitos.');process.exitCode=1});
