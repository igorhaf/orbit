import {isBrowserResourceObservation} from './domain/browser-resource-observation';
import {randomUUID} from 'node:crypto';
import type {DatabasePort} from './database-port';
import type {IntegrationLossJournal,IntegrationLossReport} from './integration-loss-journal';
import {MAX_INTEGRATION_BODY_BYTES,type IntegrationObservation} from './plugins/integration-observation';
import {isObservedIntegrationComponent} from './domain/observability';

const flushIntervalMs=5000;
const retentionIntervalMs=300000;
const lossCheckpointIntervalMs=250;
const capacity=1024;
const batchSize=128;
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=1_000_000_000;
const nullableCount=(value:unknown)=>value===null||count(value);
const nullableBodyBytes=(value:unknown)=>value===null||typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=MAX_INTEGRATION_BODY_BYTES;
const emptyLosses=()=>({overload:0,invalid:0,shutdown:0,unconfirmed:0});
type LossKind=keyof ReturnType<typeof emptyLosses>;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

function valid(event:IntegrationObservation):boolean{
  const browser=event.component==='olx_browser'||event.component==='olx_session';
  const session=event.component==='olx_session';
  const check=event.component==='olx_session_check';
  const result=event.operationResult;
  const cpu=event.responseDecodeCpuMicros??null;
  if(event.browserResources!==undefined&&(!browser||!isBrowserResourceObservation(event.browserResources)||session&&event.browserResources.browserRequestsSized!==0))return false;
  if(event.runId!==undefined&&(!['forge_gateway','workspace_gateway'].includes(event.component)||event.method!=='POST'||typeof event.runId!=='string'||!uuid.test(event.runId)))return false;
  if(event.operationId!==undefined&&(event.component!=='webhooks'||typeof event.operationId!=='string'||!uuid.test(event.operationId)))return false;
  if(!nullableCount(cpu)||cpu!==null&&(browser||check||event.responseBytes===null))return false;
  if(browser){
    const outcomes=session?['captured','closed','failed']:['published','intervention','failed','inconclusive'];
    if(event.method!=='BROWSER'||!result||!outcomes.includes(result)||event.statusCode!==null||event.requestBytes!==null||event.responseBytes!==null||event.failed!==(session?result==='failed':result!=='published'))return false;
  }else if(check){
    const status=event.statusCode;
    if(event.method!=='GET'||!result||!['valid','expired','unknown'].includes(result)||event.requestBytes!==null||event.responseBytes!==null||
      event.failed!==(status===null||status<200||status>=300)||result==='valid'&&status!==200||result==='expired'&&(status===null||status!==401&&(status<300||status>=400)))return false;
  }else if(result!==undefined||event.method==='BROWSER')return false;
  return uuid.test(event.id)&&event.component!=='integration_collector'&&isObservedIntegrationComponent(event.component)&&
    ['GET','POST','PUT','DELETE','PATCH','BROWSER'].includes(event.method)&&count(event.attempt)&&event.attempt>=1&&event.attempt<=100&&
    typeof event.observedAt==='string'&&Number.isFinite(Date.parse(event.observedAt))&&count(event.durationMs)&&
    (event.statusCode===null||count(event.statusCode)&&event.statusCode>=100&&event.statusCode<=599)&&
    nullableBodyBytes(event.requestBytes)&&nullableBodyBytes(event.responseBytes)&&typeof event.failed==='boolean';
}

/** Bounded asynchronous sink. Provider calls never wait for the database. */
export class IntegrationObservationCollector {
  private queue:IntegrationObservation[]=[];
  private active:Promise<void>|undefined;
  private timer:ReturnType<typeof setInterval>|undefined;
  private nextRetention=0;
  private stopped=false;
  private drainTask:ReturnType<typeof setImmediate>|undefined;
  private lossCheckpointTask:ReturnType<typeof setTimeout>|undefined;
  private retryNotBefore=0;
  private correlationRetryAt=0;
  private runRetryAt=0;
  private dropped=0;
  private losses=emptyLosses();
  private unconfirmedReport:IntegrationLossReport|undefined;
  private journalPending=true;
  constructor(private readonly db:Pick<DatabasePort,'query'>,private readonly journal?:IntegrationLossJournal){}

  readonly record=(event:IntegrationObservation)=>{
    if(this.stopped){this.lose('shutdown');return;}
    if(!valid(event)){this.lose('invalid');return;}
    if(this.queue.length>=capacity){this.lose('overload');return;}
    // Construct a fixed payload; extra fields from a caller never enter the queue.
    const {id,component,method,attempt,operationId,runId,observedAt,durationMs,statusCode,requestBytes,responseBytes,failed,operationResult,responseDecodeCpuMicros,browserResources}=event;
    this.queue.push({id,component,method,attempt,operationId,runId,observedAt,durationMs,statusCode,requestBytes,responseBytes,failed,operationResult,responseDecodeCpuMicros,browserResources:browserResources?{...browserResources}:undefined});
    this.scheduleDrain();
  };

  private lose(kind:LossKind,amount=1){
    this.dropped+=amount;
    this.losses[kind]=Math.min(1_000_000_000,this.losses[kind]+amount);
    this.scheduleLossCheckpoint();
  }

  // A full batch can drain on the next event-loop turn; low-volume traffic keeps
  // the periodic batch window. Failed inserts back off to the periodic cadence.
  private scheduleDrain(){
    if(!this.timer||this.stopped||this.active||this.drainTask||this.queue.length<batchSize||Date.now()<this.retryNotBefore)return;
    this.drainTask=setImmediate(()=>{this.drainTask=undefined;void this.flush();});
    this.drainTask.unref();
  }

  // Coalesce losses independently of PostgreSQL and outside the producing call.
  private scheduleLossCheckpoint(){
    if(!this.timer||this.stopped||!this.journal||this.lossCheckpointTask)return;
    this.lossCheckpointTask=setTimeout(()=>{this.lossCheckpointTask=undefined;this.checkpointLosses();},lossCheckpointIntervalMs);
    this.lossCheckpointTask.unref();
  }

  stats(){return {queued:this.queue.length,dropped:this.dropped};}

  onModuleInit(){
    if(this.timer||this.stopped)return;
    this.timer=setInterval(()=>void this.flush(),flushIntervalMs);
    this.timer.unref();
  }

  async onModuleDestroy(){
    this.stopped=true;
    if(this.timer)clearInterval(this.timer);
    if(this.drainTask)clearImmediate(this.drainTask);
    if(this.lossCheckpointTask)clearTimeout(this.lossCheckpointTask);
    await this.active;
    while(this.queue.length)await this.flush();
    await this.flush();
    this.journal?.close();
  }

  flush():Promise<void>{
    this.checkpointLosses();
    if(this.active)return this.active;
    const batch=this.queue.splice(0,batchSize),prune=Date.now()>=this.nextRetention;
    if(!batch.length&&!prune&&!this.unconfirmedReport&&!Object.values(this.losses).some(Boolean)&&!(this.journal&&this.journalPending))return Promise.resolve();
    if(prune)this.nextRetention=Date.now()+retentionIntervalMs;
    this.active=this.persist(batch,prune).finally(()=>{this.active=undefined;this.scheduleDrain();});
    return this.active;
  }

  private async persist(batch:IntegrationObservation[],prune:boolean){
    if(batch.length)try{
      const insert=(correlated:boolean,withRun=false)=>this.db.query(`INSERT INTO integration_transport_observations(id,component,method,attempt,${correlated?'operation_id,':''}${withRun?'gateway_run_id,':''}observed_at,duration_ms,status_code,request_bytes,response_bytes,failed,operation_result,decode_cpu_micros,
          browser_requests_started,browser_requests_finished,browser_requests_failed,browser_requests_sized,browser_request_body_bytes,browser_response_body_bytes,
          browser_cpu_samples,browser_observed_cpu_micros,browser_rss_samples,browser_sampled_peak_rss_kib)
        SELECT id,component,method,attempt,${correlated?'"operationId",':''}${withRun?'"runId",':''}"observedAt","durationMs","statusCode","requestBytes","responseBytes",failed,"operationResult","responseDecodeCpuMicros",
          ("browserResources"->>'browserRequestsStarted')::bigint,("browserResources"->>'browserRequestsFinished')::bigint,
          ("browserResources"->>'browserRequestsFailed')::bigint,("browserResources"->>'browserRequestsSized')::bigint,
          ("browserResources"->>'browserRequestBodyBytes')::bigint,("browserResources"->>'browserResponseBodyBytes')::bigint,
          ("browserResources"->>'browserCpuSamples')::bigint,("browserResources"->>'browserObservedCpuMicros')::bigint,
          ("browserResources"->>'browserRssSamples')::bigint,("browserResources"->>'browserSampledPeakRssKiB')::bigint
        FROM jsonb_to_recordset($1::jsonb) AS e(id uuid,component text,method text,attempt integer,"operationId" uuid,"runId" uuid,"observedAt" timestamptz,"durationMs" integer,"statusCode" integer,"requestBytes" bigint,"responseBytes" bigint,failed boolean,"operationResult" text,"responseDecodeCpuMicros" bigint,"browserResources" jsonb)
        ON CONFLICT DO NOTHING`,[JSON.stringify(batch)]);
      const correlated=Date.now()>=this.correlationRetryAt;
      const withRun=correlated&&Date.now()>=this.runRetryAt&&batch.some(event=>event.runId);
      try{
        try{await insert(correlated,withRun);}
        catch(error){
          const issue=error as {code?:string;message?:string};
          if(!withRun||issue.code!=='42703'||!issue.message?.includes('gateway_run_id'))throw error;
          this.runRetryAt=Date.now()+retentionIntervalMs;
          await insert(correlated);
        }
      }
      catch(error){
        // During staged migration, preserve old transport receipts. Retry the
        // new column periodically; absent correlation remains explicitly NULL.
        const issue=error as {code?:string;message?:string};
        if(!correlated||issue?.code!=='42703'||!issue.message?.includes('operation_id'))throw error;
        this.correlationRetryAt=Date.now()+retentionIntervalMs;
        await insert(false);
      }
      this.retryNotBefore=0;
    }catch{this.retryNotBefore=Date.now()+flushIntervalMs;this.lose('unconfirmed',batch.length);}
    await this.persistLossReport(prune);
    if(prune)await this.db.query(`WITH expired AS (SELECT id FROM integration_transport_observations WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 10000 FOR UPDATE SKIP LOCKED),
      expired_losses AS (SELECT id FROM integration_observation_losses WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 10000 FOR UPDATE SKIP LOCKED),
      pruned_losses AS (DELETE FROM integration_observation_losses r USING expired_losses e WHERE r.id=e.id)
      DELETE FROM integration_transport_observations r USING expired e WHERE r.id=e.id`).catch(()=>undefined);
  }

  private sealLosses(){
    if(!this.unconfirmedReport&&Object.values(this.losses).some(Boolean)){
      this.unconfirmedReport={id:randomUUID(),observedAt:new Date().toISOString(),...this.losses};
      this.losses=emptyLosses();
    }
  }

  private checkpointLosses(){
    if(!this.journal)return;
    this.sealLosses();
    if(!this.unconfirmedReport)return;
    try{
      this.journal.append(this.unconfirmedReport);
      this.unconfirmedReport=undefined;
      this.journalPending=true;
    }catch{/* Preserve the exact ID for a later retry or direct database confirmation. */}
  }

  private async persistLossReport(prune:boolean){
    this.sealLosses();
    this.checkpointLosses();
    // The bounded sweep may leave expired rows. Never replay them between sweeps.
    const cutoff=new Date(Date.now()-30*24*60*60*1000).toISOString();
    if(this.journal&&(this.journalPending||prune)){
      try{
        if(prune)this.journal.prune(cutoff);
        const reports=this.journal.pending(batchSize,cutoff);
        if(reports.length){
          await this.db.query(`INSERT INTO integration_observation_losses(id,observed_at,overload_count,invalid_count,shutdown_count,unconfirmed_count)
            SELECT id,"observedAt",overload,invalid,shutdown,unconfirmed
            FROM jsonb_to_recordset($1::jsonb) AS report(id uuid,"observedAt" timestamptz,overload integer,invalid integer,shutdown integer,unconfirmed integer)
            ON CONFLICT(id) DO NOTHING`,[JSON.stringify(reports)]);
          this.journal.acknowledge(reports.map(report=>report.id));
        }
        this.journalPending=reports.length>0&&this.journal.pending(1,cutoff).length>0;
      }catch{this.journalPending=true;}
    }
    // If the local journal cannot accept a report, retain its identity in memory.
    // PostgreSQL confirmation is still sufficient to release it.
    const report=this.unconfirmedReport;
    if(!report)return;
    if(report.observedAt<cutoff){this.unconfirmedReport=undefined;return;}
    try{
      await this.db.query(`INSERT INTO integration_observation_losses(id,observed_at,overload_count,invalid_count,shutdown_count,unconfirmed_count)
        VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING`,
      [report.id,report.observedAt,report.overload,report.invalid,report.shutdown,report.unconfirmed]);
      this.unconfirmedReport=undefined;
    }catch{/* Keep the exact report and ID until the database confirms it. */}
  }
}
