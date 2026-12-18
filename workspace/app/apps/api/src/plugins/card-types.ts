import {createHash} from 'node:crypto';
import {Body,Controller,Get,HttpException,Inject,Injectable,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {AccessService} from '../access/access';
import {Db} from '../db';
import {FeaturesService} from '../features';
import {PluginRegistry} from '../execution/registries';
import {callForgeCodex} from './codex-ide/forge-gateway.client';

type AuditRow={id:string;card_id:string;card_revision:string|number;board_id:string;context_hash:string;current_type_id:string|null;event:string;status:string;suggested_type_id:string|null;reason:string};
const contextHash=(row:{environment_id:string|null;board_title:string;board_description:string})=>createHash('sha256').update(JSON.stringify([row.environment_id,row.board_title,row.board_description])).digest('hex');

import {CardTypesService as BaseCardTypesService,CardTypesController as BaseCardTypesController,cardTypeError as bad} from './card-types-base';

@Injectable()
export class CardTypesService extends BaseCardTypesService {
 constructor(@Inject(Db) db:Db,@Inject(FeaturesService) features:FeaturesService,@Inject(PluginRegistry) registry:PluginRegistry,@Inject(AccessService) access:AccessService){super(db,features,registry,access)}
 private async migrationRows(){
  return this.db.query<{id:string;title:string;description:string;revision:number;card_type_id:string|null;board_id:string;board_title:string;board_description:string;environment_id:string|null;environment_name:string|null;is_inbox:boolean;is_collection:boolean}>(`SELECT c.id,c.title,c.description,c.card_revision AS revision,cpl.card_type_id,b.id AS board_id,b.title AS board_title,COALESCE(b.description,'') AS board_description,pe.id AS environment_id,pe.name AS environment_name,b.is_inbox,b.is_collection
   FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id LEFT JOIN project_environments pe ON pe.id=b.project_environment_id LEFT JOIN card_plugin_layouts cpl ON cpl.card_id=c.id
   WHERE c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
   ORDER BY b.title,c.position,c.created_at,c.id`);
 }
 private migrationDecision(row:Awaited<ReturnType<CardTypesService['migrationRows']>>[number]):{typeId:string|null;reason:string;state:'preserved'|'classified'|'mixed'|'uncertain'}{
  if(row.card_type_id)return {typeId:row.card_type_id,reason:'Tipo existente preservado',state:'preserved' as const};
  return {typeId:null,reason:'Revisão humana necessária para classificar o cartão',state:'uncertain' as const};
 }
 private async semanticSnapshot(rows:Awaited<ReturnType<CardTypesService['migrationRows']>>,boardId:string|null,query:(sql:string,args:unknown[])=>Promise<{rows:AuditRow[]}>) {
  const events=rows.length?(await query('SELECT DISTINCT ON (card_id) id,card_id,card_revision,board_id,context_hash,current_type_id,event,status,suggested_type_id,reason FROM card_type_audit_events WHERE card_id=ANY($1::uuid[]) ORDER BY card_id,id DESC',[rows.map(row=>row.id)])).rows:[];
  const byId=new Map(events.map(event=>[event.card_id,event]));
  const enabled=new Set(this.declarations().filter(type=>type.enabled).map(type=>type.id));
  const decisions=rows.map(row=>{const base=this.migrationDecision(row),event=byId.get(row.id);let status='unaudited',reason='Sem auditoria semântica',suggestedTypeId:string|null=null;
   if(event){const valid=event.board_id===row.board_id&&Number(event.card_revision)===Number(row.revision)&&event.context_hash===contextHash(row)&&event.current_type_id===row.card_type_id;
    const known=(event.event==='resolved'&&event.status==='resolved'&&!!row.card_type_id&&event.suggested_type_id===row.card_type_id)||(event.event==='audited'&&(['consistent','mismatch','mixed','uncertain'].includes(event.status))&&((event.status==='consistent'&&(event.suggested_type_id===null||event.suggested_type_id===row.card_type_id))||(event.status==='mismatch'&&!!event.suggested_type_id&&event.suggested_type_id!==row.card_type_id)||(['mixed','uncertain'].includes(event.status)&&event.suggested_type_id===null)));
    status=valid&&known?event.status:'stale';reason=status==='stale'?'Auditoria desatualizada ou incompatível':event.reason;
    if(status==='mismatch'&&event.suggested_type_id&&enabled.has(event.suggested_type_id))suggestedTypeId=event.suggested_type_id;
   }
   return {row,...base,semantic:{status,reason,suggestedTypeId},event};
  });
  const previewHash=createHash('sha256').update(JSON.stringify([boardId,decisions.map(item=>[item.row.id,item.row.revision,item.row.board_id,item.row.board_title,item.row.board_description,item.row.environment_id,item.row.card_type_id,item.typeId,item.state,item.semantic,item.event||null])])).digest('hex');
  return {decisions,previewHash};
 }
 async migrationPreview(actor:string,requestedBoardId?:unknown,requestedOffset?:unknown){
  if(!await this.access.isRootForAuthorization(actor))bad('Somente ROOT pode revisar a migração de tipos de cartão.',403);
  if(requestedBoardId!==undefined&&requestedBoardId!==null&&typeof requestedBoardId!=='string')bad('Quadro da prévia inválido.');
  const sampleOffset=requestedOffset===undefined?0:typeof requestedOffset==='string'&&/^\d{1,7}$/.test(requestedOffset)?Number(requestedOffset):Number.NaN;if(!Number.isSafeInteger(sampleOffset)||sampleOffset<0||sampleOffset>1_000_000)bad('Página da prévia inválida.');
  const boardId=typeof requestedBoardId==='string'&&requestedBoardId?requestedBoardId:null;
  if(boardId&&!await this.db.one('SELECT id FROM boards WHERE id=$1',[boardId]))bad('Quadro não encontrado.',404);
  const allRows=await this.migrationRows(),rows=boardId?allRows.filter(row=>row.board_id===boardId):allRows;const {decisions,previewHash}=await this.semanticSnapshot(rows,boardId,async(sql,args)=>({rows:await this.db.query<AuditRow>(sql,args)}));
  const pending=decisions.filter(item=>item.state==='classified'),unresolved=decisions.filter(item=>item.state==='mixed'||item.state==='uncertain'||['mismatch','mixed','uncertain','stale'].includes(item.semantic.status)),groups=new Map<string,{boardId:string;boardTitle:string;environment:string|null;business:number;development:number;preserved:number;unresolved:number}>();
  for(const item of decisions){const group=groups.get(item.row.board_id)||{boardId:item.row.board_id,boardTitle:item.row.board_title,environment:item.row.environment_name,business:0,development:0,preserved:0,unresolved:0};if(item.state==='preserved')group.preserved++;else if(item.state==='mixed'||item.state==='uncertain'||['mismatch','mixed','uncertain','stale'].includes(item.semantic.status))group.unresolved++;else if(item.typeId==='software-development')group.development++;else group.business++;groups.set(item.row.board_id,group)}
  const semantic={consistent:0,resolved:0,mismatch:0,mixed:0,uncertain:0,stale:0,unaudited:0};for(const item of decisions)semantic[item.semantic.status as keyof typeof semantic]++;
  const sampleLimit=200;
  return {scope:boardId?'board':'instance',boardId,total:rows.length,alreadyClassified:decisions.filter(item=>item.state==='preserved').length,toClassify:pending.length,unresolved:unresolved.length,semantic,byType:{business:pending.filter(item=>item.typeId==='business-management').length,development:pending.filter(item=>item.typeId==='software-development').length},byBoard:[...groups.values()],previewHash,sampleOffset,sampleLimit,sample:decisions.slice(sampleOffset,sampleOffset+sampleLimit).map(item=>({id:item.row.id,title:item.row.title,board:item.row.board_title,environment:item.row.environment_name,typeId:item.typeId,state:item.state,reason:item.reason,semantic:item.semantic})),sampleTruncated:sampleOffset+sampleLimit<decisions.length,requiresHumanReview:pending.length>0||unresolved.length>0};
 }
 protected async auditGateway(payload:Record<string,unknown>){const actorId=payload.actorId;if(typeof actorId!=='string')bad('Identidade de auditoria indisponível.',503);const actor=await this.db.one<{email:string}>('SELECT email FROM users WHERE id=$1',[actorId]);const actorEmail=actor?.email;if(typeof actorEmail!=='string')bad('Identidade de auditoria indisponível.',503);return callForgeCodex({...payload,actorEmail},150_000)}
 async auditTypes(actor:string,body:Record<string,unknown>){
  if(!await this.access.isRootForAuthorization(actor))bad('Somente ROOT pode auditar tipos de cartão.',403);
  if(Object.keys(body).some(key=>!['boardId','previewHash','offset','limit'].includes(key))||typeof body.boardId!=='string'||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(body.boardId)||typeof body.previewHash!=='string'||!/^[0-9a-f]{64}$/.test(body.previewHash)||!Number.isSafeInteger(body.offset)||Number(body.offset)<0||(body.limit!==undefined&&(!Number.isSafeInteger(body.limit)||Number(body.limit)<1||Number(body.limit)>20)))bad('Solicitação de auditoria inválida.');
  const boardId=body.boardId as string,offset=Number(body.offset),limit=body.limit===undefined?20:Number(body.limit);
  const preview=await this.migrationPreview(actor,boardId);
  if(preview.previewHash!==body.previewHash)bad('O quadro mudou desde a prévia. Gere uma nova prévia.',409);
  const rows=(await this.migrationRows()).filter(row=>row.board_id===boardId),batch=rows.slice(offset,offset+limit);
  // Revalidate the inventory after loading the exact batch, before disclosing it.
  if((await this.migrationPreview(actor,boardId)).previewHash!==body.previewHash||JSON.stringify((await this.migrationRows()).filter(row=>row.board_id===boardId).slice(offset,offset+limit))!==JSON.stringify(batch))bad('O quadro mudou desde a prévia. Gere uma nova prévia.',409);
  if(!batch.length)bad('Lote de auditoria vazio.');
  const first=batch[0];
  if(!first.environment_id||!first.environment_name||first.is_inbox||first.is_collection||! /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(first.environment_id)||first.environment_id.length>100||!first.board_title.trim()||first.board_title.length>160||typeof first.board_description!=='string'||first.board_description.length>4000||batch.some(row=>row.environment_id!==first.environment_id||row.board_title!==first.board_title||row.board_description!==first.board_description||!row.title.trim()||row.title.length>300||typeof row.description!=='string'||row.description.length>20_000||!Number.isSafeInteger(row.revision)||row.revision<1||!(row.card_type_id===null||['software-development','business-management'].includes(row.card_type_id))))bad('O lote ou o ambiente não atende aos limites da auditoria.',409);
  const hash=contextHash(first);
  const cached=await this.db.query<{card_id:string;card_revision:string|number;context_hash:string;current_type_id:string|null;event:string;status:string;suggested_type_id:string|null;reason:string}>(`SELECT DISTINCT ON (card_id) card_id,card_revision,context_hash,current_type_id,event,status,suggested_type_id,reason FROM card_type_audit_events WHERE board_id=$1 AND card_id=ANY($2::uuid[]) ORDER BY card_id,id DESC`,[boardId,batch.map(row=>row.id)]);
  const hits=new Map(cached.filter(entry=>(entry.event==='audited'||(entry.event==='resolved'&&entry.status==='resolved'&&entry.suggested_type_id===entry.current_type_id&&entry.current_type_id!==null))&&entry.context_hash===hash&&batch.some(row=>row.id===entry.card_id&&row.revision===Number(entry.card_revision)&&row.card_type_id===entry.current_type_id)).map(entry=>[entry.card_id,{id:entry.card_id,status:entry.status,suggestedTypeId:entry.suggested_type_id,reason:entry.reason}]));
  const missing=batch.filter(row=>!hits.has(row.id));
  let result:unknown={classifications:[]};if(missing.length)try{result=await this.auditGateway({actorId:actor,operation:'audit_card_types',environmentId:first.environment_id,boardTitle:first.board_title,boardDescription:first.board_description,cards:missing.map(row=>({id:row.id,revision:row.revision,title:row.title,description:row.description,currentTypeId:row.card_type_id}))})}catch{throw new HttpException('Não foi possível concluir a auditoria no Forge. Tente novamente.',503)}
  const entries=(result as {classifications?:unknown})?.classifications;
  if(!result||typeof result!=='object'||Array.isArray(result)||Object.keys(result).length!==1||!Array.isArray(entries)||entries.length!==missing.length)bad('Resposta de auditoria inválida.',502);
  const seen=new Set<string>();
  for(const entry of entries as Array<{id:string;status:string;suggestedTypeId:string|null;reason:string}>){const row=missing.find(item=>item.id===entry?.id);if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).length!==4||Object.keys(entry).some(key=>!['id','status','suggestedTypeId','reason'].includes(key))||!row||seen.has(entry.id)||!['consistent','mismatch','mixed','uncertain'].includes(entry.status)||typeof entry.reason!=='string'||!entry.reason.trim()||entry.reason.length>500||!(entry.suggestedTypeId===null||['software-development','business-management'].includes(entry.suggestedTypeId))||(entry.status==='mismatch'&&(entry.suggestedTypeId===null||entry.suggestedTypeId===row.card_type_id))||(['mixed','uncertain'].includes(entry.status)&&entry.suggestedTypeId!==null)||(entry.status==='consistent'&&entry.suggestedTypeId!==null&&entry.suggestedTypeId!==row.card_type_id))bad('Resposta de auditoria inválida.',502);seen.add(entry.id)}
  const client=await this.db.pool.connect();try{
   await client.query('BEGIN');
   await client.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
   if(!(await client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[boardId])).rows.length)bad('O quadro mudou durante a auditoria. Gere uma nova prévia.',409);
   const current=(await client.query<Awaited<ReturnType<CardTypesService['migrationRows']>>[number]>(`SELECT c.id,c.title,c.description,c.card_revision AS revision,cpl.card_type_id,b.id AS board_id,b.title AS board_title,COALESCE(b.description,'') AS board_description,pe.id AS environment_id,pe.name AS environment_name,b.is_inbox,b.is_collection
    FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id LEFT JOIN project_environments pe ON pe.id=b.project_environment_id LEFT JOIN card_plugin_layouts cpl ON cpl.card_id=c.id
    WHERE c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) AND b.id=$1 ORDER BY b.title,c.position,c.created_at,c.id FOR UPDATE OF c`,[boardId])).rows;
   const {previewHash:currentHash}=await this.semanticSnapshot(current,boardId,async(sql,args)=>client.query<AuditRow>(sql,args));
   if(currentHash!==body.previewHash||JSON.stringify(current.slice(offset,offset+limit))!==JSON.stringify(batch))bad('O quadro mudou durante a auditoria. Gere uma nova prévia.',409);
   for(const entry of entries as Array<{id:string;status:string;suggestedTypeId:string|null;reason:string}>){const row=missing.find(item=>item.id===entry.id)!;await client.query('INSERT INTO card_type_audit_events(card_id,card_revision,board_id,context_hash,current_type_id,status,suggested_type_id,reason,event,actor_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,\'audited\',$9)',[row.id,row.revision,boardId,hash,row.card_type_id,entry.status,entry.suggestedTypeId,entry.reason,actor]);hits.set(entry.id,entry)}
   await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');if((error as {code?:string})?.code==='40001')bad('O quadro mudou durante a auditoria. Gere uma nova prévia.',409);throw error}finally{client.release()}
  return {previewHash:body.previewHash,offset,classifications:batch.map(row=>hits.get(row.id)!)};
 }
 async applyMigration(actor:string,previewHash:unknown,requestedBoardId?:unknown,requestedClassifications?:unknown){
  if(!await this.access.isRootForAuthorization(actor))bad('Somente ROOT pode aplicar a migração de tipos de cartão.',403);
  if(typeof previewHash!=='string'||!/^[0-9a-f]{64}$/.test(previewHash))bad('Fingerprint da prévia inválido.');
  if(requestedBoardId!==undefined&&requestedBoardId!==null&&typeof requestedBoardId!=='string')bad('Quadro da migração inválido.');
  if(requestedClassifications!==undefined&&(!requestedClassifications||typeof requestedClassifications!=='object'||Array.isArray(requestedClassifications)))bad('Classificações manuais inválidas.');
  const manualEntries=Object.entries((requestedClassifications||{}) as Record<string,unknown>);
  if(manualEntries.length>500||manualEntries.some(([id,type])=>!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id)||!['software-development','business-management'].includes(String(type))))bad('Classificações manuais inválidas.');
  const manual=new Map(manualEntries as Array<[string,'software-development'|'business-management']>);
  const boardId=typeof requestedBoardId==='string'&&requestedBoardId?requestedBoardId:null;
  const client=await this.db.pool.connect();let updated=0;try{
   await client.query('BEGIN');
   await client.query('SET TRANSACTION ISOLATION LEVEL SERIALIZABLE');
   if(boardId&&!((await client.query('SELECT id FROM boards WHERE id=$1 FOR UPDATE',[boardId])).rows.length))throw new HttpException('Quadro não encontrado.',404);
   const rows=(await client.query<{id:string;title:string;description:string;revision:number;card_type_id:string|null;board_id:string;board_title:string;board_description:string;environment_id:string|null;environment_name:string|null;is_inbox:boolean;is_collection:boolean}>(`SELECT c.id,c.title,c.description,c.card_revision AS revision,cpl.card_type_id,b.id AS board_id,b.title AS board_title,COALESCE(b.description,'') AS board_description,pe.id AS environment_id,pe.name AS environment_name,b.is_inbox,b.is_collection
    FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id LEFT JOIN project_environments pe ON pe.id=b.project_environment_id LEFT JOIN card_plugin_layouts cpl ON cpl.card_id=c.id
    WHERE c.kind IN ('normal','template') AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id) AND ($1::uuid IS NULL OR b.id=$1) ORDER BY b.title,c.position,c.created_at,c.id FOR UPDATE OF c`,[boardId])).rows;
   const {decisions,previewHash:currentHash}=await this.semanticSnapshot(rows,boardId,async(sql,args)=>client.query<AuditRow>(sql,args));
   if(currentHash!==previewHash)throw new HttpException('O quadro mudou desde a prévia. Gere uma nova prévia antes de aplicar a classificação.',409);
   const rowsById=new Map(rows.map(row=>[row.id,row]));
   for(const id of manual.keys())if(!rowsById.has(id))throw new HttpException('Um cartão escolhido não pertence à prévia atual.',409);
   const enabledTypes=new Set(this.declarations().filter(type=>type.enabled).map(type=>type.id));
   for(const item of decisions){if(item.state!=='classified'||!item.typeId||manual.has(item.row.id)||item.row.card_type_id)continue;if(!enabledTypes.has(item.typeId))throw new HttpException(`O tipo ${item.typeId} não está disponível nesta instância.`,409);await client.query('INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,$2) ON CONFLICT(card_id) DO UPDATE SET card_type_id=EXCLUDED.card_type_id WHERE card_plugin_layouts.card_type_id IS NULL',[item.row.id,item.typeId]);updated++}
   for(const [id,typeId] of manual){if(!enabledTypes.has(typeId))throw new HttpException(`O tipo ${typeId} não está disponível nesta instância.`,409);const row=rowsById.get(id)!;if(row.card_type_id!==typeId){await client.query('INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,$2) ON CONFLICT(card_id) DO UPDATE SET card_type_id=EXCLUDED.card_type_id,updated_at=now()',[id,typeId]);updated++}await client.query("INSERT INTO card_type_audit_events(card_id,card_revision,board_id,context_hash,current_type_id,status,suggested_type_id,reason,event,actor_id) VALUES($1,$2,$3,$4,$5,'resolved',$6,'Classificação manual aplicada','resolved',$7)",[id,row.revision,row.board_id,contextHash(row),typeId,typeId,actor])}
   await client.query('COMMIT');await this.access.audit(actor,'card_type.migration.applied',`${boardId||'instance'}:${updated}:manual=${manual.size}:${previewHash}`);return {ok:true,updated,...await this.migrationPreview(actor,boardId||undefined)};
  }catch(error){await client.query('ROLLBACK').catch(()=>undefined);throw error}finally{client.release()}
 }
}

@Controller()
export class CardTypesController extends BaseCardTypesController {
 constructor(@Inject(CardTypesService) private migrationService:CardTypesService,@Inject(AccessService) access:AccessService){super(migrationService,access)}
 @Get('card-types/migration-preview') async migrationPreview(@Req() req:Request){return this.migrationService.migrationPreview(await this.user(req),req.query.boardId,req.query.offset)}
 @Post('card-types/audit') async auditTypes(@Req() req:Request,@Body() body:Record<string,unknown>){return this.migrationService.auditTypes(await this.user(req),body)}
 @Post('card-types/migrate') async migrate(@Req() req:Request,@Body() body:Record<string,unknown>){if(Object.keys(body).some(key=>!['previewHash','boardId','classifications'].includes(key)))bad('Campo de migração inválido.');return this.migrationService.applyMigration(await this.user(req),body.previewHash,body.boardId,body.classifications)}
}
