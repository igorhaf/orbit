import {HttpException} from '@nestjs/common';
import {Db} from '../db';
import {PoolClient} from 'pg';
import {isDeepStrictEqual} from 'node:util';
import {scrub} from '../execution/security';

export type CardFacet = 'management' | 'development';
export type CardFacetOrigin = 'manual' | 'migration' | 'reconciliation' | 'forge-reconciliation';
export type DevelopmentFacetSnapshot = {
 revision:number;
 content_hash:string;
 content:Record<string,unknown>;
 origin:string;
 provenance:Record<string,unknown>;
};

const developmentSnapshotSql = `
 SELECT f.revision,r.content_hash,f.content,f.origin,f.provenance
 FROM card_facets f
 JOIN card_facet_revisions r ON r.card_id=f.card_id AND r.facet=f.facet AND r.revision=f.revision
 WHERE f.card_id=$1 AND f.facet='development'
 AND f.content=r.content AND f.origin=r.origin AND f.provenance=r.provenance
 AND r.content_hash=encode(sha256(convert_to(f.content::text,'UTF8')),'hex')`;

export async function readDevelopmentSnapshot(db:Db|PoolClient,card:string):Promise<DevelopmentFacetSnapshot|null> {
 const row='one' in db ? await db.one(developmentSnapshotSql,[card]) : (await db.query(developmentSnapshotSql,[card])).rows[0];
 if(!row) return null;
 return {revision:Number(row.revision),content_hash:row.content_hash,content:scrub(row.content) as Record<string,unknown>,origin:row.origin,provenance:scrub(row.provenance) as Record<string,unknown>};
}

export function assertDevelopmentSnapshot(snapshot:DevelopmentFacetSnapshot|null,expectedRevision:number,expectedSnapshot?:DevelopmentFacetSnapshot):asserts snapshot is DevelopmentFacetSnapshot {
 if(!snapshot || !Number.isSafeInteger(snapshot.revision) || snapshot.revision<1 || snapshot.revision!==expectedRevision || !/^[a-f0-9]{64}$/.test(snapshot.content_hash) || expectedSnapshot && !isDeepStrictEqual(snapshot,expectedSnapshot)) {
  throw new HttpException('A faceta Desenvolvimento está ausente, inválida ou mudou desde a revisão solicitada.',409);
 }
 const {objective,expected_result,acceptance_criteria}=snapshot.content;
 const nonempty=(value:unknown)=>typeof value==='string' && Boolean(value.trim());
 if(!nonempty(objective) || !nonempty(expected_result) || !(nonempty(acceptance_criteria) || Array.isArray(acceptance_criteria) && acceptance_criteria.length>0 && acceptance_criteria.every(nonempty))) {
  throw new HttpException('A faceta Desenvolvimento exige objetivo, resultado esperado e critérios de aceitação.',409);
 }
}

export function developmentDemand(snapshot:DevelopmentFacetSnapshot):string {
 const fields=['description','functional_guidance','objective','expected_result','acceptance_criteria','components','dependencies'];
 const content=Object.fromEntries(fields.filter(field=>Object.hasOwn(snapshot.content,field)).map(field=>[field,snapshot.content[field]]));
 return `## Desenvolvimento (revisão ${snapshot.revision})\n${JSON.stringify(content,null,2)}`;
}

function validJson(value:unknown):boolean {
 if(value===null || typeof value==='boolean') return true;
 if(typeof value==='string') return !value.includes('\0');
 if(typeof value==='number') return Number.isFinite(value);
 if(Array.isArray(value)) return value.every(validJson);
 if(typeof value==='object' && Object.getPrototypeOf(value)===Object.prototype) return Object.entries(value as Record<string,unknown>).every(([key,item])=>!key.includes('\0') && validJson(item));
 return false;
}
export function validateFacetPatch(facet:string, body:Record<string,unknown>) {
 if(facet!=='management'&&facet!=='development') throw new HttpException('Faceta inválida.',400);
 if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).some(key=>!['content','expected_revision','request_key','reconciliation'].includes(key))) throw new HttpException('Campos de faceta inválidos.',400);
 if(!body.content || typeof body.content!=='object' || Array.isArray(body.content)) throw new HttpException('Conteúdo de faceta inválido.',400);
 let content:string; try {if(!validJson(body.content)) throw new Error(); content=JSON.stringify(body.content)} catch {throw new HttpException('Conteúdo de faceta inválido.',400)}
 if(typeof content!=='string' || Buffer.byteLength(content,'utf8')>60000 || !Number.isSafeInteger(body.expected_revision) || Number(body.expected_revision)<0 || typeof body.request_key!=='string' || !body.request_key.trim() || body.request_key.includes('\0') || body.request_key.length>200) throw new HttpException('Revisão, chave ou conteúdo inválido.',400);
 let provenance:Record<string,unknown>={};
 if(body.reconciliation!==undefined){
  const r=body.reconciliation as Record<string,unknown>;
  if(!r || typeof r!=='object' || Array.isArray(r) || Object.keys(r).some(k=>!['source_facet','source_revision','source_hash','provenance'].includes(k)) || (r.source_facet!=='management' && r.source_facet!=='development') || r.source_facet===facet || !Number.isSafeInteger(r.source_revision) || Number(r.source_revision)<1 || typeof r.source_hash!=='string' || !/^[a-f0-9]{64}$/.test(r.source_hash)) throw new HttpException('Origem de conciliação inválida.',400);
  const details=r.provenance;
  if(details!==undefined && (!details || typeof details!=='object' || Array.isArray(details) || Object.keys(details).some(k=>k!=='summary') || (details as Record<string,unknown>).summary!==undefined && (typeof (details as Record<string,unknown>).summary!=='string' || (details as Record<string,string>).summary.includes('\0') || Buffer.byteLength((details as Record<string,string>).summary,'utf8')>2000))) throw new HttpException('Proveniência inválida.',400);
  provenance={source_facet:r.source_facet,source_revision:r.source_revision,source_hash:r.source_hash,direction:`${r.source_facet}_to_${facet}`,details:details||{}};
 }
 return {facet:facet as CardFacet,content,expected:Number(body.expected_revision),key:body.request_key,origin:(body.reconciliation===undefined?'manual':'reconciliation') as CardFacetOrigin,provenance};
}
export async function readCardFacets(db:Db,card:string) {
 const rows=await db.query<{facet:CardFacet;revision:string;content:Record<string,unknown>;actor_id:string|null;origin:string;provenance:Record<string,unknown>;request_key:string;updated_at:string}>('SELECT f.facet,f.revision,f.content,f.actor_id,f.origin,f.provenance,f.request_key,f.updated_at,r.content_hash FROM card_facets f JOIN card_facet_revisions r ON r.card_id=f.card_id AND r.facet=f.facet AND r.revision=f.revision WHERE f.card_id=$1',[card]);
 return Object.fromEntries((['management','development'] as const).map(facet=>{const row=rows.find(item=>item.facet===facet);return [facet,row?{...row,revision:Number(row.revision),empty:false,legacy_pending:false}:{facet,revision:0,content:{},empty:true,legacy_pending:true}]}));
}
export async function writeCardFacet(db:Db,card:string,actor:string,facet:string,body:Record<string,unknown>) {
 if(!body || typeof body!=='object' || Array.isArray(body) || Reflect.ownKeys(body).some(key=>key!=='content' && key!=='expected_revision' && key!=='request_key') || 'reconciliation' in body) throw new HttpException('Campos de faceta inválidos.',400);
 const input=validateFacetPatch(facet,body);
 const client=await db.pool.connect();
 try {
  await client.query('BEGIN');
  const result=await persistCardFacet(client,card,actor,input);
  await client.query('COMMIT');
  return result;
 } catch(error){await client.query('ROLLBACK');throw error} finally{client.release()}
}

// Only a confirmed, authorized acceptance may permit replacing existing content.
export async function writeCardFacetInTransaction(client:PoolClient,card:string,actor:string,facet:string,body:Record<string,unknown>,options:{allowReplacement?:boolean}={}) {
 return persistCardFacet(client,card,actor,validateFacetPatch(facet,body),options);
}

export async function writeForgeDevelopmentFacetInTransaction(client:PoolClient,card:string,actor:string,body:{content:Record<string,unknown>;expected_revision:number;request_key:string;run_id:string;source_hash:string;summary:string}) {
 if(typeof body.run_id!=='string'||!/^[0-9a-f-]{36}$/i.test(body.run_id)||typeof body.source_hash!=='string'||!/^[a-f0-9]{64}$/.test(body.source_hash)||typeof body.summary!=='string'||!body.summary.trim()||body.summary.length>1000)throw new HttpException('Proveniência da conciliação Forge inválida.',400);
 const input=validateFacetPatch('development',{content:body.content,expected_revision:body.expected_revision,request_key:body.request_key});
 input.origin='forge-reconciliation';
 input.provenance={run_id:body.run_id,source_facet:'development',source_revision:body.expected_revision,source_hash:body.source_hash,direction:'forge_to_development',details:{summary:body.summary}};
 const run=await client.query(`SELECT r.board_id FROM codex_reconciliation_runs r JOIN cards c ON c.id=$2 JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE r.id=$1 AND r.actor_id=$3 AND r.status='applying' AND b.id=r.board_id`,[body.run_id,card,actor]);
 if(!run.rows.length)throw new HttpException('A execução Forge não está autorizada para esta faceta.',409);
 return persistCardFacet(client,card,actor,input,{allowReplacement:true});
}

async function persistCardFacet(client:PoolClient,card:string,actor:string,input:ReturnType<typeof validateFacetPatch>,options:{allowReplacement?:boolean}={}) {
  // The card lock serializes first writes as well as retries for either facet.
  const locked=await client.query('SELECT id FROM cards WHERE id=$1 FOR UPDATE',[card]);
  if(!locked.rows.length) throw new HttpException('Cartão não encontrado.',404);
  const previous=await client.query('SELECT revision,content,actor_id,origin,provenance FROM card_facet_revisions WHERE card_id=$1 AND facet=$2 AND request_key=$3',[card,input.facet,input.key]);
  if(previous.rows.length){const row=previous.rows[0];const match=await client.query('SELECT $1::jsonb = $2::jsonb AND $3::jsonb = $4::jsonb AS equal',[JSON.stringify(row.content),input.content,JSON.stringify(row.provenance),JSON.stringify(input.provenance)]);if(row.actor_id!==actor || row.origin!==input.origin || !match.rows[0].equal || Number(row.revision)!==input.expected+1)throw new HttpException('Chave de requisição já utilizada.',409);return {facet:input.facet,revision:Number(row.revision),content:row.content};}
  const current=await client.query('SELECT revision,origin,content FROM card_facets WHERE card_id=$1 AND facet=$2',[card,input.facet]);
  if(Number(current.rows[0]?.revision||0)!==input.expected)throw new HttpException('A faceta mudou em outra edição.',409);
  // A proposal cannot silently replace an existing manual or migrated decision.
  // Until a reviewed merge is available, require an explicit manual edit instead.
  if(!options.allowReplacement && ['reconciliation','forge-reconciliation'].includes(input.origin) && current.rows[0] && current.rows[0].origin!=='reconciliation' && current.rows[0].origin!=='forge-reconciliation' && Object.keys(current.rows[0].content||{}).length)throw new HttpException('A faceta contém conteúdo que exige revisão explícita antes da conciliação.',409);
  if(input.origin==='reconciliation'){
   const source=await client.query('SELECT f.revision,r.content_hash FROM card_facets f JOIN card_facet_revisions r ON r.card_id=f.card_id AND r.facet=f.facet AND r.revision=f.revision WHERE f.card_id=$1 AND f.facet=$2',[card,input.provenance.source_facet]);
   if(!source.rows.length || Number(source.rows[0].revision)!==input.provenance.source_revision || source.rows[0].content_hash!==input.provenance.source_hash) throw new HttpException('A faceta de origem mudou em outra edição.',409);
  }
  const saved=await client.query(`INSERT INTO card_facets(card_id,facet,content,actor_id,origin,provenance,request_key) VALUES($1,$2,$3::jsonb,$4,$6,$7::jsonb,$5) ON CONFLICT(card_id,facet) DO UPDATE SET content=EXCLUDED.content,actor_id=EXCLUDED.actor_id,origin=EXCLUDED.origin,provenance=EXCLUDED.provenance,request_key=EXCLUDED.request_key RETURNING facet,revision,content`,[card,input.facet,input.content,actor,input.key,input.origin,JSON.stringify(input.provenance)]);
  return {...saved.rows[0],revision:Number(saved.rows[0].revision)};
}
