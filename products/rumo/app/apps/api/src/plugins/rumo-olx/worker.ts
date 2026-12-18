import {Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional} from '@nestjs/common';
import {Db} from '../../db';
import {decryptVaultPayload} from '../../vault-crypto';
import {PluginRegistry} from '../../execution/registries';
import {RumoOlxOperationLedger,type ClaimedOperation} from './operation-ledger';
import {PluginNotifications} from '../notifications';

/** A transport is trusted code, selected by the host, never by a user or model. */
export const OLX_OPERATION_ADAPTER='OLX_OPERATION_ADAPTER';
type Listing={id:string;product_id:string;title:string;description:string;price_cents:number|null;external_category:string|null;external_attributes:Record<string,unknown>|string|null;selected_image_ids:string[];local_state:string;external_state:string|null;external_id:string|null;external_url:string|null;availability:string};
export type AdapterResult =
 | {state:'published';externalId:string;url:string}
 | {state:'synchronized';externalId:string;url:string;snapshot:{title:string;description:string|null;priceCents:number|null;availability:string|null}}
 | {state:'awaiting_confirmation';correlationId:string}
 | {state:'intervention';errorCode:string}
 | {state:'failed';errorCode:string}
 | {state:'inconclusive';errorCode:string};
/**
 * The adapter owns isolated browser/network policy, validates session and determines
 * whether an external action was actually sent. It must not log session contents.
 * Success of submission is not success of publication. The adapter may only return
 * an import correlation for a later independently verified reconciliation.
 */
export interface OlxOperationAdapter {
 execute(input:{operation:ClaimedOperation;listing:Listing;session:Record<string,unknown>}):Promise<AdapterResult>;
}
const validCode=/^[A-Z][A-Z0-9_]{0,63}$/;
const correlation=/^[A-Za-z0-9_-]{1,128}$/;
export function validateAdapterResult(input:unknown):AdapterResult{
 if(!input||typeof input!=='object'||Array.isArray(input))return {state:'inconclusive',errorCode:'INVALID_ADAPTER_RESULT'};
 const result=input as Record<string,unknown>;
 if(result.state==='published'&&typeof result.externalId==='string'&&/^\d{1,32}$/.test(result.externalId)&&typeof result.url==='string'&&Object.keys(result).every(k=>k==='state'||k==='externalId'||k==='url')){try{const url=new URL(result.url);const pathId=url.pathname.match(/\/(\d{1,32})(?:\.htm|\/|$)/)?.[1];if(url.protocol==='https:'&&(url.hostname==='olx.com.br'||url.hostname.endsWith('.olx.com.br'))&&pathId===result.externalId)return {state:'published',externalId:result.externalId,url:url.toString()}}catch{/* invalid adapter URL */}}
 if(result.state==='synchronized'&&typeof result.externalId==='string'&&/^\d{1,32}$/.test(result.externalId)&&typeof result.url==='string'&&result.snapshot&&typeof result.snapshot==='object'&&!Array.isArray(result.snapshot)&&Object.keys(result).every(k=>['state','externalId','url','snapshot'].includes(k))){const snapshot=result.snapshot as Record<string,unknown>;if(Object.keys(snapshot).every(k=>['title','description','priceCents','availability'].includes(k))&&typeof snapshot.title==='string'&&snapshot.title.length<=300&&(snapshot.description===null||typeof snapshot.description==='string'&&snapshot.description.length<=10000)&&(snapshot.priceCents===null||Number.isSafeInteger(snapshot.priceCents)&&Number(snapshot.priceCents)>=0)&&(snapshot.availability===null||typeof snapshot.availability==='string'&&snapshot.availability.length<=80)){try{const url=new URL(result.url);const pathId=url.pathname.match(/\/(\d{1,32})(?:\.htm|\/|$)/)?.[1];if(url.protocol==='https:'&&(url.hostname==='olx.com.br'||url.hostname.endsWith('.olx.com.br'))&&pathId===result.externalId)return {state:'synchronized',externalId:result.externalId,url:url.toString(),snapshot:{title:snapshot.title,description:snapshot.description as string|null,priceCents:snapshot.priceCents as number|null,availability:snapshot.availability as string|null}}}catch{/* invalid adapter URL */}}}
 if(result.state==='awaiting_confirmation'&&typeof result.correlationId==='string'&&correlation.test(result.correlationId)&&Object.keys(result).every(k=>k==='state'||k==='correlationId'))return {state:'awaiting_confirmation',correlationId:result.correlationId};
 if((result.state==='intervention'||result.state==='failed'||result.state==='inconclusive')&&typeof result.errorCode==='string'&&validCode.test(result.errorCode)&&Object.keys(result).every(k=>k==='state'||k==='errorCode'))return {state:result.state,errorCode:result.errorCode};
 return {state:'inconclusive',errorCode:'INVALID_ADAPTER_RESULT'};
}

/** Serialized local polling; database lease also protects concurrent API processes. */
@Injectable()
export class RumoOlxWorker implements OnModuleInit,OnModuleDestroy {
 private timer?:ReturnType<typeof setInterval>;
 private running=false;
 constructor(@Inject(Db) private readonly db:Db,
  @Inject(RumoOlxOperationLedger) private readonly ledger:RumoOlxOperationLedger,
  @Inject(PluginRegistry) private readonly plugins:PluginRegistry,
  @Inject(PluginNotifications) private readonly notifications:PluginNotifications,
  @Optional() @Inject(OLX_OPERATION_ADAPTER) private readonly adapter?:OlxOperationAdapter){}
 onModuleInit(){this.timer=setInterval(()=>{void this.tick().catch(()=>undefined)},15_000);this.timer.unref()}
 onModuleDestroy(){if(this.timer)clearInterval(this.timer)}
 async tick(){
  if(this.running||!this.plugins.isEnabled('rumo-olx'))return;
  this.running=true;
  try{
   await this.ledger.recoverExpired();
   await this.enqueueScheduledSyncs();
   const operation=await this.ledger.claim();if(!operation)return;
   await this.process(operation);
  }finally{this.running=false}
 }
 private async enqueueScheduledSyncs(){
  await this.db.query(`WITH due AS (
   SELECT l.id,l.owner_id,s.sync_interval_minutes FROM rumo_sale_listings l JOIN rumo_olx_settings s ON s.owner_id=l.owner_id
   WHERE s.sync_interval_minutes>=15 AND l.external_id IS NOT NULL AND l.external_url IS NOT NULL
    AND COALESCE(l.last_sync,l.created_at)<=now()-(s.sync_interval_minutes*interval '1 minute')
    AND (l.scheduled_sync_at IS NULL OR l.scheduled_sync_at<=now()-(s.sync_interval_minutes*interval '1 minute'))
    AND NOT EXISTS(SELECT 1 FROM rumo_sale_operations o WHERE o.listing_id=l.id AND o.owner_id=l.owner_id AND o.state IN ('queued','running','awaiting_confirmation','intervention','inconclusive'))
   ORDER BY COALESCE(l.last_sync,l.created_at),l.id LIMIT 20 FOR UPDATE OF l SKIP LOCKED
  ), created AS (
   INSERT INTO rumo_sale_operations(owner_id,listing_id,request_id,kind)
   SELECT owner_id,id,gen_random_uuid(),'sync' FROM due WHERE true
   ON CONFLICT DO NOTHING RETURNING id,listing_id,owner_id,state
  ), marked AS (
   UPDATE rumo_sale_listings l SET scheduled_sync_at=now() FROM created c WHERE l.id=c.listing_id AND l.owner_id=c.owner_id RETURNING l.id
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,state FROM created)
  SELECT id FROM created`);
 }
 private async process(operation:ClaimedOperation){
  // Do not claim that a partially implemented connector can publish; make the
  // absence explicit without opening or decrypting another user's session.
  if(!this.adapter){await this.ledger.workerResult(operation.id,operation.lease_id,'intervention','ADAPTER_UNAVAILABLE');return}
   const listing=await this.db.one<Listing>('SELECT l.id,l.product_id,l.title,l.description,l.price_cents,l.external_category,l.external_attributes,l.selected_image_ids,l.local_state,l.external_state,l.external_id,l.external_url,p.availability FROM rumo_sale_listings l JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id WHERE l.id=$1 AND l.owner_id=$2',[operation.listing_id,operation.owner_id]);
  if(!listing){await this.ledger.workerResult(operation.id,operation.lease_id,'failed','LISTING_NOT_FOUND');return}
  const entry=await this.db.one<{encrypted_state:string|null;state:string}>('SELECT encrypted_state,state FROM rumo_olx_sessions WHERE owner_id=$1',[operation.owner_id]);
  if(operation.kind==='sync'){
   let result:AdapterResult;try{result=validateAdapterResult(await this.adapter.execute({operation,listing,session:{}}))}catch{result={state:'inconclusive',errorCode:'EXECUTION_INCONCLUSIVE'}}
   if(result.state==='synchronized'){const synced=await this.ledger.workerSynchronized(operation,result.externalId,result.url,result.snapshot);await this.notifications.publish('rumo-olx',operation.owner_id,{kind:'listing_synced',title:synced.sync_state==='divergent'?'Dados da OLX divergem do rascunho':'Leitura OLX concluída',body:synced.sync_state==='partial'?'O snapshot foi salvo; alguns campos não estavam disponíveis publicamente.':synced.sync_state==='divergent'?'O snapshot público difere dos campos locais; revise antes de editar.':'O snapshot público foi registrado sem alterar os campos locais.',targetUrl:'/olx'})}
   else {const notFound='errorCode'in result&&result.errorCode==='EXTERNAL_LISTING_NOT_FOUND';if(notFound)await this.ledger.workerListingNotFound(operation);else await this.ledger.workerResult(operation.id,operation.lease_id,result.state==='published'?'inconclusive':result.state,result.state==='published'?'INVALID_SYNC_RESULT':'errorCode'in result?result.errorCode:undefined);await this.notifications.publish('rumo-olx',operation.owner_id,{kind:'operation_attention',title:notFound?'Anúncio não localizado na OLX':'Não foi possível sincronizar o anúncio',body:notFound?'A leitura pública não encontrou o endereço vinculado. O cadastro local foi preservado; confira o endereço e o estado na OLX.':'A consulta não foi concluída. O cadastro local foi preservado; confira os detalhes em Operações antes de tentar novamente.',targetUrl:'/olx'})}
   return;
  }
  if(!entry?.encrypted_state||entry.state!=='valid'){
   await this.ledger.workerResult(operation.id,operation.lease_id,'intervention','AUTHENTICATION_REQUIRED');return;
  }
  let session:Record<string,unknown>;
  try{session=decryptVaultPayload(entry.encrypted_state)}catch{await this.ledger.workerResult(operation.id,operation.lease_id,'intervention','SESSION_UNAVAILABLE');return}
  // Secrets and untrusted adapter errors are deliberately excluded from logs and ledger.
  let result:AdapterResult;
  try{result=validateAdapterResult(await this.adapter.execute({operation,listing,session}))}
  catch{result={state:'inconclusive',errorCode:'EXECUTION_INCONCLUSIVE'}}
  if(result.state==='published'){
   await this.ledger.workerPublished(operation, result.externalId,result.url);
   await this.notifications.publish('rumo-olx',operation.owner_id,{kind:operation.kind==='update'?'listing_updated':'listing_published',title:operation.kind==='update'?'Atualização confirmada na OLX':'Anúncio confirmado na OLX',body:operation.kind==='update'?'A alteração foi confirmada e vinculada ao anúncio no Rumo.':'A publicação foi verificada e vinculada ao anúncio no Rumo.',targetUrl:'/olx'});
  }
  else if(result.state==='synchronized')await this.ledger.workerResult(operation.id,operation.lease_id,'inconclusive','UNEXPECTED_SYNC_RESULT');
  else if(result.state==='awaiting_confirmation')await this.ledger.workerResult(operation.id,operation.lease_id,result.state,undefined,result.correlationId);
  else{
   await this.ledger.workerResult(operation.id,operation.lease_id,result.state,result.errorCode);
   await this.notifications.publish('rumo-olx',operation.owner_id,{kind:'operation_attention',title:'A operação OLX precisa de atenção',body:'Abra operações para revisar o resultado e decidir se deve retomar ou conciliar.',targetUrl:'/olx'});
  }
 }
}
