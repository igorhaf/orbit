import {randomUUID} from 'node:crypto';
import type {DatabasePort} from './database-port';
import {captureRuntimeResources} from './infrastructure/process-resources';
import {globalRuntimeResourceScope} from './domain/observability';
import type {ResourceScope,RuntimeResourceSample} from './ports/observability';

export const resourceSampleMinutes=5;
export const resourceRetentionDays=30;
const periodMs=resourceSampleMinutes*60_000;
type ReadDb=Pick<DatabasePort,'query'>;
export type RuntimeResourceBucket={bucket:string;samples:number;averageRssBytes:number;knownCpuIntervals:number;cpuMicros:number|null;knownIoIntervals:number;readBytes:number|null;writeBytes:number|null};
export type DatabaseCacheSample={source:'pg_stat_database';observedAt:string;blocksRead:number;blocksHit:number;statsReset:string|null};
export type RuntimeResourceHistory={sampleMinutes:typeof resourceSampleMinutes;retentionDays:typeof resourceRetentionDays;buckets:RuntimeResourceBucket[];databaseCache:DatabaseCacheSample|null};

const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const date=(value:unknown):value is string=>typeof value==='string'&&value.length<=40&&Number.isFinite(Date.parse(value));
function record(value:unknown):Record<string,unknown>|null{return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;}
function exact(row:Record<string,unknown>,keys:readonly string[]){return Object.keys(row).length===keys.length&&keys.every(key=>Object.hasOwn(row,key));}
export function normalizeRuntimeResourceHistory(value:unknown):RuntimeResourceHistory|null{
  const row=record(value);
  if(!row||!exact(row,['sampleMinutes','retentionDays','buckets','databaseCache'])||row.sampleMinutes!==resourceSampleMinutes||row.retentionDays!==resourceRetentionDays||!Array.isArray(row.buckets)||row.buckets.length>32)return null;
  const buckets:RuntimeResourceBucket[]=[];const seen=new Set<string>();
  for(const value of row.buckets){
    const b=record(value);
    if(!b||!exact(b,['bucket','samples','averageRssBytes','knownCpuIntervals','cpuMicros','knownIoIntervals','readBytes','writeBytes'])||!date(b.bucket)||seen.has(b.bucket)||!count(b.samples)||b.samples<1||!count(b.averageRssBytes)||!count(b.knownCpuIntervals)||!count(b.knownIoIntervals)||b.knownCpuIntervals>b.samples||b.knownIoIntervals>b.samples||!(b.knownCpuIntervals===0?b.cpuMicros===null:count(b.cpuMicros))||!(b.knownIoIntervals===0?b.readBytes===null&&b.writeBytes===null:count(b.readBytes)&&count(b.writeBytes)))return null;
    seen.add(b.bucket);buckets.push(b as RuntimeResourceBucket);
  }
  const cache=record(row.databaseCache);
  if(row.databaseCache!==null&&(!cache||!exact(cache,['source','observedAt','blocksRead','blocksHit','statsReset'])||cache.source!=='pg_stat_database'||!date(cache.observedAt)||!count(cache.blocksRead)||!count(cache.blocksHit)||cache.statsReset!==null&&!date(cache.statsReset)))return null;
  return {sampleMinutes:resourceSampleMinutes,retentionDays:resourceRetentionDays,buckets,databaseCache:cache as DatabaseCacheSample|null};
}

/** Independent collector; no prompt, request body, user, Card or credential is recorded. */
export class RuntimeResourceSampler {
  private readonly instanceId=randomUUID();
  private timer:ReturnType<typeof setInterval>|undefined;
  private active:Promise<void>|undefined;
  private stopped=false;
  constructor(private readonly db:ReadDb){}
  onModuleInit(){
    if(this.timer||this.stopped)return;
    this.timer=setInterval(()=>void this.sample(),periodMs);this.timer.unref();void this.sample();
  }
  async onModuleDestroy(){this.stopped=true;if(this.timer)clearInterval(this.timer);await this.active;}
  sample():Promise<void>{
    if(this.stopped)return Promise.resolve();
    if(this.active)return this.active;
    this.active=this.persist().catch(()=>undefined).finally(()=>{this.active=undefined;});
    return this.active;
  }
  private async persist(){
    const sample=captureRuntimeResources({});if(!sample)return;
    await persistRuntimeResourceSample(this.db,this.instanceId,sample);
  }
}

export async function persistRuntimeResourceSample(db:ReadDb,instanceId:string,sample:RuntimeResourceSample){
  // Cache counters come from the current database only. PostgreSQL stats may reset.
  // The five-minute slot makes concurrent/repeated writes from one process idempotent.
  await db.query(`INSERT INTO runtime_resource_samples(instance_id,bucket,observed_at,rss_bytes,cpu_micros,io_read_bytes,io_write_bytes,db_blocks_read,db_blocks_hit,db_stats_reset)
    SELECT $1,date_bin(interval '5 minutes',$2::timestamptz,timestamptz '2000-01-01 00:00:00+00'),$2,$3,$4,$5,$6,stats.blks_read,stats.blks_hit,stats.stats_reset
    FROM (SELECT 1) anchor LEFT JOIN pg_stat_database stats ON stats.datname=current_database()
    ON CONFLICT(instance_id,bucket) DO NOTHING`,[instanceId,sample.observedAt,sample.rssBytes,sample.cpuUserMicros+sample.cpuSystemMicros,sample.io?.readBytes??null,sample.io?.writeBytes??null]);
  // Retention is confined to operational telemetry. Bounded batches avoid large deletes.
  await db.query(`WITH expired AS (SELECT instance_id,bucket FROM runtime_resource_samples WHERE observed_at<now()-interval '30 days' ORDER BY observed_at LIMIT 1000 FOR UPDATE SKIP LOCKED),
    expired_retrieval AS (SELECT id FROM context_retrieval_observations WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 1000 FOR UPDATE SKIP LOCKED),
    pruned_retrieval AS (DELETE FROM context_retrieval_observations r USING expired_retrieval e WHERE r.id=e.id),
    expired_context_operations AS (SELECT id FROM context_operation_observations WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 1000 FOR UPDATE SKIP LOCKED),
    pruned_context_operations AS (DELETE FROM context_operation_observations r USING expired_context_operations e WHERE r.id=e.id),
    expired_plugin_operations AS (SELECT id FROM plugin_operation_observations WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 1000 FOR UPDATE SKIP LOCKED),
    pruned_plugin_operations AS (DELETE FROM plugin_operation_observations r USING expired_plugin_operations e WHERE r.id=e.id),
    expired_provider_processes AS (SELECT id FROM provider_process_observations WHERE observed_at<now()-interval '30 days' ORDER BY observed_at,id LIMIT 1000 FOR UPDATE SKIP LOCKED),
    pruned_provider_processes AS (DELETE FROM provider_process_observations r USING expired_provider_processes e WHERE r.id=e.id)
    DELETE FROM runtime_resource_samples r USING expired e WHERE r.instance_id=e.instance_id AND r.bucket=e.bucket`);
}

const historyCache=new WeakMap<ReadDb,Map<number,{expiresAt:number;result:Promise<RuntimeResourceHistory|null>}>>();
export function runtimeResourceHistory(db:ReadDb,scope:ResourceScope,hours:number):Promise<RuntimeResourceHistory|null>{
  if(!globalRuntimeResourceScope(scope)||![1,24,168,720].includes(hours))return Promise.resolve(null);
  let cache=historyCache.get(db);
  if(!cache){cache=new Map();historyCache.set(db,cache);}
  const now=Date.now(),cached=cache.get(hours);
  if(cached&&cached.expiresAt>now)return cached.result;
  const result=readRuntimeResourceHistory(db,hours);
  cache.set(hours,{expiresAt:now+60_000,result});
  return result;
}
async function readRuntimeResourceHistory(db:ReadDb,hours:number):Promise<RuntimeResourceHistory|null>{
  try{
    const [row]=await db.query<{buckets:unknown;databaseCache:unknown}>(`WITH windowed AS (
      SELECT *,lag(observed_at) OVER instance AS previous_at,lag(cpu_micros) OVER instance AS previous_cpu,
        lag(io_read_bytes) OVER instance AS previous_read,lag(io_write_bytes) OVER instance AS previous_write
      FROM runtime_resource_samples WHERE observed_at>=now()-($1::int*interval '1 hour') AND observed_at<=now()
      WINDOW instance AS (PARTITION BY instance_id ORDER BY observed_at,bucket)
    ), deltas AS (
      SELECT *,CASE WHEN previous_at IS NOT NULL AND observed_at>previous_at AND observed_at-previous_at<=interval '15 minutes' AND cpu_micros>=previous_cpu THEN cpu_micros-previous_cpu END AS cpu_delta,
        CASE WHEN previous_at IS NOT NULL AND observed_at>previous_at AND observed_at-previous_at<=interval '15 minutes' AND io_read_bytes>=previous_read AND io_write_bytes>=previous_write THEN io_read_bytes-previous_read END AS read_delta,
        CASE WHEN previous_at IS NOT NULL AND observed_at>previous_at AND observed_at-previous_at<=interval '15 minutes' AND io_read_bytes>=previous_read AND io_write_bytes>=previous_write THEN io_write_bytes-previous_write END AS write_delta
      FROM windowed
    ), aggregated AS (
      SELECT date_trunc(CASE WHEN $1::int<=24 THEN 'hour' ELSE 'day' END,observed_at) AS bucket,count(*)::int AS samples,
        round(avg(rss_bytes))::bigint AS "averageRssBytes",count(cpu_delta)::int AS "knownCpuIntervals",sum(cpu_delta)::bigint AS "cpuMicros",
        count(read_delta)::int AS "knownIoIntervals",sum(read_delta)::bigint AS "readBytes",sum(write_delta)::bigint AS "writeBytes"
      FROM deltas GROUP BY 1
    ) SELECT (SELECT COALESCE(jsonb_agg(to_jsonb(aggregated) ORDER BY bucket),'[]'::jsonb) FROM aggregated) AS buckets,
      (SELECT jsonb_build_object('source','pg_stat_database','observedAt',observed_at,'blocksRead',db_blocks_read,'blocksHit',db_blocks_hit,'statsReset',db_stats_reset)
       FROM windowed WHERE db_blocks_read IS NOT NULL AND db_blocks_hit IS NOT NULL ORDER BY observed_at DESC,bucket DESC LIMIT 1) AS "databaseCache"`,[hours]);
    return normalizeRuntimeResourceHistory({sampleMinutes:resourceSampleMinutes,retentionDays:resourceRetentionDays,buckets:row?.buckets,databaseCache:row?.databaseCache??null});
  }catch{return null;}
}
