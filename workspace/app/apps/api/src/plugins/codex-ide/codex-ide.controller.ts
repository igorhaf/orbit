import {Body,Controller,Get,HttpException,Put,Inject,Injectable,Optional,Param,Patch,Post,Query,Req} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {Db} from '../../db';
import {AccessService,type AccessRequest} from '../../access/access';
import {PluginRegistry} from '../../execution/registries';
import {ProjectRegistry} from '../../execution/project-registry';
import {assertAiCodeDevelopmentAllowed} from '../../execution/runtime-code-policy';
import {orbitContextRuntime} from '../../orbit-architecture';
import {callForgeCodex} from './forge-gateway.client';
import {CardExecutionService} from '../../execution/execution.service';
import {verifiedRunOutput} from '../../execution/workspace-run-repository';
import {redactContext} from '../../execution/security';
import {createCardFacetProposal,transitionCardFacetProposal,validateProposal,validateFacetProposalContent} from '../card-facet-proposals';
import {writeCardFacetInTransaction} from '../card-facet-store';
import {assertDevelopmentSnapshot,readDevelopmentSnapshot,type DevelopmentFacetSnapshot} from '../card-facet-store';

type ReconciliationSelection={model:string;effort:string};
type ReconciliationModel={id:string;label:string;version:string;efforts:string[];defaultEffort:string;isDefault:boolean};
type Payload = Record<string,unknown>;
export async function proposeCardFacets(actor:string,cardId:string,body:Payload,db:Pick<Db,'one'|'pool'>,access:Pick<AccessService,'boardPermission'>,forge:typeof callForgeCodex=callForgeCodex){
  if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(cardId)||!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['source','sourceRevision','targetRevision','request_key'].includes(key))||!['management','development'].includes(String(body.source))||!Number.isSafeInteger(body.sourceRevision)||Number(body.sourceRevision)<1||!Number.isSafeInteger(body.targetRevision)||Number(body.targetRevision)<0||typeof body.request_key!=='string'||!body.request_key.trim()||body.request_key.length>200||body.request_key.includes('\0'))throw new HttpException('Solicitação de facetas inválida.',400);
  const source=body.source as 'management'|'development',target=source==='management'?'development':'management';
  const load=(reader:Pick<Db,'one'>=db)=>reader.one<{board_id:string;environment_id:string;revision:string|number;content:Payload;content_hash:string;target_revision:string|number;target_hash:string}>(`SELECT b.id AS board_id,pe.id AS environment_id,f.revision,f.content,r.content_hash,coalesce((SELECT revision FROM card_facets WHERE card_id=c.id AND facet=$3),0) AS target_revision, coalesce((SELECT r2.content_hash FROM card_facets f2 JOIN card_facet_revisions r2 ON r2.card_id=f2.card_id AND r2.facet=f2.facet AND r2.revision=f2.revision WHERE f2.card_id=c.id AND f2.facet=$3),$4) AS target_hash
    FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN project_environments pe ON pe.id=b.project_environment_id
    JOIN card_facets f ON f.card_id=c.id AND f.facet=$2 JOIN card_facet_revisions r ON r.card_id=f.card_id AND r.facet=f.facet AND r.revision=f.revision
    WHERE c.id=$1 AND b.closed_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[cardId,source,target,createHash('sha256').update('{}').digest('hex')]);
  const check=async(reader:Pick<Db,'one'>=db, revisions=true)=>{
    const row=await load(reader);
    if(!row)throw new HttpException('Cartão ou faceta de origem indisponível.',404);
    if(!await access.boardPermission(row.board_id,actor,'boards.read'))throw new HttpException('Acesso ao quadro negado.',403);
    if(revisions&&(Number(row.revision)!==body.sourceRevision||Number(row.target_revision)!==body.targetRevision))throw new HttpException('A revisão da faceta mudou.',409);
    if(!row.content||typeof row.content!=='object'||Array.isArray(row.content)||!Object.keys(row.content).length||Buffer.byteLength(JSON.stringify(row.content),'utf8')>60000||typeof row.content_hash!=='string'||!/^[a-f0-9]{64}$/.test(row.content_hash))throw new HttpException('Faceta de origem inválida.',409);
    return row;
  };
  const key=body.request_key as string;
  const fingerprint=createHash('sha256').update(JSON.stringify([cardId,source,body.sourceRevision,body.targetRevision])).digest('hex');
  await check(db,false);
  const client=await db.pool.connect();
  let row:Awaited<ReturnType<typeof check>>;
  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM cards WHERE id=$1 FOR UPDATE',[cardId]);
    const inserted=await client.query(`INSERT INTO card_facet_proposal_requests(card_id,actor_id,request_key,fingerprint,status) VALUES($1,$2,$3,$4,'generating') ON CONFLICT DO NOTHING RETURNING *`,[cardId,actor,key,fingerprint]);
    if(!inserted.rows.length){
      const existing=await client.query(`SELECT r.status,r.fingerprint,r.error,p.proposal FROM card_facet_proposal_requests r LEFT JOIN card_facet_proposals p ON p.id=r.proposal_id AND p.card_id=r.card_id AND p.actor_id=r.actor_id WHERE r.card_id=$1 AND r.actor_id=$2 AND r.request_key=$3`,[cardId,actor,key]);
      const saved=existing.rows[0];
      if(!saved||saved.fingerprint!==fingerprint)throw new HttpException('Chave de requisição já utilizada.',409);
      await client.query('COMMIT');
      return {status:saved.status,proposal:saved.proposal??null,error:saved.error??null};
    }
    const reader={one:async <T extends Record<string,unknown>>(sql:string,params:unknown[]=[])=>((await client.query(sql,params)).rows[0]??null) as T|null};
    row=await check(reader);
    await client.query('COMMIT');
  } catch(error){await client.query('ROLLBACK');throw error} finally {client.release()}
  try {
  const result=await forge({actorId:actor,operation:'reconcile_facets',environmentId:row.environment_id,cardId,source,sourceRevision:Number(row.revision),content:row.content},220_000) as Payload;
  const fields=target==='management'?['functional_guidance','objective','expected_result','acceptance_criteria']:['objective','expected_result','acceptance_criteria','functional_summary','delivered_result','scope_impact','components','dependencies'];
  const proposal=result?.proposal as Payload;
  if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).some(key=>!['proposal','source','sourceRevision'].includes(key))||result.source!==source||result.sourceRevision!==Number(row.revision)||!proposal||typeof proposal!=='object'||Array.isArray(proposal)||Object.keys(proposal).length!==fields.length||Object.keys(proposal).some(key=>!fields.includes(key))||fields.some(key=>typeof proposal[key]!=='string'||(proposal[key] as string).length>12000||(proposal[key] as string).includes('\0'))||Buffer.byteLength(JSON.stringify(proposal),'utf8')>60000)throw new HttpException('Resposta de facetas inválida do Forge.',502);
  try{validateFacetProposalContent(target,proposal)}catch{throw new HttpException('Resposta de facetas inválida do Forge.',502)}
    const finalClient=await db.pool.connect();
    try {
      await finalClient.query('BEGIN');
      await finalClient.query('SELECT id FROM cards WHERE id=$1 FOR UPDATE',[cardId]);
      const reader={one:async <T extends Record<string,unknown>>(sql:string,params:unknown[]=[])=>((await finalClient.query(sql,params)).rows[0]??null) as T|null};
      const current=await check(reader);
      if(current.board_id!==row.board_id||current.environment_id!==row.environment_id||current.content_hash!==row.content_hash||current.target_hash!==row.target_hash)throw new HttpException('As facetas mudaram durante a proposta.',409);
      const saved=await createCardFacetProposal(finalClient,cardId,actor,{sourceFacet:source,destinationFacet:target,sourceRevision:Number(row.revision),destinationRevision:Number(row.target_revision),sourceHash:row.content_hash,destinationHash:row.target_hash,proposal,requestKey:key});
      const completed=await finalClient.query(`UPDATE card_facet_proposal_requests SET status='completed',proposal_id=$4,updated_at=now() WHERE card_id=$1 AND actor_id=$2 AND request_key=$3 AND status='generating' RETURNING status`,[cardId,actor,key,saved.id]);
      if(!completed.rows.length)throw new HttpException('Estado da requisição alterado.',409);
      await finalClient.query('COMMIT');
      return {status:'completed',proposal,error:null};
    } catch(error){await finalClient.query('ROLLBACK');throw error} finally {finalClient.release()}
  } catch(error){
    await db.pool.query(`UPDATE card_facet_proposal_requests SET status='failed',error=$4,updated_at=now() WHERE card_id=$1 AND actor_id=$2 AND request_key=$3 AND status='generating'`,[cardId,actor,key,'Não foi possível gerar a proposta.']);
    throw error;
  }
}
const facetIdPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// Stored in the existing failed state so idempotent replay retains the Forge outcome.
const backfillInsufficientError='facet_backfill_insufficient';
const emptyFacetHash=createHash('sha256').update('{}').digest('hex');
export async function facetBackfillInventory(actor:string,environmentId:string,boardId:string,db:Pick<Db,'one'|'query'>,access:Pick<AccessService,'isRoot'|'boardPermission'>){
 if(!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(environmentId)||environmentId.length>100||!facetIdPattern.test(boardId))throw new HttpException('Ambiente ou quadro inválido.',400);
 if(!await access.isRoot(actor))throw new HttpException('Operação restrita ao ROOT.',403);
 const board=await db.one('SELECT id FROM boards WHERE id=$1 AND project_environment_id=$2 AND closed_at IS NULL',[boardId,environmentId]);
 if(!board)throw new HttpException('Quadro não pertence ao ambiente.',404);
 if(!await access.boardPermission(boardId,actor,'boards.read'))throw new HttpException('Acesso ao quadro negado.',403);
 const rows=await db.query<{id:string;card_type_id:string;archived:boolean;source:string}>(`SELECT c.id,layout.card_type_id,(c.archived_at IS NOT NULL) AS archived, f.revision,
  CASE layout.card_type_id WHEN 'business-management' THEN 'management' ELSE 'development' END AS source
  FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
  JOIN card_plugin_layouts layout ON layout.card_id=c.id
  JOIN card_facets f ON f.card_id=c.id AND f.facet=CASE layout.card_type_id WHEN 'business-management' THEN 'management' ELSE 'development' END
  WHERE b.id=$1 AND b.project_environment_id=$2 AND b.closed_at IS NULL AND c.kind IN ('normal','template')
  AND layout.card_type_id IN ('business-management','software-development')
  AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
  AND EXISTS(SELECT 1 FROM card_facets f WHERE f.card_id=c.id AND f.facet=CASE layout.card_type_id WHEN 'business-management' THEN 'management' ELSE 'development' END)
  AND NOT EXISTS(SELECT 1 FROM card_facets f WHERE f.card_id=c.id AND f.facet=CASE layout.card_type_id WHEN 'business-management' THEN 'development' ELSE 'management' END)
  ORDER BY c.id`,[boardId,environmentId]);
 if(!await access.boardPermission(boardId,actor,'boards.read'))throw new HttpException('Acesso ao quadro negado.',403);
 return {environmentId,boardId,counts:{total:rows.length,archived:rows.filter(row=>row.archived).length},cards:rows};
}
export async function generateFacetBackfillBatch(actor:string,body:Payload,db:Pick<Db,'one'|'pool'>,access:Pick<AccessService,'isRoot'|'boardPermission'>,forge:typeof callForgeCodex=callForgeCodex){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==4||Object.keys(body).some(k=>!['environmentId','boardId','cardIds','requestKey'].includes(k))||typeof body.environmentId!=='string'||body.environmentId.length>100||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(body.environmentId)||typeof body.boardId!=='string'||!facetIdPattern.test(body.boardId)||!Array.isArray(body.cardIds)||body.cardIds.length<1||body.cardIds.length>8||body.cardIds.some(id=>typeof id!=='string'||!facetIdPattern.test(id))||new Set(body.cardIds.map(id=>id.toLowerCase())).size!==body.cardIds.length||typeof body.requestKey!=='string'||!body.requestKey.trim()||body.requestKey.length>163||body.requestKey.includes('\0'))throw new HttpException('Solicitação de lote inválida.',400);
 const environmentId=body.environmentId,boardId=body.boardId,ids=body.cardIds as string[],baseKey=body.requestKey;
 const authorize=async()=>{if(!await access.isRoot(actor)||!await access.boardPermission(boardId,actor,'boards.write'))throw new HttpException('Acesso ao quadro negado.',403)};
 await authorize();
 type Snapshot={id:string;source:'management'|'development';revision:string|number;content:Payload;content_hash:string;archived:boolean};
 const load=async(reader:Pick<Db,'one'>,id:string)=>{
  const row=await reader.one<Snapshot>(`SELECT c.id,CASE layout.card_type_id WHEN 'business-management' THEN 'management' ELSE 'development' END AS source,f.revision,f.content,r.content_hash,(c.archived_at IS NOT NULL) AS archived FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN card_plugin_layouts layout ON layout.card_id=c.id JOIN card_facets f ON f.card_id=c.id AND f.facet=CASE layout.card_type_id WHEN 'business-management' THEN 'management' ELSE 'development' END JOIN card_facet_revisions r ON r.card_id=f.card_id AND r.facet=f.facet AND r.revision=f.revision WHERE c.id=$1 AND b.id=$2 AND b.project_environment_id=$3 AND b.closed_at IS NULL AND c.kind='normal' AND layout.card_type_id IN ('business-management','software-development') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) AND NOT EXISTS(SELECT 1 FROM card_facets d WHERE d.card_id=c.id AND d.facet=CASE layout.card_type_id WHEN 'business-management' THEN 'development' ELSE 'management' END)`,[id,boardId,environmentId]);
  if(!row||!row.content||typeof row.content!=='object'||Array.isArray(row.content)||!Object.keys(row.content).length||!Number.isSafeInteger(Number(row.revision))||Number(row.revision)<1||!/^[a-f0-9]{64}$/.test(row.content_hash))throw new HttpException('Cartão ou faceta indisponível.',409);
  return row;
 };
 const snapshots=await Promise.all(ids.map(id=>load(db,id)));
 const cards=snapshots.map(row=>({id:row.id,source:row.source,sourceRevision:Number(row.revision),content:row.content}));
 if(Buffer.byteLength(JSON.stringify(cards),'utf8')>60000)throw new HttpException('Conteúdo do lote excede o limite.',400);
 const client=await db.pool.connect();const pending:Snapshot[]=[],results=new Map<string,Payload>();
 try{
  await client.query('BEGIN');
  for(const row of snapshots){
   await client.query('SELECT id FROM cards WHERE id=$1 FOR UPDATE',[row.id]);
   const key=baseKey+':'+row.id,fingerprint=createHash('sha256').update(JSON.stringify([actor,environmentId,boardId,row.id,row.source,Number(row.revision),row.content_hash,0,emptyFacetHash,row.archived])).digest('hex');
   const inserted=await client.query(`INSERT INTO card_facet_proposal_requests(card_id,actor_id,request_key,fingerprint,status) VALUES($1,$2,$3,$4,'generating') ON CONFLICT DO NOTHING RETURNING *`,[row.id,actor,key,fingerprint]);
   if(inserted.rows.length){
    const reader={one:async <T extends Record<string,unknown>>(sql:string,params:unknown[]=[])=>((await client.query(sql,params)).rows[0]??null) as T|null};
    const current=await load(reader,row.id);if(JSON.stringify(current)!==JSON.stringify(row))throw new HttpException('O cartão mudou.',409);pending.push(row);
   }else{
    const existing=await client.query(`SELECT r.status,r.fingerprint,r.error,p.proposal FROM card_facet_proposal_requests r LEFT JOIN card_facet_proposals p ON p.id=r.proposal_id AND p.card_id=r.card_id AND p.actor_id=r.actor_id WHERE r.card_id=$1 AND r.actor_id=$2 AND r.request_key=$3`,[row.id,actor,key]);
    const saved=existing.rows[0];if(!saved||saved.fingerprint!==fingerprint)throw new HttpException('Chave de requisição já utilizada.',409);const insufficient=saved.status==='failed'&&saved.error===backfillInsufficientError;results.set(row.id,{id:row.id,status:insufficient?'insufficient':saved.status,proposal:saved.proposal??null,error:insufficient?null:saved.error??null});
   }
  }
  await authorize();await client.query('COMMIT');
 }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
 const fail=async(row:Snapshot,insufficient=false)=>{const error=insufficient?backfillInsufficientError:'Não foi possível gerar a proposta.';await db.pool.query(`UPDATE card_facet_proposal_requests SET status='failed',error=$4,updated_at=now() WHERE card_id=$1 AND actor_id=$2 AND request_key=$3 AND status='generating'`,[row.id,actor,baseKey+':'+row.id,error]);results.set(row.id,{id:row.id,status:insufficient?'insufficient':'failed',proposal:null,error:insufficient?null:error})};
 if(pending.length){
  let items:Payload[];
  try{
   const response=await forge({actorId:actor,operation:'reconcile_facets_batch',environmentId,cards:cards.filter(card=>pending.some(row=>row.id===card.id))},220_000) as Payload;
   if(!response||typeof response!=='object'||Array.isArray(response)||Object.keys(response).length!==1||!Array.isArray(response.items)||response.items.length!==pending.length)throw new Error('envelope');
   items=response.items as Payload[];const seen=new Set<string>();
   for(const item of items){if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).length!==3||typeof item.id!=='string'||!pending.some(row=>row.id===item.id)||seen.has(item.id)||!['proposed','insufficient'].includes(String(item.status))||(item.status==='insufficient'&&item.proposal!==null))throw new Error('envelope');seen.add(item.id)}
  }catch{for(const row of pending)await fail(row);return {items:ids.map(id=>results.get(id))}}
  for(const row of pending){
   const item=items.find(value=>value.id===row.id)!;
   try{
    if(item.status==='insufficient'){await fail(row,true);continue}
    const proposal=item.proposal as Payload;validateFacetProposalContent(row.source==='development'?'management':'development',proposal);
    const finalClient=await db.pool.connect();
    try{
     await finalClient.query('BEGIN');await finalClient.query('SELECT id FROM cards WHERE id=$1 FOR UPDATE',[row.id]);await authorize();
     const reader={one:async <T extends Record<string,unknown>>(sql:string,params:unknown[]=[])=>((await finalClient.query(sql,params)).rows[0]??null) as T|null};
     const current=await load(reader,row.id);if(JSON.stringify(current)!==JSON.stringify(row))throw new Error('changed');
     const saved=await createCardFacetProposal(finalClient,row.id,actor,{sourceFacet:row.source,destinationFacet:row.source==='management'?'development':'management',sourceRevision:Number(row.revision),destinationRevision:0,sourceHash:row.content_hash,destinationHash:emptyFacetHash,proposal,requestKey:baseKey+':'+row.id});
     const updated=await finalClient.query(`UPDATE card_facet_proposal_requests SET status='completed',proposal_id=$4,updated_at=now() WHERE card_id=$1 AND actor_id=$2 AND request_key=$3 AND status='generating' RETURNING status`,[row.id,actor,baseKey+':'+row.id,saved.id]);
     if(!updated.rows.length)throw new Error('state');await finalClient.query('COMMIT');results.set(row.id,{id:row.id,status:'completed',proposal,error:null});
    }catch(error){await finalClient.query('ROLLBACK');throw error}finally{finalClient.release()}
   }catch{await fail(row)}
  }
 }
 return {items:ids.map(id=>results.get(id))};
}
export async function applyFacetBackfillBatch(actor:string,body:Payload,db:Pick<Db,'pool'>,access:Pick<AccessService,'isRoot'|'boardPermission'>){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==3||Object.keys(body).some(k=>!['environmentId','boardId','proposalIds'].includes(k))||typeof body.environmentId!=='string'||body.environmentId.length>100||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(body.environmentId)||typeof body.boardId!=='string'||!facetIdPattern.test(body.boardId)||!Array.isArray(body.proposalIds)||body.proposalIds.length<1||body.proposalIds.length>8||body.proposalIds.some(id=>typeof id!=='string'||!facetIdPattern.test(id))||new Set(body.proposalIds.map(id=>id.toLowerCase())).size!==body.proposalIds.length)throw new HttpException('Solicitação de lote inválida.',400);
 const environmentId=body.environmentId,boardId=body.boardId,ids=body.proposalIds as string[];
 const authorize=async()=>{if(!await access.isRoot(actor)||!await access.boardPermission(boardId,actor,'boards.write'))throw new HttpException('Acesso ao quadro negado.',403)};
 await authorize();const items:Payload[]=[];
 for(const id of ids){
  const client=await db.pool.connect();
  try{
   await client.query('BEGIN');
   const found=await client.query(`SELECT p.*,c.kind,layout.card_type_id FROM card_facet_proposals p JOIN cards c ON c.id=p.card_id JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id LEFT JOIN card_plugin_layouts layout ON layout.card_id=c.id WHERE p.id=$1 AND p.actor_id=$2 AND b.id=$3 AND b.project_environment_id=$4 AND b.closed_at IS NULL AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) FOR UPDATE OF c,p`,[id,actor,boardId,environmentId]);
   const p=found.rows[0];if(!p)throw new HttpException('Proposta indisponível.',404);await authorize();const key=`facet-proposal:${id}`;
   if(p.state==='accepted'){
    const prior=await client.query('SELECT facet,revision,content FROM card_facet_revisions WHERE card_id=$1 AND facet=$2 AND request_key=$3 AND actor_id=$4',[p.card_id,p.destination_facet,key,actor]);
    if(!prior.rows.length)throw new HttpException('Revisão aceita indisponível.',409);
    await client.query('COMMIT');items.push({id:p.card_id,proposalId:id,status:'accepted',revision:Number(prior.rows[0].revision)});continue;
   }
   if(p.state!=='proposed')throw new HttpException('Estado da proposta alterado.',409);
   validateProposal({sourceFacet:p.source_facet,destinationFacet:p.destination_facet,sourceRevision:Number(p.source_revision),destinationRevision:Number(p.destination_revision),sourceHash:p.source_hash,destinationHash:p.destination_hash,proposal:p.proposal,requestKey:p.request_key});
   const current=await client.query(`SELECT f.facet,f.revision,r.content_hash FROM card_facets f JOIN card_facet_revisions r ON r.card_id=f.card_id AND r.facet=f.facet AND r.revision=f.revision WHERE f.card_id=$1 AND f.facet IN ($2,$3)`,[p.card_id,p.source_facet,p.destination_facet]);
   const source=current.rows.find(row=>row.facet===p.source_facet),target=current.rows.find(row=>row.facet===p.destination_facet);
   if(p.kind!=='normal'||p.card_type_id!==(p.source_facet==='management'?'business-management':'software-development')||Number(p.destination_revision)!==0||p.destination_hash!==emptyFacetHash||!source||Number(source.revision)!==Number(p.source_revision)||source.content_hash!==p.source_hash||target){
    await transitionCardFacetProposal(client,p.card_id,actor,id,'proposed','obsolete');await client.query('COMMIT');items.push({id:p.card_id,proposalId:id,status:'obsolete'});continue;
   }
   const result=await writeCardFacetInTransaction(client,p.card_id,actor,p.destination_facet,{content:p.proposal,expected_revision:0,request_key:key,reconciliation:{source_facet:p.source_facet,source_revision:Number(p.source_revision),source_hash:p.source_hash,provenance:{summary:`Proposta ${id}`}}});
   await transitionCardFacetProposal(client,p.card_id,actor,id,'proposed','accepted');await client.query('COMMIT');items.push({id:p.card_id,proposalId:id,status:'accepted',revision:result.revision});
  }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
 }
 return {items};
}
export async function manageFacetProposals(actor:string,cardId:string,proposalId:string|null,body:Payload|null,db:Pick<Db,'pool'>,access:Pick<AccessService,'boardPermission'> & Partial<Pick<AccessService,'isRoot'>>,decision?:'accepted'|'rejected'){
 if(!facetIdPattern.test(cardId)||(proposalId!==null&&!facetIdPattern.test(proposalId)))throw new HttpException('Identificador inválido.',400);
 if(decision && (!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).some(k=>!['expected_source_revision','expected_destination_revision'].includes(k)) || !Number.isSafeInteger(body.expected_source_revision) || Number(body.expected_source_revision)<1 || !Number.isSafeInteger(body.expected_destination_revision) || Number(body.expected_destination_revision)<0))throw new HttpException('Revisões esperadas inválidas.',400);
 const eligible=`FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id WHERE c.id=$1 AND b.closed_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`;
 const active=decision?' AND l.archived_at IS NULL AND c.archived_at IS NULL':'';
 const initial=await db.pool.query(`SELECT b.id AS board_id ${eligible}${active}`,[cardId]);
 if(!initial.rows.length)throw new HttpException('Cartão indisponível.',404);
 const boardId=initial.rows[0].board_id;
 if(!await access.boardPermission(boardId,actor,decision?'boards.write':'boards.read'))throw new HttpException('Acesso ao quadro negado.',403);
 if(!decision){
  const result=await db.pool.query(`SELECT p.* FROM card_facet_proposals p JOIN (SELECT c.id ${eligible} AND b.id=$3) authorized ON authorized.id=p.card_id WHERE p.actor_id=$2 ORDER BY p.created_at DESC,p.id DESC`,[cardId,actor,boardId]);
  return result.rows;
 }
 const client=await db.pool.connect();
 try {
  await client.query('BEGIN');
  const card=await client.query(`SELECT b.id AS board_id ${eligible}${active} AND b.id=$2 FOR UPDATE OF c`,[cardId,boardId]);
  if(!card.rows.length)throw new HttpException('Cartão indisponível.',404);
  const found=await client.query('SELECT * FROM card_facet_proposals WHERE id=$1 AND card_id=$2 AND actor_id=$3 FOR UPDATE',[proposalId,cardId,actor]);
  const p=found.rows[0];
  if(!p)throw new HttpException('Proposta indisponível.',404);
  if(Number(p.source_revision)!==body!.expected_source_revision || Number(p.destination_revision)!==body!.expected_destination_revision)throw new HttpException('Revisões da proposta divergentes.',409);
  if(decision==='rejected'){
   const result=await transitionCardFacetProposal(client,cardId,actor,proposalId!,'proposed','rejected');
   await client.query('COMMIT');return result;
  }
  const key=`facet-proposal:${proposalId}`;
  if(p.state==='accepted'){
   const prior=await client.query('SELECT facet,revision,content FROM card_facet_revisions WHERE card_id=$1 AND facet=$2 AND request_key=$3 AND actor_id=$4',[cardId,p.destination_facet,key,actor]);
   if(!prior.rows.length)throw new HttpException('Revisão aceita indisponível.',409);
   await client.query('COMMIT');return {...prior.rows[0],revision:Number(prior.rows[0].revision)};
  }
  if(p.state!=='proposed')throw new HttpException('Estado da proposta alterado.',409);
  validateProposal({sourceFacet:p.source_facet,destinationFacet:p.destination_facet,sourceRevision:Number(p.source_revision),destinationRevision:Number(p.destination_revision),sourceHash:p.source_hash,destinationHash:p.destination_hash,proposal:p.proposal,requestKey:p.request_key});
  const current=await client.query(`SELECT f.facet,f.revision,f.content,r.content_hash FROM card_facets f JOIN card_facet_revisions r ON r.card_id=f.card_id AND r.facet=f.facet AND r.revision=f.revision WHERE f.card_id=$1 AND f.facet IN ($2,$3)`,[cardId,p.source_facet,p.destination_facet]);
  const source=current.rows.find(row=>row.facet===p.source_facet),target=current.rows.find(row=>row.facet===p.destination_facet);
  if(!source || Number(source.revision)!==Number(p.source_revision) || source.content_hash!==p.source_hash || Number(target?.revision||0)!==Number(p.destination_revision) || (target?.content_hash||emptyFacetHash)!==p.destination_hash)throw new HttpException('As facetas mudaram.',409);
  const result=await writeCardFacetInTransaction(client,cardId,actor,p.destination_facet,{content:{...(target?.content||{}),...p.proposal},expected_revision:Number(p.destination_revision),request_key:key,reconciliation:{source_facet:p.source_facet,source_revision:Number(p.source_revision),source_hash:p.source_hash,provenance:{summary:`Proposta ${proposalId}`}}},{allowReplacement:true});
  await transitionCardFacetProposal(client,cardId,actor,proposalId!,'proposed','accepted');
  await client.query('COMMIT');return result;
 }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
}
export interface ReconciliationRunEvidence {
  status:string;
  action:string;
  freshness:string;
  integrityVerified?:boolean;
  fileScopeEvidence?:{
    status:string;
    version?:number;
    truncated?:boolean;
    files?:Array<{
      status:string;
      before?:{mode?:number;bytes?:number}|null;
      after?:{mode?:number;bytes?:number}|null;
      content_status?:string;
      content?:{before?:string|null;after?:string|null;format?:string;patch?:string;redacted:boolean};
    }>;
  } | null;
}

// integrityVerified must come from the existing evidence verification boundary.
export function classifyReconciliationEvidence(run:ReconciliationRunEvidence):'eligible'|'blocked' {
  const evidence=run.fileScopeEvidence;
  if(run.action!=='implement-feature'||run.status!=='success'||run.freshness!=='current'||run.integrityVerified!==true||
    !evidence||evidence.status!=='available'||evidence.truncated!==false||!Array.isArray(evidence.files))return 'blocked';
  for(const file of evidence.files){
    const content=file?.content;
    if(file?.content_status!=='available'||!content||content.redacted!==false)return 'blocked';
    if(evidence.version===2){
      if(!['new','removed','modified'].includes(file.status)||content.format!=='complete_hunks'||typeof content.patch!=='string')return 'blocked';
      continue;
    }
    if(evidence.version!==undefined&&evidence.version!==1)return 'blocked';
    if(file.status==='new'){
      if(content.before!==null||typeof content.after!=='string')return 'blocked';
    }else if(file.status==='removed'){
      if(typeof content.before!=='string'||content.after!==null)return 'blocked';
    }else if(file.status==='modified'){
      if(typeof content.before!=='string'||typeof content.after!=='string')return 'blocked';
    }else return 'blocked';
  }
  return 'eligible';
}
export function assertRealReconciliationActor(headers:Record<string,unknown>){
  if(headers['x-orbit-profile-simulation']!==undefined||headers['x-orbit-act-as']!==undefined)throw new HttpException('A reconciliação exige a identidade real do ator.',403);
}
export function postRunCoverageComplete(truncated:boolean,context:{reviewed:boolean;indexedCount:number}){
  return !truncated&&context.reviewed&&context.indexedCount>0;
}
// The caller supplies the authenticated actor and the existing reconciliation boundary.
export async function reconcileCompletedRun(actor:string,runId:unknown,executions:Pick<CardExecutionService,'runDetail'>,db:Pick<Db,'one'>,reconcile:(body:Payload)=>Promise<unknown>){
  if(typeof runId!=='string')throw new HttpException('Run inválido.',400);
  const run=await executions.runDetail(runId,actor);
  const blocked=(reason:string)=>({state:'blocked' as const,reason});
  if(run.user_id!==actor)return blocked('A execução pertence a outro ator.');
  const metadata=(run as unknown as Payload).metadata as Payload|undefined;
  if(!metadata?.forge_remote||typeof metadata.forge_remote!=='object')return blocked('A execução não está vinculada ao Forge.');
  if(run.action!=='implement-feature'||run.status!=='success'||(run as unknown as Payload).freshness!=='current')return blocked('A execução não está concluída e atual.');
  const source=await db.one<{title:string;description:string;environment_id:string;board_id:string}>(`SELECT c.title,coalesce(c.description,'') AS description,b.project_environment_id AS environment_id,b.id AS board_id
    FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
    JOIN project_environments pe ON pe.id=b.project_environment_id
    JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development'
    WHERE c.id=$1 AND b.closed_at IS NULL AND NOT b.is_inbox AND NOT b.is_collection AND l.archived_at IS NULL
      AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[run.card_id]);
  if(!source)return blocked('O card de origem não pertence a um quadro de desenvolvimento válido.');
  const output=verifiedRunOutput((run as unknown as Payload).output) as Payload|null;
  const evidence=output?.fileScopeEvidence as ReconciliationRunEvidence['fileScopeEvidence'];
  if(classifyReconciliationEvidence({action:run.action,status:run.status,freshness:String((run as unknown as Payload).freshness),integrityVerified:typeof output?.fileScopeEvidenceHash==='string',fileScopeEvidence:evidence})!=='eligible')return blocked('A evidência da execução é inválida ou incompleta.');
  const files=evidence!.files!;
  if(files.length===0){
    const promptHash=createHash('sha256').update(`reconcile-run:no-impact:${runId}:${run.card_id}`).digest('hex');
    const result={state:'complete',impact:'no-impact',boardId:source.board_id,cards:[]};
    const inserted=await db.one<{id:string}>(`INSERT INTO codex_reconciliation_runs(actor_id,environment_id,board_id,request_key,prompt_hash,prompt_text,execute_requested,status,result)
      VALUES($1,$2,$3,$4,$5,$6,false,'completed',$7::jsonb) ON CONFLICT(actor_id,request_key) DO NOTHING RETURNING id`,
      [actor,source.environment_id,source.board_id,runId,promptHash,'Reconciliação pós-execução sem alterações.',JSON.stringify(result)]);
    if(inserted)return result;
    const existing=await db.one<{environment_id:string;board_id:string;prompt_hash:string;execute_requested:boolean;status:string;result:Payload}>('SELECT environment_id,board_id,prompt_hash,execute_requested,status,result FROM codex_reconciliation_runs WHERE actor_id=$1 AND request_key=$2',[actor,runId]);
    if(!existing||existing.environment_id!==source.environment_id||existing.board_id!==source.board_id||existing.prompt_hash!==promptHash||existing.execute_requested||existing.status!=='completed')throw new HttpException('A chave desta reconciliação já foi usada com outra solicitação.',409);
    return {...existing.result,replayed:true};
  }
  const prompt=redactContext(`Reconcilie as demandas técnicas afetadas pela execução.\nCard fonte: ${source.title}\nDescrição: ${source.description}\nAlterações: ${JSON.stringify(files.map(file=>({path:(file as unknown as Payload).path,status:file.status,...(evidence!.version===2?{before:file.before?{mode:file.before.mode,bytes:file.before.bytes}:null,after:file.after?{mode:file.after.mode,bytes:file.after.bytes}:null}:{}),content:file.content})))}\nHunks completos representam trechos de todas as alterações, com contexto limitado; não representam arquivos inteiros. Evidências históricas before/after representam arquivos inteiros.`);
  if(prompt.length>20_000)return blocked('A evidência excede o limite de contexto da reconciliação.');
  return reconcile({environmentId:source.environment_id,requestKey:runId,excludeCardIds:[run.card_id],execute:false,prompt});
}
export async function readReconciliationRun(actor:string,runId:string,db:Pick<Db,'one'>,access:Pick<AccessService,'boardPermission'>,executions:Pick<CardExecutionService,'card'>){
  const row=await db.one<{board_id:string;status:string;result:Payload;updated_at:Date|string}>('SELECT board_id,status,result,updated_at FROM codex_reconciliation_runs WHERE actor_id=$1 AND request_key=$2',[actor,runId]);
  if(!row)throw new HttpException('Reconciliação não encontrada.',404);
  if(!await access.boardPermission(row.board_id,actor,'boards.read'))throw new HttpException('Acesso ao quadro negado.',403);
  const cards=Array.isArray(row.result?.cards)?row.result.cards:[];
  for(const item of cards){
    if(!item||typeof item!=='object'||typeof item.id!=='string')throw new HttpException('Resultado de reconciliação inválido.',409);
    if(item.state==='failed'&&/^new-\d+$/.test(item.id))continue;
    const card=await executions.card(item.id,actor);
    if(card.board_id!==row.board_id)throw new HttpException('Acesso ao card negado.',403);
  }
  if(row.status==='applying'){
    const updatedAt=new Date(row.updated_at).getTime();
    if(!Number.isFinite(updatedAt)||Date.now()-updatedAt>=180_000)return {...row.result,state:'blocked',persistedStatus:'applying',reason:'A reconciliação está sem progresso há pelo menos 3 minutos ou sua atualização é inválida. Revise o quadro antes de repetir.'};
    return {...row.result,state:'pending'};
  }
  return {...row.result,state:row.status==='completed'?'complete':row.result?.reviewRequired===true?'review_required':'blocked'};
}
export async function authorizeReconciliationRun(actor:string,service:Pick<CodexIdeService,'authorize'>,work:()=>Promise<unknown>){
  await service.authorize(actor,true);
  return work();
}
type Session = {id:string;projectId:string;title:string;createdAt:string;environmentId:string;boardId:string};
type ReconciliationHistoryEntry={role:'user';text:string}|{role:'assistant';summary:string;cards:Array<{id:string;title:string;state:string;version?:{from:number|null;to:number|null}}>};
// The planning view renders text from thread items. Only project fields that are
// needed by that view; never forward arbitrary app-server payloads.
function planningText(value:unknown,limit=4000){
  if(typeof value!=='string')return '';
  return value.replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/gi,'[REDACTED]')
    .replace(/\bBearer\s+[^\s,;"']+/gi,'Bearer [REDACTED]')
    .replace(/\b(?:sk-|ghp_|glpat-|xox[baprs]-)[A-Za-z0-9_-]{12,}/gi,'[REDACTED]')
    .replace(/((?:[\w.-]*(?:password|secret|token|credential|api[_-]?key|authorization|private[_-]?key))["']?\s*[:=]\s*["']?)[^\s,"';]+/gi,'$1[REDACTED]')
    .slice(0,limit);
}
function planningRead(value:unknown,sessionId:string){
  const response=value as Payload;
  const thread=response?.thread as Payload;
  if(!thread||thread.id!==sessionId||!Array.isArray(thread.turns))throw new HttpException('Resposta inválida do Forge.',502);
  let remainingItems=200;
  const turns=thread.turns.slice(-100).reverse().flatMap((raw:unknown)=>{
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return [];
    const turn=raw as Payload;
    if(typeof turn.id!=='string'||!Array.isArray(turn.items))return [];
    const selected=remainingItems?turn.items.slice(-remainingItems):[];
    remainingItems-=selected.length;
    const items=selected.flatMap((rawItem:unknown)=>{
      if(!rawItem||typeof rawItem!=='object'||Array.isArray(rawItem))return [];
      const item=rawItem as Payload;
      if(typeof item.id!=='string'||typeof item.type!=='string')return [];
      const type=planningText(item.type,80);
      let text=planningText(item.text);
      if(!text&&Array.isArray(item.content))text=planningText(item.content.slice(0,50).map((part:unknown)=>part&&typeof part==='object'?(part as Payload).text:'').filter(part=>typeof part==='string').join(''));
      if(['commandExecution','command_execution','mcpToolCall','mcp_tool_call','toolCall','tool_call'].includes(type)){
        const result=item.result&&typeof item.result==='object'&&!Array.isArray(item.result)?item.result as Payload:null;
        const resultContent=Array.isArray(result?.content)?result.content.slice(0,50).map((part:unknown)=>part&&typeof part==='object'?(part as Payload).text:'').filter(part=>typeof part==='string').join('\n'):'';
        const parts=[planningText(item.command,1000),planningText(item.server,200),planningText(item.tool,200),planningText(item.status,100),planningText(item.aggregatedOutput??item.aggregated_output??item.output??resultContent,2000),text].filter(Boolean);
        text=parts.join('\n');
      }
      return text?[{id:planningText(item.id,200),type,text}]:[];
    });
    return [{id:planningText(turn.id,200),status:planningText(turn.status,100),items}];
  }).reverse();
  const partials=Array.isArray(response.partials)?response.partials.slice(-200).flatMap((raw:unknown)=>{
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return [];
    const part=raw as Payload;
    return typeof part.id==='string'&&typeof part.text==='string'?[{id:planningText(part.id,200),text:planningText(part.text)}]:[];
  }):[];
  return {thread:{id:planningText(thread.id,200),turns},activeTurnId:typeof response.activeTurnId==='string'?planningText(response.activeTurnId,200):null,partials};
}
export function validateReconciliationChanges(changes:unknown[],candidates:Map<string,{id:string;revision:number;developmentSnapshot:DevelopmentFacetSnapshot}>) {
  const ids=new Set<string>();
  for(const raw of changes){
    if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new HttpException('O Forge retornou uma mudança inválida.',502);
    const change=raw as Payload;
    if(change.type!=='update_development'||Object.keys(change).some(key=>!['type','cardId','expectedCardRevision','expectedDevelopmentRevision','expectedDevelopmentHash','patch','reason'].includes(key))||typeof change.reason!=='string'||!change.reason.trim()||change.reason.length>1000)throw new HttpException('O Forge retornou uma mudança fora do contrato técnico.',502);
    if(typeof change.cardId!=='string'||!candidates.has(change.cardId)||ids.has(change.cardId))throw new HttpException('O Forge referenciou um card fora do contexto ou repetido.',502);
    const card=candidates.get(change.cardId)!;ids.add(change.cardId);
    const snapshot=card.developmentSnapshot,patch=change.patch;
    if(!Number.isSafeInteger(change.expectedCardRevision)||Number(change.expectedCardRevision)!==card.revision||!Number.isSafeInteger(change.expectedDevelopmentRevision)||Number(change.expectedDevelopmentRevision)!==snapshot.revision||change.expectedDevelopmentHash!==snapshot.content_hash||!patch||typeof patch!=='object'||Array.isArray(patch)||Object.getPrototypeOf(patch)!==Object.prototype||!Object.keys(patch as object).length||Object.keys(patch as object).some(key=>['title','description'].includes(key)||key.includes('\0'))||Buffer.byteLength(JSON.stringify(patch),'utf8')>20_000)throw new HttpException('Revisão, hash ou patch técnico inválido.',502);
    const merged={...snapshot.content,...patch as Record<string,unknown>};
    assertDevelopmentSnapshot({...snapshot,content:merged},snapshot.revision);
  }
  return ids;
}

const reconciliationStopWords=new Set(['para','por','com','sem','uma','umas','uns','dos','das','que','como','mais','menos','sobre','entre','pela','pelo','pelas','pelos','esta','esse','essa','isso','aqui','ali','onde','quando','deve','devem','deveria','ser','ter','tem','têm','fazer','feito','fazer','inclua','incluindo','usar','usando','quero','precisa','precisam','atualizar','reconciliar','sistema','ambiente','projeto','demanda','card','cards']);

function reconciliationSearchQuery(prompt:string){
  const terms=[...new Set(prompt.normalize('NFC').toLocaleLowerCase('pt-BR').match(/[\p{L}\p{N}]{3,}/gu)||[])].filter(term=>!reconciliationStopWords.has(term)).slice(0,20);
  return terms.length?terms.join(' | '):null;
}

function reconciliationExplicitTitles(prompt:string){
  const titles=new Set<string>();
  for(const match of prompt.matchAll(/["“”«»](.{3,300}?)["“”«»]/gu)){
    const title=match[1].normalize('NFC').trim();
    if(title)titles.add(title);
  }
  return [...titles].slice(0,8);
}

@Injectable()
export class CodexIdeService {
  private autorunActive=false;
  private autorunReady=false;
  private autorunStopped=false;
  private autorunTimer?:ReturnType<typeof setTimeout>;
  private autorunWork?:Promise<void>;
  constructor(
    @Inject(Db) private db:Db,
    @Inject(AccessService) private access:AccessService,
    @Inject(PluginRegistry) private plugins:PluginRegistry,
    @Inject(ProjectRegistry) private projects:ProjectRegistry,
    @Optional() @Inject(CardExecutionService) private executions?:CardExecutionService,
  ){}

  onModuleInit(){this.scheduleAutorun(0);}
  async onModuleDestroy(){
    this.autorunStopped=true;
    this.autorunReady=false;
    if(this.autorunTimer)clearTimeout(this.autorunTimer);
    await this.autorunWork;
  }
  private scheduleAutorun(delay:number){
    if(this.autorunStopped)return;
    this.autorunTimer=setTimeout(()=>{
      this.autorunWork=(async()=>{
        try{
          const origin=process.env.ORBIT_FORGE_CODEX_ORIGIN||'';
          const url=new URL(origin);
          const loopback=process.env.ORBIT_ENV==='development'&&process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP==='1'&&/^http:\/\/(?:127\.0\.0\.1|\[::1\])(?::[0-9]+)?\/?$/.test(origin);
          if(!this.executions||String(orbitContextRuntime)!=='prod'||!this.plugins.isEnabled('codex-ide')||(!loopback&&url.protocol!=='https:')||url.username||url.password||url.pathname!=='/'||url.search||url.hash||(process.env.ORBIT_FORGE_CODEX_SECRET||'').length<32)throw new Error('Gateway de execução indisponível.');
          await this.db.query('SELECT q.run_id,q.error_stage,q.error,q.updated_at,q.development_facet_revision,q.development_facet_captured_at,p.enabled FROM codex_autorun_queue q CROSS JOIN codex_autorun_preferences p LIMIT 0');
          if(this.autorunStopped)return;
          this.autorunReady=true;
          await this.processAutorun();
        }catch{this.autorunReady=false;}
      })().finally(()=>{this.autorunWork=undefined;this.scheduleAutorun(2000);});
    },delay);
    this.autorunTimer.unref();
  }

  async processAutorun(){
    if(this.autorunActive||!this.executions)return;
    this.autorunActive=true;
    const client=await this.db.pool.connect().catch(error=>{this.autorunActive=false;throw error});
    let locked=false;
    try{
      locked=(await client.query<{locked:boolean}>("SELECT pg_try_advisory_lock(hashtext('orbit:codex-autorun-worker')) AS locked")).rows[0]?.locked===true;
      if(!locked)return;
      // The session lock survives the transaction and covers dispatch. A crash releases it;
      // the stable request key then recovers any run committed before the crash.
      await client.query('BEGIN');
      const row=(await client.query<{id:string;user_id:string;card_id:string;card_revision:number;development_facet_revision:string|null;run_id:string|null}>(`WITH RECURSIVE hierarchy AS (
        SELECT c.id,ARRAY[c.position] AS path,ARRAY[c.id] AS visited FROM cards c
        WHERE NOT EXISTS (SELECT 1 FROM structured_view_parents p WHERE p.card_id=c.id)
        UNION ALL SELECT c.id,h.path||c.position,h.visited||c.id FROM hierarchy h
        JOIN structured_view_parents p ON p.parent_card_id=h.id JOIN cards c ON c.id=p.card_id
        WHERE NOT c.id=ANY(h.visited)
      ) SELECT q.id,q.user_id,q.card_id,q.card_revision,q.development_facet_revision,q.run_id FROM codex_autorun_queue q
        JOIN cards c ON c.id=q.card_id JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
        LEFT JOIN LATERAL (SELECT path FROM hierarchy WHERE id=c.id ORDER BY path LIMIT 1) h ON true
        WHERE q.status IN ('queued','running')
        ORDER BY CASE WHEN q.run_id IS NULL THEN 0 ELSE 1 END,CASE WHEN q.run_id IS NOT NULL THEN q.updated_at END,b.title,b.id,l.position,l.id,COALESCE(h.path,ARRAY[c.position]),c.id,q.card_revision
        LIMIT 1 FOR UPDATE OF q SKIP LOCKED`)).rows[0];
      if(row)await client.query("UPDATE codex_autorun_queue SET status='running',updated_at=now() WHERE id=$1",[row.id]);
      await client.query('COMMIT');
      if(!row)return;
      const key=`autorun:${row.user_id}:${row.card_id}:${row.card_revision}`;
      let run=await this.db.one<{id:string;status:string;stage:string;error:string|null}>('SELECT id,status,stage,error FROM card_runs WHERE card_id=$1 AND user_id=$2 AND card_revision=$3 AND request_key=$4',[row.card_id,row.user_id,row.card_revision,key]);
      try{
        if(!run){
          const eligible=await this.db.one<{id:string;development_facet_revision:string}>(`SELECT c.id,development_facet.revision AS development_facet_revision FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
            JOIN codex_autorun_preferences p ON p.user_id=$2 AND p.enabled
            JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development'
            WHERE c.id=$1 AND c.card_revision=$3 AND c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL
            AND b.project_environment_id IS NOT NULL AND c.kind IN ('normal','template')
            AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
            AND ($4::bigint IS NULL OR development_facet.revision=$4::bigint)`,[row.card_id,row.user_id,row.card_revision,row.development_facet_revision]);
          if(!eligible)throw new HttpException('Autorun cancelado: preferência, cartão ou revisão não são mais elegíveis.',409);
          await this.authorize(row.user_id,true);
          await this.access.account(row.user_id);
          await this.access.require(row.user_id,'projects.read');
          const facetRevision=Number(eligible.development_facet_revision);
          if(!Number.isSafeInteger(facetRevision)||facetRevision<1)throw new HttpException('Autorun cancelado: revisão de Desenvolvimento inválida.',409);
          // Older queued rows did not capture a facet revision. Record the first eligible revision before dispatch.
          if(row.development_facet_revision===null)await this.db.query('UPDATE codex_autorun_queue SET development_facet_revision=$2,development_facet_captured_at=now() WHERE id=$1 AND development_facet_revision IS NULL',[row.id,facetRevision]);
          const dispatched=await this.executions.enqueue(row.card_id,row.user_id,{request_key:key,expected_card_revision:row.card_revision,expected_development_facet_revision:facetRevision});
          run=await this.db.one('SELECT id,status,stage,error FROM card_runs WHERE id=$1',[dispatched.id]);
          if(!run)throw new Error('Execução registrada não encontrada.');
        }
        if(run.status==='queued'||run.status==='running'){
          try{await this.executions.runDetail(run.id,row.user_id);}
          catch(error){console.error('Não foi possível atualizar o autorun.',error);}
          run=await this.db.one('SELECT id,status,stage,error FROM card_runs WHERE id=$1',[run.id])||run;
        }
        await this.db.query('UPDATE codex_autorun_queue SET run_id=$2,status=$3,error_stage=$4,error=$5,updated_at=now() WHERE id=$1',[row.id,run.id,run.status,run.stage,run.error]);
      }catch(error){
        // enqueue may have committed the run before reporting a dispatch error.
        const existing=await this.db.one<{id:string;status:string;stage:string;error:string|null}>('SELECT id,status,stage,error FROM card_runs WHERE card_id=$1 AND user_id=$2 AND card_revision=$3 AND request_key=$4',[row.card_id,row.user_id,row.card_revision,key]);
        await this.db.query("UPDATE codex_autorun_queue SET run_id=$2,status=$3,error_stage=$4,error=$5,updated_at=now() WHERE id=$1",[row.id,existing?.id||null,existing?.status||'failed',existing?.stage||'validation',existing?.error||((error instanceof Error?error.message:'Falha no autorun').slice(0,500))]);
      }
    }catch(error){await client.query('ROLLBACK').catch(()=>undefined);this.autorunReady=false;throw error;}
    finally{if(locked)await client.query("SELECT pg_advisory_unlock(hashtext('orbit:codex-autorun-worker'))").catch(()=>undefined);client.release();this.autorunActive=false;}
  }

  async authorize(user:string,write=false){
    assertAiCodeDevelopmentAllowed(orbitContextRuntime);
    if(!user)throw new HttpException('Autenticação necessária.',401);
    if(!this.plugins.isEnabled('codex-ide'))throw new HttpException('O painel Codex está desativado.',409);
    await this.access.require(user,write?'codex.ide.write':'codex.ide.read');
    if(write)await this.access.require(user,'ai.write');
  }

  async facetProposal(user:string,id:string,body:Payload){
    return proposeCardFacets(user,id,body,this.db,this.access);
  }

  async listFacetProposals(user:string,id:string){return manageFacetProposals(user,id,null,null,this.db,this.access);}
  async generateFacetBackfillBatch(user:string,body:Payload){return generateFacetBackfillBatch(user,body,this.db,this.access);}
  async applyFacetBackfillBatch(user:string,body:Payload){return applyFacetBackfillBatch(user,body,this.db,this.access);}
  async facetBackfillInventory(user:string,environmentId:string,boardId:string){return facetBackfillInventory(user,environmentId,boardId,this.db,this.access);}
  async decideFacetProposal(user:string,id:string,proposalId:string,body:Payload,decision:'accepted'|'rejected'){return manageFacetProposals(user,id,proposalId,body,this.db,this.access,decision);}

  async autorunPreference(user:string){
    const row=await this.db.one<{enabled:boolean}>('SELECT enabled FROM codex_autorun_preferences WHERE user_id=$1',[user]);
    return {available:this.autorunReady,enabled:row?.enabled===true};
  }

  async setAutorunPreference(user:string,body:Payload){
    if(!body||Object.keys(body).length!==1||typeof body.enabled!=='boolean')throw new HttpException('Informe apenas a preferência de autorun.',400);
    if(body.enabled&&!this.autorunReady)throw new HttpException('O worker de autorun está indisponível.',503);
    await this.db.query('INSERT INTO codex_autorun_preferences(user_id,enabled) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET enabled=EXCLUDED.enabled,updated_at=now()',[user,body.enabled]);
    return {available:this.autorunReady,enabled:body.enabled};
  }

  async cardAutorunQueue(user:string){
    const rows=await this.db.query<{board_id:string}>(`WITH RECURSIVE hierarchy AS (
      SELECT c.id,ARRAY[c.position] AS path,ARRAY[c.id] AS visited
      FROM cards c WHERE NOT EXISTS (SELECT 1 FROM structured_view_parents p WHERE p.card_id=c.id)
      UNION ALL
      SELECT c.id,h.path||c.position,h.visited||c.id FROM hierarchy h
      JOIN structured_view_parents p ON p.parent_card_id=h.id JOIN cards c ON c.id=p.card_id
      WHERE NOT c.id=ANY(h.visited)
    ) SELECT q.id,q.card_id,q.card_revision,q.development_facet_revision,q.development_facet_captured_at,q.status,q.created_at,
      c.card_revision AS current_card_revision,c.title,l.id AS list_id,l.title AS list_title,
      b.id AS board_id,b.title AS board_title
      FROM codex_autorun_queue q JOIN cards c ON c.id=q.card_id
      JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      LEFT JOIN hierarchy h ON h.id=c.id WHERE q.user_id=$1
      ORDER BY b.title,b.id,l.position,l.id,COALESCE(h.path,ARRAY[c.position]),c.id,q.card_revision`,[user]);
    const permissions=new Map<string,boolean>();
    const items=[];
    for(const row of rows){
      if(!permissions.has(row.board_id))permissions.set(row.board_id,await this.access.boardPermission(row.board_id,user,'boards.read'));
      if(permissions.get(row.board_id))items.push(row);
    }
    return {available:this.autorunReady,items};
  }

  async authorizeWorkspaceRun(payload:Payload){
    const actorId=payload.actorId;
    if(typeof actorId!=='string')throw new HttpException('Identidade de execução inválida.',400);
    assertAiCodeDevelopmentAllowed(orbitContextRuntime);
    await this.access.account(actorId);await this.access.require(actorId,'ai.write');await this.access.require(actorId,'projects.read');
    if(!this.executions)throw new HttpException('Validador de execução do Workspace indisponível.',503);
    if(payload.operation==='bridge_exchange'||payload.operation==='bridge_close')return this.executions.exchangeForgeBridge(payload);
    return this.executions.authorizeForgeRun(payload);
  }

  private async storedSessions(user:string){
    const row=await this.db.one<{sessions:Record<string,Session>}>(
      "SELECT preferences->'forgePlanningSessions' AS sessions FROM users WHERE id=$1",[user]);
    return Object.values(row?.sessions||{});
  }

  async catalog(user:string){
    const environments=await this.reconciliationTargets(user);
    const planning=await Promise.all(environments.map(async({id,name,board_id,board_title,ai_default_project_id})=>{
      if(!ai_default_project_id)return {id,name,boardId:board_id,boardTitle:board_title,planningAvailable:false};
      try{
        const project=await this.projects.get(ai_default_project_id,user);
        return {id,name,boardId:board_id,boardTitle:board_title,planningAvailable:true,projectName:project.name};
      }catch{return {id,name,boardId:board_id,boardTitle:board_title,planningAvailable:false};}
    }));
    return {environments:planning};
  }

  async reconciliationTargets(user:string){
    await this.authorize(user,false);await this.access.require(user,'projects.read');
    const rows=await this.db.query<{id:string;name:string;board_id:string;board_title:string;ai_default_project_id:string|null}>(`SELECT pe.id,pe.name,b.id AS board_id,b.title AS board_title,b.ai_default_project_id
      FROM project_environments pe JOIN boards b ON b.project_environment_id=pe.id
      WHERE NOT b.is_inbox AND NOT b.is_collection AND b.closed_at IS NULL
      ORDER BY pe.name,pe.id`);
    const targets=[];
    for(const row of rows)if(await this.access.boardPermission(row.board_id,user,'boards.write'))targets.push(row);
    return targets;
  }

  private async forgeReconciliationModels(user:string){
    const actor=await this.db.one<{email:string}>(`SELECT email FROM users WHERE id=$1`,[user]);
    if(!actor?.email)throw new HttpException('A identidade do usuário está indisponível para o Forge.',503);
    return await callForgeCodex({actorId:user,actorEmail:actor.email,operation:'reconciliation_models'},70_000) as {models:ReconciliationModel[]};
  }

  async modelsForAi(user:string){
    const actor=await this.db.one<{email:string}>(`SELECT email FROM users WHERE id=$1`,[user]);
    if(!actor?.email)throw new HttpException('A identidade do usuário está indisponível para o Forge.',503);
    const {models}=await callForgeCodex({actorId:user,actorEmail:actor.email,operation:'model_catalog'},70_000) as {models:ReconciliationModel[]};
    if(!Array.isArray(models))throw new HttpException('O Forge retornou um catálogo de modelos inválido.',502);
    return models.map(model=>({id:model.id,name:model.label,version:model.version,reasoningEfforts:model.efforts,defaultReasoningEffort:model.defaultEffort,isDefault:model.isDefault}));
  }

  private async validateReconciliationSelection(user:string,body:Payload):Promise<ReconciliationSelection|undefined>{
    const {model,effort}=body;
    if(model===undefined&&effort===undefined)return undefined;
    if(typeof model!=='string'||typeof effort!=='string'||!model||!effort||model.length>160||effort.length>32)throw new HttpException('Informe um modelo e esforço do catálogo do Forge.',400);
    const {models}=await this.forgeReconciliationModels(user);
    if(!models.find(option=>option.id===model)?.efforts.includes(effort))throw new HttpException('Modelo ou esforço indisponível. Atualize as opções do Forge e selecione outra combinação.',409);
    return {model,effort};
  }

  private async authorizeReconciliationPreference(user:string,environmentId:string){
    if(!(await this.reconciliationTargets(user)).some(target=>target.id===environmentId))throw new HttpException('Você não pode reconciliar demandas neste ambiente.',403);
  }

  async reconciliationOptions(user:string,environmentId:string){
    await this.authorizeReconciliationPreference(user,environmentId);
    const catalog=await this.forgeReconciliationModels(user);
    const row=await this.db.one<{selection:ReconciliationSelection|null}>(
      "SELECT preferences->'codexReconciliation'->$2::text AS selection FROM users WHERE id=$1",[user,environmentId]);
    return {...catalog,selection:row?.selection??null};
  }

  async saveReconciliationPreference(user:string,environmentId:string,body:Payload){
    await this.authorizeReconciliationPreference(user,environmentId);
    if(!body||Object.keys(body).some(key=>!['model','effort'].includes(key)))throw new HttpException('Preferência inválida.',400);
    const selection=await this.validateReconciliationSelection(user,body)??null;
    await this.db.query(`UPDATE users SET preferences=jsonb_set(COALESCE(preferences,'{}'::jsonb),'{codexReconciliation}',
      (COALESCE(preferences->'codexReconciliation','{}'::jsonb)-$2::text)||$3::jsonb) WHERE id=$1`,
      [user,environmentId,JSON.stringify(selection?{[environmentId]:selection}:{})]);
    return {selection};
  }

  private async requestReconciliation(payload:Payload,selected:boolean,timeout:number){
    const actorId=payload.actorId;
    if(typeof actorId!=='string')throw new HttpException('Identidade inválida para o Forge.',503);
    const actor=await this.db.one<{email:string}>(`SELECT email FROM users WHERE id=$1`,[actorId]);
    if(!actor?.email)throw new HttpException('A identidade do usuário está indisponível para o Forge.',503);
    try{return await callForgeCodex({...payload,actorEmail:actor.email},timeout) as Payload;}
    catch(error){
      if(selected&&error instanceof HttpException&&error.getStatus()===409)throw new HttpException('O Forge recusou a combinação de modelo e esforço. Atualize as opções e escolha outra combinação ou restaure o padrão.',409);
      throw error;
    }
  }

  async reconcileCards(user:string,body:Payload){
    await this.authorize(user,true);await this.access.require(user,'projects.read');
    if(!body||Object.keys(body).some(key=>!['environmentId','prompt','history','excludeCardIds','model','effort'].includes(key))||
      typeof body.environmentId!=='string'||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(body.environmentId)||
      typeof body.prompt!=='string'||!body.prompt.trim()||body.prompt.length>20_000)throw new HttpException('Informe um ambiente e uma solicitação de até 20 mil caracteres.',400);
    const rawExcluded=body.excludeCardIds===undefined?[]:body.excludeCardIds;
    if(!Array.isArray(rawExcluded)||rawExcluded.length>8||rawExcluded.some(id=>typeof id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))||new Set(rawExcluded.map(id=>id.toLowerCase())).size!==rawExcluded.length)throw new HttpException('IDs de exclusão inválidos ou repetidos.',400);
    const excludedIds:string[]=rawExcluded.map(id=>id.toLowerCase());
    const rawHistory=body.history===undefined?[]:body.history;
    if(!Array.isArray(rawHistory)||rawHistory.length>8)throw new HttpException('Memória recente da conversa inválida.',400);
    const history:ReconciliationHistoryEntry[]=rawHistory.map((item:unknown)=>{
      if(!item||typeof item!=='object'||Array.isArray(item))throw new HttpException('Memória recente inválida.',400);
      const turn=item as Payload;
      if(turn.role==='user'&&Object.keys(turn).every(key=>['role','text'].includes(key))&&typeof turn.text==='string'&&turn.text.length<=1200)return {role:'user',text:turn.text};
      if(turn.role==='assistant'&&Object.keys(turn).every(key=>['role','summary','cards'].includes(key))&&typeof turn.summary==='string'&&turn.summary.length<=800&&Array.isArray(turn.cards)&&turn.cards.length<=8){
        const cards=turn.cards.map((raw:unknown)=>{
          if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new HttpException('Referência de memória inválida.',400);
          const card=raw as Payload;
          if(Object.keys(card).some(key=>!['id','title','state','version'].includes(key))||typeof card.id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(card.id)||typeof card.title!=='string'||card.title.length>300||!['changed','created','reconciled','archived','kept','failed'].includes(String(card.state)))throw new HttpException('Referência de memória inválida.',400);
          let version:Payload|undefined;
          if(card.version!==undefined){if(!card.version||typeof card.version!=='object'||Array.isArray(card.version))throw new HttpException('Revisão de memória inválida.',400);const value=card.version as Payload;if(Object.keys(value).some(key=>!['from','to'].includes(key))||![value.from,value.to].every(item=>item===null||Number.isSafeInteger(item)&&Number(item)>0))throw new HttpException('Revisão de memória inválida.',400);version={from:value.from,to:value.to}}
          return {id:card.id,title:card.title,state:String(card.state),...(version?{version:{from:version.from as number|null,to:version.to as number|null}}:{})};
        });
        return {role:'assistant',summary:turn.summary,cards};
      }
      throw new HttpException('Formato de memória recente inválido.',400);
    });
    const board=await this.db.one<{id:string;title:string;project_environment_id:string;project_environment_name:string;closed_at:Date|null}>(`SELECT b.id,b.title,b.project_environment_id,pe.name AS project_environment_name,b.closed_at
      FROM boards b JOIN project_environments pe ON pe.id=b.project_environment_id
      WHERE pe.id=$1 AND NOT b.is_inbox AND NOT b.is_collection`,[body.environmentId]);
    if(!board)throw new HttpException('Este ambiente ainda não possui quadro de desenvolvimento.',404);
    if(board.closed_at)throw new HttpException('O quadro deste ambiente está fechado.',409);
    if(!await this.access.boardPermission(board.id,user,'boards.write'))throw new HttpException('Você não pode alterar as demandas deste quadro.',403);
    if(excludedIds.length){
      const excluded=await this.db.query<{id:string}>(`SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id WHERE l.board_id=$1 AND c.id=ANY($2::uuid[])`,[board.id,excludedIds]);
      if(excluded.length!==excludedIds.length)throw new HttpException('Cartão excluído não pertence ao quadro autorizado.',409);
    }
    const selection=await this.validateReconciliationSelection(user,body);
    const searchQuery=reconciliationSearchQuery(body.prompt);
    const explicitTitles=reconciliationExplicitTitles(body.prompt);
    const historyCardIds=[...new Set(history.flatMap(turn=>turn.role==='assistant'?turn.cards.map(card=>card.id):[]))].slice(-32);
    if(!searchQuery&&historyCardIds.length===0&&explicitTitles.length===0)throw new HttpException('A solicitação não contém termos suficientes para localizar demandas relacionadas. Detalhe os componentes ou funcionalidades envolvidos.',409);
    const rows=await this.db.query<{id:string;revision:number;title:string;list:string;archived:boolean;has_successful_run:boolean;rank:number}>(`WITH RECURSIVE eligible AS MATERIALIZED (
      SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development'
        JOIN card_facet_revisions development_revision ON development_revision.card_id=development_facet.card_id AND development_revision.facet=development_facet.facet AND development_revision.revision=development_facet.revision AND development_revision.content=development_facet.content AND development_revision.origin=development_facet.origin AND development_revision.provenance=development_facet.provenance
      WHERE l.board_id=$1 AND l.archived_at IS NULL AND c.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT (c.id=ANY($5::uuid[]))
        AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
        AND octet_length(development_facet.content::text)<=20000
        AND coalesce(development_facet.content->>'objective','')<>'' AND coalesce(development_facet.content->>'expected_result','')<>''
        AND (coalesce(development_facet.content->>'acceptance_criteria','')<>'' OR jsonb_typeof(development_facet.content->'acceptance_criteria')='array')
    ), edges AS (
      SELECT card_id AS source,parent_card_id AS target FROM structured_view_parents
      UNION SELECT parent_card_id,card_id FROM structured_view_parents
      UNION SELECT card_id,context_card_id FROM card_contexts
      UNION SELECT context_card_id,card_id FROM card_contexts
    ), related(id) AS (
      SELECT c.id FROM cards c JOIN eligible e ON e.id=c.id JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development'
      WHERE ($2::text IS NOT NULL AND (SELECT count(*) FROM unnest(string_to_array($2,' | ')) AS term WHERE to_tsvector('simple',development_facet.content::text) @@ plainto_tsquery('simple',term)) >= GREATEST(LEAST(2,array_length(string_to_array($2,' | '),1)),ceil(array_length(string_to_array($2,' | '),1)*0.5))) OR c.id=ANY($3::uuid[]) OR EXISTS(SELECT 1 FROM unnest($4::text[]) AS explicit_title WHERE lower(trim(c.title))=lower(trim(explicit_title)))
      UNION SELECT edges.target FROM related JOIN edges ON edges.source=related.id JOIN eligible e ON e.id=edges.target
    ) SELECT c.id,c.card_revision AS revision,c.title,l.title AS list,
        (c.archived_at IS NOT NULL) AS archived,
        EXISTS(SELECT 1 FROM card_runs r WHERE r.card_id=c.id AND r.status='success') AS has_successful_run,
        COALESCE(ts_rank_cd(to_tsvector('simple',development_facet.content::text),to_tsquery('simple',$2)),0) AS rank
      FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development'
      JOIN card_facet_revisions development_revision ON development_revision.card_id=development_facet.card_id AND development_revision.facet=development_facet.facet AND development_revision.revision=development_facet.revision AND development_revision.content=development_facet.content AND development_revision.origin=development_facet.origin AND development_revision.provenance=development_facet.provenance
      JOIN related ON related.id=c.id
      ORDER BY (c.id=ANY($3::uuid[])) DESC,EXISTS(SELECT 1 FROM unnest($4::text[]) AS explicit_title WHERE lower(trim(c.title))=lower(trim(explicit_title))) DESC,rank DESC,c.updated_at DESC,c.id LIMIT 41`,[board.id,searchQuery,historyCardIds,explicitTitles,excludedIds]);
    if(rows.length===0&&body.excludeCardIds===undefined){
      const existing=await this.db.one<{present:boolean}>(`SELECT EXISTS(SELECT 1 FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development' WHERE l.board_id=$1 AND l.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)) AS present`,[board.id]);
      if(existing?.present)throw new HttpException('A busca não encontrou cards relacionados neste quadro. Reformule a solicitação para que as demandas existentes possam ser verificadas antes de criar outras.',409);
    }
    const candidateOverflow=rows.length>40;
    const algorithm='lexical-relational-review/2';
    const indexMode=body.excludeCardIds!==undefined&&rows.length===0?'board-wide-fallback':'lexical-relational';
    const snapshotCards=async(items:Array<{id:string;revision:number;title:string;list:string;archived:boolean;has_successful_run:boolean;description?:string}>)=>Promise.all(items.map(async row=>{const snapshot=await readDevelopmentSnapshot(this.db,row.id);assertDevelopmentSnapshot(snapshot,Number(snapshot?.revision));if(Buffer.byteLength(JSON.stringify(snapshot),'utf8')>20_000)throw new HttpException('Snapshot técnico excede o limite da reconciliação.',409);return {id:row.id,revision:Number(row.revision),title:String(row.title).slice(0,300),description:String(row.description||''),descriptionTruncated:false,list:String(row.list).slice(0,160),archived:row.archived,executionState:row.has_successful_run?'executed' as const:'not_executed' as const,developmentSnapshot:snapshot as DevelopmentFacetSnapshot}}));
    const forgeCard=(card:Awaited<ReturnType<typeof snapshotCards>>[number])=>({id:card.id,revision:card.revision,metadata:{title:card.title,list:card.list,executionState:card.executionState,archived:card.archived},developmentSnapshot:card.developmentSnapshot});
    let candidates=await snapshotCards(rows.slice(0,40));
    const targetList=await this.db.one<{id:string}>('SELECT id FROM lists WHERE board_id=$1 AND archived_at IS NULL ORDER BY CASE WHEN lower(trim(title))=\'backlog\' THEN 0 ELSE 1 END,position,created_at LIMIT 1',[board.id]);
    if(!targetList)throw new HttpException('O quadro precisa ter uma lista ativa para criar novos cards.',409);
    const relevantHistory=history.map(turn=>turn.role==='user'?turn:{...turn,cards:turn.cards.filter(card=>candidates.some(candidate=>candidate.id===card.id))}).filter(turn=>turn.role==='user'||turn.cards.length>0);
    let plan=await this.requestReconciliation({...selection,actorId:user,operation:'reconcile_cards',environmentId:board.project_environment_id,boardTitle:board.title,request:body.prompt,history:relevantHistory,cards:candidates.map(forgeCard)},Boolean(selection),220_000);
    const validatePlan=()=>{if(excludedIds.length&&JSON.stringify(plan).toLowerCase().match(new RegExp(excludedIds.join('|'))))throw new HttpException('O plano referenciou cartão excluído. Nenhuma alteração foi aplicada.',409)};
    validatePlan();
    const risky=()=>Array.isArray(plan.changes)&&plan.changes.length>0||candidateOverflow;
    let reviewed=false,expanded=false,reviewedCandidates=0,reviewIndexFingerprint='';
    let candidateIndex:Awaited<ReturnType<typeof snapshotCards>>=[];
    if(risky()||body.excludeCardIds!==undefined){
      const indexRows=await this.db.query<{id:string;revision:number;title:string;description:string;list:string;archived:boolean;has_successful_run:boolean}>(`WITH eligible AS MATERIALIZED (
        SELECT c.id,c.list_id FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development'
        JOIN card_facet_revisions development_revision ON development_revision.card_id=development_facet.card_id AND development_revision.facet=development_facet.facet AND development_revision.revision=development_facet.revision AND development_revision.content=development_facet.content AND development_revision.origin=development_facet.origin AND development_revision.provenance=development_facet.provenance
        WHERE l.board_id=$1 AND l.archived_at IS NULL AND c.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT (c.id=ANY($4::uuid[])) AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
          AND octet_length(development_facet.content::text)<=20000 AND coalesce(development_facet.content->>'objective','')<>'' AND coalesce(development_facet.content->>'expected_result','')<>'' AND (coalesce(development_facet.content->>'acceptance_criteria','')<>'' OR jsonb_typeof(development_facet.content->'acceptance_criteria')='array')
      ), edges AS (
        SELECT card_id AS source,parent_card_id AS target FROM structured_view_parents UNION SELECT parent_card_id,card_id FROM structured_view_parents
        UNION SELECT card_id,context_card_id FROM card_contexts UNION SELECT context_card_id,card_id FROM card_contexts
      ), seed_lists AS (SELECT DISTINCT e.list_id FROM eligible e WHERE e.id=ANY($3::uuid[])), review_ids AS (
        SELECT e.id FROM eligible e JOIN cards c ON c.id=e.id JOIN lists l ON l.id=c.list_id
        WHERE CASE WHEN $5::boolean THEN c.archived_at IS NULL ELSE
          ($2::text IS NOT NULL AND EXISTS(SELECT 1 FROM card_facets df WHERE df.card_id=c.id AND df.facet='development' AND to_tsvector('simple',df.content::text) @@ to_tsquery('simple',$2))) OR e.list_id IN (SELECT list_id FROM seed_lists) OR e.id IN (SELECT target FROM edges WHERE source=ANY($3::uuid[])) END
      ) SELECT c.id,c.card_revision AS revision,c.title,''::text AS description,l.title AS list,(c.archived_at IS NOT NULL) AS archived,EXISTS(SELECT 1 FROM card_runs r WHERE r.card_id=c.id AND r.status='success') AS has_successful_run
        FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development' JOIN review_ids r ON r.id=c.id ORDER BY (c.id=ANY($3::uuid[])) DESC,c.updated_at DESC,c.id LIMIT 121`,[board.id,searchQuery,candidates.map(card=>card.id),excludedIds,indexMode==='board-wide-fallback']);
      if(indexRows.length>120&&body.excludeCardIds===undefined)throw new HttpException('A revisão encontrou um conjunto amplo demais para verificar com segurança. Nenhuma alteração foi aplicada; divida a demanda em partes menores.',409);
      if(indexRows.length>120)return {environment:{id:board.project_environment_id,name:board.project_environment_name},boardId:board.id,boardTitle:board.title,targetListId:targetList.id,excludedCardIds:excludedIds,candidates,truncated:true,context:{algorithm,indexMode,candidateCount:candidates.length,indexedCount:0,expanded:false,reviewed:false,manifestHash:''},plan};
      candidateIndex=await snapshotCards(indexRows);
      reviewedCandidates=candidateIndex.length;
      reviewIndexFingerprint=createHash('sha256').update(JSON.stringify(candidateIndex.map(card=>[card.id,card.revision,card.developmentSnapshot.revision,card.developmentSnapshot.content_hash]))).digest('hex');
      let review=await this.requestReconciliation({...selection,actorId:user,operation:'review_reconciliation',environmentId:board.project_environment_id,request:body.prompt,cards:candidates.map(forgeCard),candidateIndex:candidateIndex.map(forgeCard),proposal:plan},Boolean(selection),150_000);
      const missing=Array.isArray(review.missingCardIds)?[...new Set(review.missingCardIds.filter((id):id is string=>typeof id==='string'))]:[];
      if(missing.some(id=>excludedIds.includes(id.toLowerCase())))throw new HttpException('A revisão solicitou cartão excluído. Nenhuma alteração foi aplicada.',409);
      if(missing.some(id=>!candidateIndex.some(card=>card.id===id)))throw new HttpException('A revisão solicitou cartão fora do índice autorizado. Nenhuma alteração foi aplicada.',409);
      if(missing.some(id=>candidates.some(card=>card.id===id)))throw new HttpException('A revisão solicitou cartão já presente no contexto. Nenhuma alteração foi aplicada.',409);
      if(missing.length){
        const additions=await this.db.query<{id:string;revision:number;title:string;description:string;list:string;archived:boolean;has_successful_run:boolean}>(`SELECT c.id,c.card_revision AS revision,c.title,''::text AS description,l.title AS list,(c.archived_at IS NOT NULL) AS archived,EXISTS(SELECT 1 FROM card_runs r WHERE r.card_id=c.id AND r.status='success') AS has_successful_run FROM cards c JOIN lists l ON l.id=c.list_id JOIN card_facets development_facet ON development_facet.card_id=c.id AND development_facet.facet='development' WHERE c.id=ANY($1::uuid[]) AND l.board_id=$2 AND NOT (c.id=ANY($3::uuid[])) AND l.archived_at IS NULL AND c.archived_at IS NULL AND c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[missing,board.id,excludedIds]);
        if(additions.length!==missing.length||candidates.length+additions.length>80)throw new HttpException('A revisão apontou cards adicionais que não puderam ser carregados integralmente. Nenhuma alteração foi aplicada.',409);
        candidates=[...candidates,...await snapshotCards(additions)];
        expanded=true;
        plan=await this.requestReconciliation({...selection,actorId:user,operation:'reconcile_cards',environmentId:board.project_environment_id,boardTitle:board.title,request:body.prompt,history:relevantHistory,cards:candidates.map(forgeCard)},Boolean(selection),220_000);
        validatePlan();
        review=await this.requestReconciliation({...selection,actorId:user,operation:'review_reconciliation',environmentId:board.project_environment_id,request:body.prompt,cards:candidates.map(forgeCard),candidateIndex:candidateIndex.map(forgeCard),proposal:plan},Boolean(selection),150_000);
      }
      if(review.approved!==true||!Array.isArray(review.missingCardIds)||review.missingCardIds.length){
        if(body.excludeCardIds===undefined)throw new HttpException('A revisão automática não confirmou cobertura suficiente. Nenhuma alteração foi aplicada.',409);
      }else reviewed=true;
    }
    const context={algorithm,indexMode,candidateCount:candidates.length,indexedCount:reviewedCandidates,expanded,reviewed,manifestHash:createHash('sha256').update(JSON.stringify({policy:algorithm,indexMode,actor:user,environmentId:board.project_environment_id,boardId:board.id,requestHash:createHash('sha256').update(body.prompt).digest('hex'),cards:candidates.map(card=>[card.id,card.revision,card.developmentSnapshot.revision,card.developmentSnapshot.content_hash]),...(selection?{selection}:{}),reviewIndexFingerprint,candidateOverflow})).digest('hex')};
    return {environment:{id:board.project_environment_id,name:board.project_environment_name},boardId:board.id,boardTitle:board.title,targetListId:targetList.id,...(body.excludeCardIds!==undefined?{excludedCardIds:excludedIds}:{}),candidates,truncated:candidateOverflow||false,context,plan};
  }

  private async planningTarget(user:string,environmentId:string){
    const board=await this.db.one<{id:string;environment_id:string;project_id:string|null}>(`SELECT b.id,pe.id AS environment_id,b.ai_default_project_id AS project_id
      FROM project_environments pe JOIN boards b ON b.project_environment_id=pe.id
      WHERE pe.id=$1 AND NOT b.is_inbox AND NOT b.is_collection AND b.closed_at IS NULL`,[environmentId]);
    if(!board)throw new HttpException('Este ambiente não possui quadro de desenvolvimento disponível.',404);
    if(!board.project_id)throw new HttpException('Configure um projeto de IA no quadro antes de iniciar uma conversa Codex.',409);
    if(!await this.access.boardPermission(board.id,user,'boards.read'))throw new HttpException('Você não tem acesso a este quadro.',403);
    await this.projects.get(board.project_id,user);
    return {boardId:board.id,environmentId:board.environment_id,projectId:board.project_id};
  }

  async sessions(user:string,environmentId?:string){
    const projects=new Set((await this.projects.list(user)).map(project=>project.id));
    let sessions=(await this.storedSessions(user)).filter(session=>projects.has(session.projectId));
    if(environmentId){
      const target=await this.planningTarget(user,environmentId);
      if(!await this.access.boardPermission(target.boardId,user,'boards.read'))throw new HttpException('Você não tem acesso a este quadro.',403);
      sessions=sessions.filter(session=>session.environmentId===environmentId&&session.boardId===target.boardId&&session.projectId===target.projectId);
    }
    return sessions
      .sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  }

  async owner(user:string,id:string){
    const session=(await this.storedSessions(user)).find(candidate=>candidate.id===id);
    if(!session)throw new HttpException('Conversa não encontrada.',404);
    await this.projects.get(session.projectId,user);
    if(!session.environmentId||!session.boardId)throw new HttpException('Conversa antiga sem vínculo seguro a ambiente; inicie uma nova conversa.',409);
    const target=await this.planningTarget(user,session.environmentId);
    if(target.boardId!==session.boardId||target.projectId!==session.projectId)throw new HttpException('O vínculo do ambiente mudou. Inicie uma nova conversa.',409);
    return session;
  }

  async create(user:string,body:Payload){
    if(typeof body.environmentId!=='string'||Object.keys(body).length!==1)throw new HttpException('Selecione um ambiente válido.',400);
    await this.access.require(user,'projects.read');
    const target=await this.planningTarget(user,body.environmentId);
    const actor=await this.db.one<{email:string}>(`SELECT email FROM users WHERE id=$1`,[user]);
    if(!actor?.email)throw new HttpException('A identidade do usuário está indisponível para o Forge.',503);
    const session=await callForgeCodex({actorId:user,actorEmail:actor.email,projectId:target.projectId,operation:'create'}) as Omit<Session,'environmentId'|'boardId'>;
    if(typeof session?.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(session.id)||session.projectId!==target.projectId||
      typeof session.title!=='string'||typeof session.createdAt!=='string'){
      throw new HttpException('Resposta inválida do Forge.',502);
    }
    const scopedSession:Session={...session,...target};
    await this.db.query(
      "UPDATE users SET preferences=jsonb_set(COALESCE(preferences,'{}'::jsonb),'{forgePlanningSessions}',COALESCE(preferences->'forgePlanningSessions','{}'::jsonb)||$2::jsonb) WHERE id=$1",
      [user,JSON.stringify({[session.id]:scopedSession})]);
    return scopedSession;
  }

  async conversation(user:string,id:string,operation:'read'|'turn'|'interrupt',parameters:Payload={}){
    await this.access.require(user,'projects.read');
    const {projectId}=await this.owner(user,id);
    const actor=await this.db.one<{email:string}>(`SELECT email FROM users WHERE id=$1`,[user]);
    if(!actor?.email)throw new HttpException('A identidade do usuário está indisponível para o Forge.',503);
    const result=await callForgeCodex({...parameters,actorId:user,actorEmail:actor.email,projectId,sessionId:id,operation});
    return operation==='read'?planningRead(result,id):result;
  }

  async activity(user:string){
    const entries=await this.db.query<{
      id:string; kind:string; title:string; status:string; cardId:string|null; boardId:string|null;
      projectId:string|null; updatedAt:string;
    }>(`WITH operations AS (
      SELECT 'run:'||id AS id,'development' AS kind,'Execução de desenvolvimento' AS title,status,user_id AS actor,card_id,project_id,COALESCE(finished_at,started_at,created_at) AS changed FROM card_runs
      UNION ALL SELECT 'card:'||id,'card','Assistência no cartão',status,user_id,card_id,project_id,COALESCE(finished_at,started_at,created_at) FROM card_ai_runs
      UNION ALL SELECT 'comment:'||comment_id,'comment','Assistência em comentário',status,user_id,card_id,project_id,COALESCE(finished_at,started_at,created_at) FROM card_ai_comment_jobs
      UNION ALL SELECT 'context:'||id,'context','Contexto compilado','captured',actor_id,card_id,project_id,created_at FROM context_run_manifests
      UNION ALL SELECT 'rag:'||event_sequence,'rag','Consulta de contexto',phase,actor_id,card_id,project_id,recorded_at FROM context_bridge_events
      UNION ALL SELECT 'ai:'||id,kind,'Atividade de IA',status,actor_id,card_id,project_id,updated_at FROM ai_activity_events
    )
    SELECT o.id,o.kind,o.title,o.status,o.card_id AS "cardId",l.board_id AS "boardId",o.project_id AS "projectId",o.changed AS "updatedAt"
    FROM operations o LEFT JOIN cards c ON c.id=o.card_id LEFT JOIN lists l ON l.id=c.list_id
    WHERE o.actor=$1 AND o.changed>now()-interval '7 days' ORDER BY o.changed DESC,o.id LIMIT 100`,[user]);
    const authorized=await Promise.all(entries.map(async entry=>{
      if(entry.cardId&&(!entry.boardId||!await this.access.boardPermission(entry.boardId,user,'boards.read')))return null;
      if(entry.projectId){
        try{await this.projects.get(entry.projectId,user);}catch{return null;}
      }
      return {id:entry.id,kind:entry.kind,title:entry.title,status:entry.status,updatedAt:entry.updatedAt,detail:null,card:null,project:null};
    }));
    return authorized.filter(entry=>entry!==null);
  }
}

@Controller('codex-ide')
export class CodexIdeController {
  constructor(@Inject(CodexIdeService) private service:CodexIdeService){}

  private async user(req:AccessRequest,write=false){
    if(req.headers['x-orbit-profile-simulation']!==undefined||req.headers['x-orbit-act-as']!==undefined){
      throw new HttpException('A operação exige a identidade real do ator.',403);
    }
    const user=req.orbitActor||'';
    await this.service.authorize(user,write);
    return user;
  }

  @Get('reconciliation-models') async reconciliationOptions(@Req() req:AccessRequest,@Query('environmentId') environmentId:string){
    return this.service.reconciliationOptions(await this.user(req,true),environmentId);
  }
  @Put('reconciliation-models') async saveReconciliationPreference(@Req() req:AccessRequest,@Query('environmentId') environmentId:string,@Body() body:Payload){
    return this.service.saveReconciliationPreference(await this.user(req,true),environmentId,body);
  }
  @Get('catalog') async catalog(@Req() req:AccessRequest){return this.service.catalog(await this.user(req));}
  @Post('facet-backfill/apply') async applyFacetBackfillBatch(@Req() req:AccessRequest,@Body() body:Payload){return this.service.applyFacetBackfillBatch(await this.user(req,true),body);}
  @Post('facet-backfill/generate') async generateFacetBackfillBatch(@Req() req:AccessRequest,@Body() body:Payload){return this.service.generateFacetBackfillBatch(await this.user(req,true),body);}
  @Get('facet-backfill') async facetBackfillInventory(@Req() req:AccessRequest,@Query('environmentId') environmentId:string,@Query('boardId') boardId:string){return this.service.facetBackfillInventory(await this.user(req),environmentId||'',boardId||'');}
  @Post('cards/:id/facet-proposal') async facetProposal(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:Payload){return this.service.facetProposal(await this.user(req,true),id,body);}
  @Get('cards/:id/facet-proposals') async facetProposals(@Req() req:AccessRequest,@Param('id') id:string){return this.service.listFacetProposals(await this.user(req),id);}
  @Post('cards/:id/facet-proposals/:proposalId/accept') async acceptFacetProposal(@Req() req:AccessRequest,@Param('id') id:string,@Param('proposalId') proposalId:string,@Body() body:Payload){return this.service.decideFacetProposal(await this.user(req,true),id,proposalId,body,'accepted');}
  @Post('cards/:id/facet-proposals/:proposalId/reject') async rejectFacetProposal(@Req() req:AccessRequest,@Param('id') id:string,@Param('proposalId') proposalId:string,@Body() body:Payload){return this.service.decideFacetProposal(await this.user(req,true),id,proposalId,body,'rejected');}
  @Get('activity') async activity(@Req() req:AccessRequest){return this.service.activity(await this.user(req));}
  @Get('autorun') async autorun(@Req() req:AccessRequest){return this.service.autorunPreference(await this.user(req));}
  @Patch('autorun') async setAutorun(@Req() req:AccessRequest,@Body() body:Payload){
    return this.service.setAutorunPreference(await this.user(req,true),body);
  }
  @Get('card-autorun-queue') async cardAutorunQueue(@Req() req:AccessRequest){return this.service.cardAutorunQueue(await this.user(req));}
  @Get('sessions') async sessions(@Req() req:AccessRequest,@Query('environmentId') environmentId?:string){
    if(!environmentId||!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(environmentId))throw new HttpException('Informe o ambiente da conversa.',400);
    return this.service.sessions(await this.user(req),environmentId);
  }
  @Post('sessions') async create(@Req() req:AccessRequest,@Body() body:Payload){return this.service.create(await this.user(req,true),body);}
  @Get('sessions/:id') async read(@Req() req:AccessRequest,@Param('id') id:string){return this.service.conversation(await this.user(req),id,'read');}
  @Post('sessions/:id/turn') async turn(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:Payload){
    await this.user(req,true);
    if(!body||Object.keys(body).length!==1||typeof body.text!=='string'||!body.text.trim()||body.text.length>40_000)throw new HttpException('Envie apenas o texto da solicitação de planejamento.',400);
    return this.service.conversation(await this.user(req,true),id,'turn',{text:body.text});
  }
  @Post('sessions/:id/action') async action(@Req() req:AccessRequest,@Param('id') id:string,@Body() body:Payload){
    await this.user(req,true);
    if(!body||Object.keys(body).length!==1||body.action!=='interrupt')throw new HttpException('Ação indisponível na reconciliação de demandas.',403);
    return this.service.conversation(await this.user(req,true),id,'interrupt',{action:'interrupt'});
  }
}
