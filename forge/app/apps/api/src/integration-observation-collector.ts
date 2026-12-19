import type {DatabasePort} from './database-port';
import type {IntegrationObservation} from './plugins/integration-observation';
import {isObservedIntegrationComponent} from './product-observability-contract';

const flushIntervalMs=5000;
const retentionIntervalMs=300000;
const capacity=1024;
const batchSize=128;
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=1_000_000_000;
const nullableCount=(value:unknown)=>value===null||count(value);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

function valid(event:IntegrationObservation):boolean{
  return uuid.test(event.id)&&isObservedIntegrationComponent(event.component)&&
    ['GET','POST','PUT','DELETE','PATCH'].includes(event.method)&&count(event.attempt)&&event.attempt>=1&&event.attempt<=100&&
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
  constructor(private readonly db:Pick<DatabasePort,'query'>){}

  readonly record=(event:IntegrationObservation)=>{
    if(this.stopped||!valid(event)||this.queue.length>=capacity){this.dropped++;return;}
    // Construct a fixed payload; extra fields from a caller never enter the queue.
    const {id,component,method,attempt,observedAt,durationMs,statusCode,requestBytes,responseBytes,failed}=event;
    this.queue.push({id,component,method,attempt,observedAt,durationMs,statusCode,requestBytes,responseBytes,failed});
  };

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
  }

  flush():Promise<void>{
    if(this.active)return this.active;
    const batch=this.queue.splice(0,batchSize),prune=Date.now()>=this.nextRetention;
    if(!batch.length&&!prune)return Promise.resolve();
    if(prune)this.nextRetention=Date.now()+retentionIntervalMs;
    this.active=this.persist(batch,prune).catch(()=>{this.dropped+=batch.length;}).finally(()=>{this.active=undefined;});
    return this.active;
  }

  private async persist(batch:IntegrationObservation[],prune:boolean){
    await this.db.query(`INSERT INTO integration_transport_observations(id,component,method,attempt,observed_at,duration_ms,status_code,request_bytes,response_bytes,failed)
      SELECT id,component,method,attempt,"observedAt","durationMs","statusCode","requestBytes","responseBytes",failed
      FROM jsonb_to_recordset($1::jsonb) AS e(id uuid,component text,method text,attempt integer,"observedAt" timestamptz,"durationMs" integer,"statusCode" integer,"requestBytes" bigint,"responseBytes" bigint,failed boolean)
      ON CONFLICT(id) DO NOTHING`,[JSON.stringify(batch)]);
    if(prune)await this.db.query(`WITH expired AS (SELECT id FROM integration_transport_observations WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 10000 FOR UPDATE SKIP LOCKED)
      DELETE FROM integration_transport_observations r USING expired e WHERE r.id=e.id`).catch(()=>undefined);
  }
}
