import {randomUUID} from 'node:crypto';
import {HttpException,Inject,Injectable} from '@nestjs/common';
import {Db} from '../../db';

export type OperationKind='publish'|'update'|'sync';
export type OperationState='queued'|'running'|'awaiting_confirmation'|'intervention'|'completed'|'failed'|'cancelled'|'inconclusive';
export type ClaimedOperation={id:string;owner_id:string;listing_id:string;kind:OperationKind;state:'running';attempts:number;lease_id:string;lease_until:Date};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function uuid(value:string){if(typeof value!=='string'||!UUID.test(value))throw new HttpException('Identificador inválido.',400);return value}
function fail(message:string,status=409):never{throw new HttpException(message,status)}
const validKinds:readonly string[]=['publish','update','sync'];
const resultStates:readonly string[]=['awaiting_confirmation','intervention','failed','inconclusive'];
const codePattern=/^[A-Z][A-Z0-9_]{0,63}$/;
const listingIdFromUrl=(url:URL)=>url.pathname.match(/\/(\d{1,32})(?:\.htm|\/|$)/)?.[1]||null;

/** Local ledger only. Callers must authorize actor and obtain user confirmation before enqueueing. */
@Injectable()
export class RumoOlxOperationLedger {
 constructor(@Inject(Db) private readonly db:Db){}
 async enqueue(owner:string,listingId:string,requestId:string,kind:OperationKind,confirmed:boolean){
  uuid(owner);uuid(listingId);uuid(requestId);
  if(!validKinds.includes(kind)||confirmed!==true)fail('Operação e confirmação explícita são obrigatórias.',400);
  const existing=await this.db.one<{id:string;listing_id:string;kind:OperationKind;state:OperationState}>('SELECT id,listing_id,kind,state FROM rumo_sale_operations WHERE owner_id=$1 AND request_id=$2',[owner,requestId]);
  if(existing){if(existing.listing_id!==listingId||existing.kind!==kind)fail('A solicitação já foi usada para outra operação.');return existing}
  try{
   const row=await this.db.one<{id:string;listing_id:string;kind:OperationKind;state:OperationState}>(`WITH created AS (
    INSERT INTO rumo_sale_operations(owner_id,listing_id,request_id,kind)
    SELECT $1,$2,$3,$4 WHERE EXISTS (SELECT 1 FROM rumo_sale_listings WHERE owner_id=$1 AND id=$2)
    ON CONFLICT(owner_id,request_id) DO NOTHING RETURNING id,listing_id,kind,state
   ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,state FROM created)
   SELECT * FROM created`,[owner,listingId,requestId,kind]);
   if(row)return row;
   const replay=await this.db.one<{id:string;listing_id:string;kind:OperationKind;state:OperationState}>('SELECT id,listing_id,kind,state FROM rumo_sale_operations WHERE owner_id=$1 AND request_id=$2',[owner,requestId]);
   if(replay){if(replay.listing_id!==listingId||replay.kind!==kind)fail('A solicitação já foi usada para outra operação.');return replay}
   return fail('Anúncio não encontrado.',404);
  }catch(error){if((error as {code?:string}).code==='23505')return fail('Já existe uma operação pendente para este anúncio.');throw error}
 }
 list(owner:string){uuid(owner);return this.db.query('SELECT id,listing_id,kind,state,attempts,correlation_id,error_code,created_at,started_at,finished_at,updated_at FROM rumo_sale_operations WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 200',[owner])}
 async diagnosticContext(owner:string,id:string){uuid(owner);uuid(id);const row=await this.db.one<{kind:OperationKind;state:OperationState;error_code:string|null;title:string;external_category:string|null;external_state:string|null}>('SELECT o.kind,o.state,o.error_code,l.title,l.external_category,l.external_state FROM rumo_sale_operations o JOIN rumo_sale_listings l ON l.id=o.listing_id AND l.owner_id=o.owner_id WHERE o.id=$1 AND o.owner_id=$2',[id,owner]);return row||fail('Operação não encontrada.',404)}
 /** Atomically claims only queued work. It does not call the external platform. */
 async claim():Promise<ClaimedOperation|null>{
  const lease=randomUUID();
  return this.db.one<ClaimedOperation>(`WITH next AS (
   SELECT id FROM rumo_sale_operations WHERE state='queued' AND attempts<3 ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1
  ), claimed AS (
   UPDATE rumo_sale_operations o SET state='running',attempts=o.attempts+1,lease_id=$1,lease_until=now()+interval '10 minutes',started_at=COALESCE(started_at,now()),updated_at=now()
   FROM next WHERE o.id=next.id RETURNING o.id,o.owner_id,o.listing_id,o.kind,o.state,o.attempts,o.lease_id,o.lease_until
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,state FROM claimed)
  SELECT * FROM claimed`,[lease]);
 }
 /** Worker completion requires its current, unexpired lease. Correlation is an import identifier, never an access token. */
 async workerResult(id:string,lease:string,state:'awaiting_confirmation'|'intervention'|'failed'|'inconclusive',errorCode?:string,correlationId?:string){
  uuid(id);uuid(lease);if(!resultStates.includes(state)||errorCode!==undefined&&!codePattern.test(errorCode)||correlationId!==undefined&&!/^[A-Za-z0-9_-]{1,128}$/.test(correlationId))fail('Resultado inválido.',400);
  const row=await this.db.one(`WITH changed AS (
   UPDATE rumo_sale_operations SET state=$3,error_code=$4,correlation_id=$5,lease_id=NULL,lease_until=NULL,updated_at=now(),finished_at=CASE WHEN $3='failed' THEN now() ELSE NULL END
   WHERE id=$1 AND lease_id=$2 AND state='running' AND lease_until>now() RETURNING id,state,error_code
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state,error_code) SELECT id,state,error_code FROM changed)
  SELECT * FROM changed`,[id,lease,state,errorCode||null,correlationId||null]);
  return row||fail('A operação não está em execução ou o prazo expirou.');
 }
 /** Publishes local state only after the trusted adapter returns a verified OLX item URL and ID. */
 async workerPublished(operation:ClaimedOperation,externalId:string,url:string){
  uuid(operation.id);uuid(operation.lease_id);if(!/^\d{1,32}$/.test(externalId))fail('Identificador externo inválido.',400);
  let parsed:URL;try{parsed=new URL(url)}catch{return fail('URL externa inválida.',400)}
  if(parsed.protocol!=='https:'||!(parsed.hostname==='olx.com.br'||parsed.hostname.endsWith('.olx.com.br'))||parsed.username||parsed.password||listingIdFromUrl(parsed)!==externalId)fail('URL externa inválida.',400);
  const row=await this.db.one(`WITH changed AS (
   UPDATE rumo_sale_operations SET state='completed',error_code=NULL,correlation_id=$4,lease_id=NULL,lease_until=NULL,updated_at=now(),finished_at=now()
   WHERE id=$1 AND owner_id=$2 AND lease_id=$3 AND state='running' AND lease_until>now() RETURNING id,listing_id,owner_id,state
  ), listing AS (
   UPDATE rumo_sale_listings l SET external_state='published',external_id=$5,external_url=$6,last_sync=now(),updated_at=now()
   FROM changed c WHERE l.id=c.listing_id AND l.owner_id=c.owner_id RETURNING l.id
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,'completed' FROM changed)
  SELECT c.id FROM changed c JOIN listing l ON true`,[operation.id,operation.owner_id,operation.lease_id,externalId,externalId,parsed.toString()]);
  return row||fail('A operação ou o anúncio não está mais sob esta execução.');
 }
 async workerSynchronized(operation:ClaimedOperation,externalId:string,url:string,snapshot:{title:string;description:string|null;priceCents:number|null;availability:string|null}){
  uuid(operation.id);uuid(operation.lease_id);if(!/^\d{1,32}$/.test(externalId))fail('Identificador externo inválido.',400);
  let parsed:URL;try{parsed=new URL(url)}catch{return fail('URL externa inválida.',400)}
  if(parsed.protocol!=='https:'||!(parsed.hostname==='olx.com.br'||parsed.hostname.endsWith('.olx.com.br'))||parsed.username||parsed.password||listingIdFromUrl(parsed)!==externalId)fail('URL externa inválida.',400);
  const row=await this.db.one<{id:string;sync_state:string}>(`WITH changed AS (
   UPDATE rumo_sale_operations SET state='completed',error_code=NULL,correlation_id=$4,lease_id=NULL,lease_until=NULL,updated_at=now(),finished_at=now()
   WHERE id=$1 AND owner_id=$2 AND lease_id=$3 AND state='running' AND lease_until>now() RETURNING id,listing_id,owner_id,state
  ), listing AS (
   UPDATE rumo_sale_listings l SET external_state='published',external_snapshot=$7::jsonb,sync_state=CASE WHEN $9::text IS NULL OR $10::integer IS NULL THEN 'partial' WHEN l.title=$8 AND l.description=$9 AND l.price_cents=$10 THEN 'in_sync' ELSE 'divergent' END,last_sync=now(),updated_at=now()
   FROM changed c WHERE l.id=c.listing_id AND l.owner_id=c.owner_id AND l.external_id=$5 AND l.external_url=$6 RETURNING l.id,l.sync_state
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,'completed' FROM changed)
  SELECT c.id,l.sync_state FROM changed c JOIN listing l ON true`,[operation.id,operation.owner_id,operation.lease_id,externalId,externalId,parsed.toString(),JSON.stringify(snapshot),snapshot.title,snapshot.description,snapshot.priceCents]);
  return row||fail('A operação ou o vínculo externo não está mais sob esta execução.');
 }
 async workerListingNotFound(operation:ClaimedOperation){
  uuid(operation.id);uuid(operation.lease_id);
  const row=await this.db.one(`WITH changed AS (
   UPDATE rumo_sale_operations SET state='failed',error_code='EXTERNAL_LISTING_NOT_FOUND',lease_id=NULL,lease_until=NULL,finished_at=now(),updated_at=now()
   WHERE id=$1 AND owner_id=$2 AND lease_id=$3 AND kind='sync' AND state='running' AND lease_until>now() RETURNING id,listing_id,owner_id
  ), listing AS (
   UPDATE rumo_sale_listings l SET external_state='not_found',sync_state='divergent',last_sync=now(),updated_at=now()
   FROM changed c WHERE l.id=c.listing_id AND l.owner_id=c.owner_id RETURNING l.id
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state,error_code) SELECT id,'failed','EXTERNAL_LISTING_NOT_FOUND' FROM changed)
  SELECT c.id FROM changed c JOIN listing l ON true`,[operation.id,operation.owner_id,operation.lease_id]);
  return row||fail('A operação não está mais sob esta execução.');
 }
 /** Interrupted work may already have caused an external effect; never requeue it. */
 async recoverExpired(){
  return this.db.query(`WITH changed AS (
   UPDATE rumo_sale_operations SET state='inconclusive',error_code='EXECUTION_INTERRUPTED',lease_id=NULL,lease_until=NULL,updated_at=now()
   WHERE state='running' AND lease_until<=now() RETURNING id,state,error_code
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state,error_code) SELECT id,state,error_code FROM changed)
  SELECT id FROM changed`);
 }
 async cancel(owner:string,id:string){
  uuid(owner);uuid(id);
  const row=await this.db.one(`WITH changed AS (
   UPDATE rumo_sale_operations SET state='cancelled',finished_at=now(),updated_at=now() WHERE id=$1 AND owner_id=$2 AND state='queued' RETURNING id,state
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,state FROM changed)
  SELECT * FROM changed`,[id,owner]);return row||fail('Somente operações pendentes podem ser canceladas.');
 }
 async retryIntervention(owner:string,id:string){
  uuid(owner);uuid(id);
  const row=await this.db.one(`WITH changed AS (
   UPDATE rumo_sale_operations SET state='queued',error_code=NULL,correlation_id=NULL,finished_at=NULL,updated_at=now()
   WHERE id=$1 AND owner_id=$2 AND state='intervention' AND attempts<3 RETURNING id,state
  ), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,state FROM changed)
  SELECT * FROM changed`,[id,owner]);return row||fail('Esta intervenção não pode ser repetida automaticamente.');
 }
 async reconcile(owner:string,id:string,input:unknown){
  uuid(owner);uuid(id);if(!input||typeof input!=='object'||Array.isArray(input))return fail('Confirmação inválida.',400);
  const body=input as Record<string,unknown>;
  if(body.confirmed!==true||!['published','not_published'].includes(String(body.outcome)))return fail('Confirme o resultado observado na OLX.',400);
  if(body.outcome==='not_published'){
   if(Object.keys(body).some(key=>!['confirmed','outcome'].includes(key)))return fail('Campo não permitido.',400);
   const row=await this.db.one(`WITH changed AS (UPDATE rumo_sale_operations SET state='failed',error_code='USER_CONFIRMED_NOT_PUBLISHED',finished_at=now(),updated_at=now() WHERE id=$1 AND owner_id=$2 AND state IN ('awaiting_confirmation','inconclusive') RETURNING id,state,error_code), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state,error_code) SELECT id,state,error_code FROM changed) SELECT * FROM changed`,[id,owner]);return row||fail('A operação não aguarda reconciliação.');
  }
  if(Object.keys(body).some(key=>!['confirmed','outcome','external_id','external_url'].includes(key))||typeof body.external_id!=='string'||!/^\d{1,32}$/.test(body.external_id)||typeof body.external_url!=='string')return fail('Informe o identificador e a URL confirmados na OLX.',400);
  let url:URL;try{url=new URL(body.external_url)}catch{return fail('URL da OLX inválida.',400)}
  if(url.protocol!=='https:'||!(url.hostname==='olx.com.br'||url.hostname.endsWith('.olx.com.br'))||url.username||url.password||listingIdFromUrl(url)!==body.external_id)return fail('URL da OLX inválida.',400);
  const row=await this.db.one(`WITH changed AS (UPDATE rumo_sale_operations SET state='completed',error_code=NULL,correlation_id=$3,finished_at=now(),updated_at=now() WHERE id=$1 AND owner_id=$2 AND state IN ('awaiting_confirmation','inconclusive') RETURNING id,listing_id,owner_id), listing AS (UPDATE rumo_sale_listings l SET external_state='published',external_id=$3,external_url=$4,last_sync=now(),updated_at=now() FROM changed c WHERE l.id=c.listing_id AND l.owner_id=c.owner_id RETURNING l.id), event AS (INSERT INTO rumo_sale_operation_events(operation_id,state) SELECT id,'completed' FROM changed) SELECT c.id FROM changed c JOIN listing l ON true`,[id,owner,body.external_id,url.toString()]);return row||fail('A operação não aguarda reconciliação.');
 }
}
