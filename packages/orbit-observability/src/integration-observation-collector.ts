import {randomUUID} from 'node:crypto';
import type {DatabasePort} from './database-port';
import type {IntegrationObservation} from './plugins/integration-observation';
import {isObservedIntegrationComponent} from './product-observability-contract';

const flushIntervalMs=5000;
const retentionIntervalMs=300000;
const capacity=1024;
const batchSize=128;
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=1_000_000_000;
const nullableCount=(value:unknown)=>value===null||count(value);
const emptyLosses=()=>({overload:0,invalid:0,shutdown:0,unconfirmed:0});
type LossKind=keyof ReturnType<typeof emptyLosses>;
type LossReport=ReturnType<typeof emptyLosses>&{id:string;observedAt:string};
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

function valid(event:IntegrationObservation):boolean{
  const browser=event.component==='olx_browser';
  const result=event.operationResult;
  if(browser ? event.method!=='BROWSER'||!result||!['published','intervention','failed','inconclusive'].includes(result)
    ||event.statusCode!==null||event.requestBytes!==null||event.responseBytes!==null||event.failed!==(result!=='published')
    : result!==undefined||event.method==='BROWSER')return false;
  return uuid.test(event.id)&&event.component!=='integration_collector'&&isObservedIntegrationComponent(event.component)&&
    ['GET','POST','PUT','DELETE','PATCH','BROWSER'].includes(event.method)&&count(event.attempt)&&event.attempt>=1&&event.attempt<=100&&
    typeof event.observedAt==='string'&&Number.isFinite(Date.parse(event.observedAt))&&count(event.durationMs)&&
    (event.statusCode===null||count(event.statusCode)&&event.statusCode>=100&&event.statusCode<=599)&&
    nullableCount(event.requestBytes)&&nullableCount(event.responseBytes)&&typeof event.failed==='boolean';
}

/** Bounded asynchronous sink. Provider calls never wait for the database. */
export class IntegrationObservationCollector {
  private queue:IntegrationObservation[]=[];
  private active:Promise<void>|undefined;
  private timer:ReturnType<typeof setInterval>|undefined;
  private nextRetention=0;
  private stopped=false;
  private dropped=0;
  private losses=emptyLosses();
  private unconfirmedReport:LossReport|undefined;
  constructor(private readonly db:Pick<DatabasePort,'query'>){}

  readonly record=(event:IntegrationObservation)=>{
    if(this.stopped){this.lose('shutdown');return;}
    if(!valid(event)){this.lose('invalid');return;}
    if(this.queue.length>=capacity){this.lose('overload');return;}
    // Construct a fixed payload; extra fields from a caller never enter the queue.
    const {id,component,method,attempt,observedAt,durationMs,statusCode,requestBytes,responseBytes,failed,operationResult}=event;
    this.queue.push({id,component,method,attempt,observedAt,durationMs,statusCode,requestBytes,responseBytes,failed,operationResult});
  };

  private lose(kind:LossKind,amount=1){
    this.dropped+=amount;
    this.losses[kind]=Math.min(1_000_000_000,this.losses[kind]+amount);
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
    await this.active;
    while(this.queue.length)await this.flush();
    await this.flush();
  }

  flush():Promise<void>{
    if(this.active)return this.active;
    const batch=this.queue.splice(0,batchSize),prune=Date.now()>=this.nextRetention;
    if(!batch.length&&!prune&&!this.unconfirmedReport&&!Object.values(this.losses).some(Boolean))return Promise.resolve();
    if(prune)this.nextRetention=Date.now()+retentionIntervalMs;
    this.active=this.persist(batch,prune).finally(()=>{this.active=undefined;});
    return this.active;
  }

  private async persist(batch:IntegrationObservation[],prune:boolean){
    if(batch.length)try{
      await this.db.query(`INSERT INTO integration_transport_observations(id,component,method,attempt,observed_at,duration_ms,status_code,request_bytes,response_bytes,failed,operation_result)
        SELECT id,component,method,attempt,"observedAt","durationMs","statusCode","requestBytes","responseBytes",failed,"operationResult"
        FROM jsonb_to_recordset($1::jsonb) AS e(id uuid,component text,method text,attempt integer,"observedAt" timestamptz,"durationMs" integer,"statusCode" integer,"requestBytes" bigint,"responseBytes" bigint,failed boolean,"operationResult" text)
        ON CONFLICT(id) DO NOTHING`,[JSON.stringify(batch)]);
    }catch{this.lose('unconfirmed',batch.length);}
    await this.persistLossReport();
    if(prune)await this.db.query(`WITH expired AS (SELECT id FROM integration_transport_observations WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 10000 FOR UPDATE SKIP LOCKED),
      expired_losses AS (SELECT id FROM integration_observation_losses WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 10000 FOR UPDATE SKIP LOCKED),
      pruned_losses AS (DELETE FROM integration_observation_losses r USING expired_losses e WHERE r.id=e.id)
      DELETE FROM integration_transport_observations r USING expired e WHERE r.id=e.id`).catch(()=>undefined);
  }

  private async persistLossReport(){
    if(!this.unconfirmedReport&&Object.values(this.losses).some(Boolean)){
      this.unconfirmedReport={id:randomUUID(),observedAt:new Date().toISOString(),...this.losses};
      this.losses=emptyLosses();
    }
    const report=this.unconfirmedReport;
    if(!report)return;
    try{
      await this.db.query(`INSERT INTO integration_observation_losses(id,observed_at,overload_count,invalid_count,shutdown_count,unconfirmed_count)
        VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(id) DO NOTHING`,
      [report.id,report.observedAt,report.overload,report.invalid,report.shutdown,report.unconfirmed]);
      this.unconfirmedReport=undefined;
    }catch{/* Keep the exact report and ID until the database confirms it. */}
  }
}
