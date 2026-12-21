import {componentEvidenceCtes,componentEvidenceSelect,isComponentEvidenceComponent,componentEvidenceSupportsProduct,componentEvidenceComponents,componentEvidenceSchema,type ComponentEvidencePayload} from './component-evidence';
import {runtimeResourceHistory,normalizeRuntimeResourceHistory,type RuntimeResourceHistory} from './runtime-resource-history';
import {captureRuntimeResources,globalRuntimeResourceScope,normalizeRuntimeResources,type RuntimeResourceSample,contextTransferEventsSql,compactionWindowCtes,normalizeCompactionCounters,normalizeRetrievalCounters,mergeRemoteResourceCounters,mergeRemoteBrowserResourceCounters,connectionMeasurements,connectionWindowCtes,connectionWindowSelect,type ConnectionWindowMetric,normalizeConnectionWindow,budgetWindowCtes,normalizeBudgetWindow,type BudgetWindowMetric,type ObservabilityOperationMode,type ObservabilitySubsystem,observabilitySubsystems,agentResolutionEventsSql,integrationGateEventsSql,knowledgeGraphEventsSql,operationalMemoryEventsSql,semanticRetrievalEventsSql,retrievalObservationEventsSql,retrievalWindowCtes,modelBudgetEventsSql,recoveryEventsSql,modelCostReceiptsCtes,normalizeModelCostReceipt,type ModelCostReceipt,operationalAgentEventsSql,isObservabilityComponent,discoveryEventsSql,discoveryReviewAvailabilitySql,observabilityScopeSql,integrationTransportEventsSql,integrationTransportWindowCtes,isObservedIntegrationComponent,integrationComponentInProduct,normalizeIntegrationCounters,normalizeComponentEvidenceCounters} from './product-observability-contract';
import type { Db } from './db';
import {architectureOperationEventsSql,operationWindowCtes,localToolReceiptsCte,localToolEventsSql,localValidationEventsSql,type OperationCounters,architectureComponentReceiptsSql} from './architecture-operations';
import {dsrEventsSql,dsrWindowCtes,type ReconciliationWindow} from './dsr-observability';

export type ArchitectureProduct='forge'|'workspace'|'rumo'|'gastro-oceanica';
export type ArchitectureFilters = { component?: string | null; agent?: string | null; model?: string | null; product?: ArchitectureProduct | null; hours?: number; boardId?:string|null; cardScope?:string[]; operationMode?:ObservabilityOperationMode;subsystem?:ObservabilitySubsystem };

/** Forge-owned, bounded metadata view of persisted execution evidence. */
export async function architectureSnapshot(db: Db, cardId: string | null = null, runId: string | null = null, filters: ArchitectureFilters = {}) {
  const observedAt = new Date().toISOString();
  const {component = null, agent = null, model = null, product = null, hours = 720,boardId=null,cardScope=null,operationMode=null,subsystem=null} = filters;
  const resourceScope=globalRuntimeResourceScope({...filters,cardId,runId})?'global' as const:'filtered' as const;
  const runtimeResources:Partial<Record<ArchitectureProduct,RuntimeResourceSample|null>>=resourceScope==='global'&&(!product||product==='forge')?{forge:captureRuntimeResources({...filters,cardId,runId})}:{};
  const window = hours === 1 ? '1 hour' : `${hours} hours`;
  const runtimeHistory:Partial<Record<ArchitectureProduct,RuntimeResourceHistory|null>>={};
  if (![1, 24, 168, 720].includes(hours) || (product && !['forge','workspace','rumo','gastro-oceanica'].includes(product)) || (component && !isObservabilityComponent(component)) || (agent && (agent.length > 100 || !/^[\w.:/+-]+$/.test(agent))) || (model && (model.length > 100 || !/^[\w.:/@+-]+$/.test(model)))) throw new Error('Filtro de observabilidade inválido.');
  const history=resourceScope==='global'&&(!product||product==='forge')?runtimeResourceHistory(db,{...filters,cardId,runId},hours).then(value=>{runtimeHistory.forge=value;}):Promise.resolve();
  if(product==='rumo'||product==='gastro-oceanica')return {schema:'orbit-observability/1',status:'available' as const,observedAt,window,sampleLimit:100,cardId,runId,component,agent,model,product,hours,boardId,operationMode,subsystem,events:[] as SourceEvent[],metrics:[] as SourceMetric[],connections:[] as ConnectionWindowMetric[],modelCostReceipts:[] as ModelCostReceipt[],counts:{} as Record<string,number>,source:'remote-product-only',countsAre:'sample' as const,resourceScope,runtimeResources,runtimeHistory};
  const since = "now()-($6::int * interval '1 hour')";
  try {
    const discoveryAvailability=(!component||component==='discovery_review')?(await db.query<{available:boolean;publication_available:boolean}>(discoveryReviewAvailabilitySql))[0]:undefined;
  const includeDiscoveryReview=discoveryAvailability?.available===true;
    const observedSql=`
      SELECT id::text,component,phase,status,card_id::text,run_id::text,project_id::text,card_revision,agent,model,effort,observed_at,duration_ms,attempt,exit_code,step_id::text,product FROM (
        SELECT id::text,'orchestrator'::text AS component,stage AS phase,status,card_id,id AS run_id,project_id,card_revision,agent,input->>'selected_model' AS model,NULL::text AS effort,COALESCE(finished_at,started_at,created_at) AS observed_at,
          CASE WHEN started_at IS NOT NULL AND finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (finished_at-started_at))*1000)::int ELSE NULL END AS duration_ms,NULL::int AS attempt,NULL::int AS exit_code,NULL::uuid AS step_id,'forge'::text AS product
        FROM card_runs WHERE COALESCE(finished_at,started_at,created_at)>=${since}
        UNION ALL
        ${integrationGateEventsSql('forge')}
        UNION ALL
        ${integrationTransportEventsSql('forge')}
        UNION ALL
        ${dsrEventsSql()}
        UNION ALL
        ${architectureOperationEventsSql()}
        UNION ALL
        ${agentResolutionEventsSql('forge')}
        UNION ALL
        ${modelBudgetEventsSql('forge')}
        UNION ALL
        ${recoveryEventsSql('forge')}
        UNION ALL
        ${operationalAgentEventsSql('forge')}
        UNION ALL
        ${knowledgeGraphEventsSql('forge')}
        UNION ALL
        ${discoveryEventsSql('forge',includeDiscoveryReview,discoveryAvailability?.publication_available===true)}
        UNION ALL
        ${operationalMemoryEventsSql('forge')}
        UNION ALL
        ${semanticRetrievalEventsSql('forge')}
        UNION ALL
        ${retrievalObservationEventsSql('forge')}
        UNION ALL
        SELECT ('decision:'||id)::text,'orchestrator','decision_captured','recorded',card_id,id,project_id,card_revision,agent,input->>'selected_model',NULL::text,created_at,
          NULL::int,NULL::int,NULL::int,NULL::uuid,'forge'::text
        FROM card_runs WHERE input ? 'execution_decision' AND created_at>=${since}
        UNION ALL
        SELECT ('log:'||l.id)::text,'orchestrator',l.stage,'observed'::text,r.card_id,r.id,r.project_id,r.card_revision,r.agent,r.input->>'selected_model',NULL::text,l.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'forge'::text
        FROM card_run_logs l JOIN card_runs r ON r.id=l.run_id WHERE l.created_at>=${since}
        UNION ALL
        SELECT ('workspace:'||source_run_id)::text,'orchestrator','workspace_'||stage,status,source_card_id,source_run_id,source_project_id,card_revision,
          input->>'agent',input->>'model',NULL::text,COALESCE(finished_at,started_at,created_at),
          CASE WHEN started_at IS NOT NULL AND finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (finished_at-started_at))*1000)::int ELSE NULL END,NULL::int,NULL::int,NULL::uuid,'workspace'::text
        FROM workspace_codex_runs WHERE COALESCE(finished_at,started_at,created_at)>=${since}
        UNION ALL
        SELECT ('workspace_log:'||l.id)::text,'orchestrator','workspace_'||l.stage,'observed'::text,r.source_card_id,r.source_run_id,r.source_project_id,r.card_revision,
          r.input->>'agent',r.input->>'model',NULL::text,l.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
        FROM workspace_codex_run_logs l JOIN workspace_codex_runs r ON r.source_run_id=l.source_run_id WHERE l.created_at>=${since}
        UNION ALL
        SELECT ('workspace_tool:'||l.id)::text,'tools','deterministic_filesystem_read','observed',r.source_card_id,r.source_run_id,r.source_project_id,r.card_revision,
          r.input->>'agent',NULL::text,NULL::text,l.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
        FROM workspace_codex_run_logs l JOIN workspace_codex_runs r ON r.source_run_id=l.source_run_id
        WHERE l.created_at>=${since} AND l.stage='executor' AND r.input->>'executor'='plugin' AND r.input->>'action'='execute'
          AND r.input @> '{"integrations":[{"plugin":"filesystem","action":"read"}]}'::jsonb
        UNION ALL
        ${localToolEventsSql}
        UNION ALL
        ${localValidationEventsSql}
        UNION ALL
        SELECT ('workspace_validation:'||source_run_id)::text,'independent_validation','filesystem_read_verified','success',source_card_id,source_run_id,source_project_id,card_revision,
          input->>'agent',NULL::text,NULL::text,finished_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
        FROM workspace_codex_runs WHERE finished_at>=${since} AND status='success' AND input->>'executor'='plugin'
          AND output @> '{"outputs":[{"type":"verification","value":{"kind":"read_only_filesystem"}}]}'::jsonb
        UNION ALL
        SELECT id::text,'prompt_engine','prompt_'||source,status,card_id,id,project_id,card_revision,NULL::text,model::text,effort::text,COALESCE(finished_at,started_at,created_at),
          CASE WHEN started_at IS NOT NULL AND finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (finished_at-started_at))*1000)::int ELSE NULL END,NULL::int,NULL::int,NULL::uuid,'forge'::text
        FROM card_ai_runs WHERE COALESCE(finished_at,started_at,created_at)>=${since}
        UNION ALL
        SELECT id::text,'delivery','delivery_run',status,card_id,id,project_id,NULL::bigint,NULL::text,NULL::text,NULL::text,COALESCE(finished_at,started_at,created_at),
          CASE WHEN started_at IS NOT NULL AND finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (finished_at-started_at))*1000)::int ELSE NULL END,NULL::int,NULL::int,NULL::uuid,'forge'::text
        FROM delivery_runs WHERE COALESCE(finished_at,started_at,created_at)>=${since}
        UNION ALL
        SELECT ('delivery_step:'||s.id)::text,'delivery','delivery_step',s.status,r.card_id,s.run_id,r.project_id,NULL::bigint,NULL::text,NULL::text,NULL::text,COALESCE(s.finished_at,s.started_at),
          CASE WHEN s.started_at IS NOT NULL AND s.finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (s.finished_at-s.started_at))*1000)::int ELSE NULL END,s.attempt,s.exit_code,s.step_id,'forge'::text
        FROM delivery_step_runs s JOIN delivery_runs r ON r.id=s.run_id WHERE COALESCE(s.finished_at,s.started_at)>=${since}
        UNION ALL
      ${contextTransferEventsSql('forge')}
        UNION ALL
        SELECT ('knowledge_record:'||id::text||':'||(source->>'id'))::text,'knowledge_record_host','record_selected','available',card_id,run_id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'forge'::text
        FROM context_run_manifests CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(manifest->'sources')='array' THEN manifest->'sources' ELSE '[]'::jsonb END) source
        WHERE created_at>=${since} AND source->>'type'='knowledge_record' AND source->>'availability'='available'
        UNION ALL
        SELECT ('forge_dependency_snapshot:'||id)::text,'card_dependencies','execution_snapshot','recorded',card_id,id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'forge'::text
        FROM card_runs WHERE input #>> '{execution_snapshots,card_dependencies,schemaVersion}' IN ('1','2') AND input #>> '{execution_snapshots,card_dependencies,contentHash}' ~ '^[a-f0-9]{64}$' AND created_at>=${since}
        UNION ALL
        SELECT ('dependency:'||card_id::text||':'||revision)::text,'card_dependencies','dependency_revision','recorded',card_id,
          NULL::uuid,NULL::uuid,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'forge'::text
        FROM card_dependency_history WHERE created_at>=${since}
        UNION ALL
        SELECT ('succession:'||s.predecessor_id::text||':'||observed_card.phase)::text,'card_succession',observed_card.phase,'recorded',observed_card.card_id,
          NULL::uuid,NULL::uuid,observed_card.card_revision,NULL::text,NULL::text,NULL::text,s.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'forge'::text
        FROM card_successions s CROSS JOIN LATERAL (VALUES
          (s.predecessor_id,s.predecessor_revision,'predecessor_replaced'::text),
          (s.successor_id,s.successor_revision,'successor_registered'::text)
        ) observed_card(card_id,card_revision,phase) WHERE s.created_at>=${since}
      ) observed WHERE ($1::uuid IS NULL OR card_id=$1::uuid) AND ($2::uuid IS NULL OR run_id=$2::uuid)
        AND ($3::text IS NULL OR component=$3::text) AND ($4::text IS NULL OR agent=$4::text) AND ($5::text IS NULL OR model=$5::text)
        ${observabilityScopeSql('forge',8,9,10,true,true)}
        AND ($7::text IS NULL OR product=$7::text)
    `;
    const rows=await db.query<{events:SourceEvent[];metrics:SourceMetric[];connections:ConnectionWindowMetric[];modelCostReceipts:unknown[];componentEvidence:ComponentEvidencePayload<SourceEvent,SourceMetric>}>(`
      WITH ${localToolReceiptsCte}, filtered AS MATERIALIZED (${observedSql}),
      ${modelCostReceiptsCtes('forge')},
      ${connectionWindowCtes()},
      ${compactionWindowCtes()},
      ${retrievalWindowCtes()},
      ${budgetWindowCtes(true)},
      ${dsrWindowCtes},
      ${operationWindowCtes},
      ${integrationTransportWindowCtes()},
      ${componentEvidenceCtes('forge',observabilityScopeSql('forge',8,9,10,true,true),architectureComponentReceiptsSql())},
      recent AS (SELECT * FROM filtered ORDER BY observed_at DESC,id DESC LIMIT 100),
      bucketed AS (
        SELECT product,component,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,observed_at) AS bucket,
          count(*)::int AS events,
          count(*) FILTER (WHERE lower(status) IN ('failed','error','denied','rejected','blocked'))::int AS failures,
          count(*) FILTER (WHERE duration_ms BETWEEN 0 AND 1000000000)::int AS "knownDurations",
          round(avg(duration_ms) FILTER (WHERE duration_ms BETWEEN 0 AND 1000000000))::int AS "averageDurationMs"
        FROM filtered GROUP BY product,component,bucket
      )
      SELECT (SELECT COALESCE(jsonb_agg(to_jsonb(recent) ORDER BY observed_at DESC,id DESC),'[]'::jsonb) FROM recent) AS events,
        (SELECT COALESCE(jsonb_agg(to_jsonb(bucketed)||CASE WHEN budget_buckets.budget IS NOT NULL THEN jsonb_build_object('budget',budget_buckets.budget) ELSE '{}'::jsonb END||CASE WHEN dsr_buckets.reconciliation IS NOT NULL THEN jsonb_build_object('reconciliation',dsr_buckets.reconciliation) ELSE '{}'::jsonb END||CASE WHEN operation_buckets.counters IS NOT NULL THEN jsonb_build_object('operationCounters',operation_buckets.counters) ELSE '{}'::jsonb END||CASE WHEN compaction_buckets.counters IS NOT NULL THEN jsonb_build_object('operationCounters',compaction_buckets.counters) ELSE '{}'::jsonb END||CASE WHEN retrieval_buckets.counters IS NOT NULL THEN jsonb_build_object('operationCounters',retrieval_buckets.counters) ELSE '{}'::jsonb END||CASE WHEN integration_buckets.counters IS NOT NULL THEN jsonb_build_object('operationCounters',integration_buckets.counters) ELSE '{}'::jsonb END ORDER BY bucketed.bucket,bucketed.product,bucketed.component),'[]'::jsonb) FROM bucketed LEFT JOIN budget_buckets ON bucketed.component='budget' AND budget_buckets.product=bucketed.product AND budget_buckets.bucket=bucketed.bucket LEFT JOIN dsr_buckets ON bucketed.component='dsr' AND bucketed.product='forge' AND dsr_buckets.bucket=bucketed.bucket LEFT JOIN operation_buckets ON operation_buckets.product=bucketed.product AND operation_buckets.component=bucketed.component AND operation_buckets.bucket=bucketed.bucket LEFT JOIN compaction_buckets ON bucketed.component='compactor' AND compaction_buckets.product=bucketed.product AND compaction_buckets.bucket=bucketed.bucket LEFT JOIN retrieval_buckets ON retrieval_buckets.component=bucketed.component AND retrieval_buckets.product=bucketed.product AND retrieval_buckets.bucket=bucketed.bucket LEFT JOIN integration_buckets ON integration_buckets.product=bucketed.product AND integration_buckets.component=bucketed.component AND integration_buckets.bucket=bucketed.bucket) AS metrics,
      ${connectionWindowSelect},
      ${componentEvidenceSelect('forge')},
      (SELECT COALESCE(jsonb_agg(to_jsonb(cost) ORDER BY "observedAt" DESC,"eventId" DESC),'[]'::jsonb) FROM (SELECT * FROM model_cost_receipts ORDER BY "observedAt" DESC,"eventId" DESC LIMIT 100) cost) AS "modelCostReceipts"
    `,[cardId,runId,component,agent,model,hours,product,cardScope,operationMode,subsystem?observabilitySubsystems[subsystem]:null]);
    const {events:legacyEvents,metrics:legacyMetrics,connections=[],modelCostReceipts:rawCosts=[],componentEvidence}=rows[0]??{events:[],metrics:[],connections:[],modelCostReceipts:[],componentEvidence:undefined};
    const events=[...legacyEvents,...(componentEvidence?.events??[])].sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at)||b.id.localeCompare(a.id)).slice(0,100);
    const metrics=[...legacyMetrics,...(componentEvidence?.metrics??[])];
    const modelCostReceipts=rawCosts.map(row=>normalizeModelCostReceipt(row,'forge')).filter((row):row is ModelCostReceipt=>row!==null);
    const counts = events.reduce<Record<string,number>>((result,event)=>{result[event.component]=(result[event.component]||0)+1;return result},{});
    await history;
    return {schema:'orbit-observability/1',status:'available' as const,observedAt,window,sampleLimit:100,cardId,runId,component,agent,model,product,hours,boardId,operationMode,subsystem,events,metrics,connections,modelCostReceipts,counts,source:'forge-db',countsAre:'sample' as const,resourceScope,runtimeResources,runtimeHistory,componentEvidenceAvailable:!!componentEvidence};
  } catch {
    await history;
    return {schema:'orbit-observability/1',status:'unavailable' as const,observedAt,window,sampleLimit:100,cardId,runId,component,agent,model,product,hours,boardId,operationMode,subsystem,events:[],metrics:[] as SourceMetric[],connections:[] as ConnectionWindowMetric[],modelCostReceipts:[] as ModelCostReceipt[],counts:{},source:'forge-db',countsAre:'sample' as const,resourceScope,runtimeResources,runtimeHistory};
  }
}

type SourceEvent={id:string;component:string;phase:string;status:string;card_id:string|null;run_id:string|null;project_id:string|null;card_revision:number|null;agent:string|null;model:string|null;effort:string|null;observed_at:string;duration_ms:number|null;attempt:number|null;exit_code:number|null;step_id:string|null;product:ArchitectureProduct};
type SourceMetric={product:ArchitectureProduct;component:string;bucket:string;events:number;failures:number;knownDurations:number;averageDurationMs:number|null;budget?:BudgetWindowMetric;reconciliation?:ReconciliationWindow;operationCounters?:OperationCounters};
type RemoteProduct=Exclude<ArchitectureProduct,'forge'>;
const sourceKey:Record<RemoteProduct,string>={workspace:'workspaceNative',rumo:'rumoNative','gastro-oceanica':'gastroNative'};

/** Normalize bounded signed sources. Unknown fields and sensitive payloads never reach Workspace. */
function normalizedSource(product:RemoteProduct,remote:unknown,extended=false):{events:SourceEvent[];metrics:SourceMetric[]|null;connections:ConnectionWindowMetric[]|null;modelCostReceipts:ModelCostReceipt[]|null;runtimeResource:RuntimeResourceSample|null;runtimeHistory:RuntimeResourceHistory|null}|null{
  const source=remote&&typeof remote==='object'&&!Array.isArray(remote)?remote as Record<string,unknown>:null;
  if(source?.schema!=='orbit-observability-source/1'||source.product!==product||!Array.isArray(source.events)||source.events.length>100)return null;
  const events:SourceEvent[]=[];
  for(const value of source.events){
    if(!value||typeof value!=='object'||Array.isArray(value))return null;
    const event=value as Record<string,unknown>;
    if(event.product!==product||typeof event.id!=='string'||!event.id.startsWith(product+'_')||event.id.length>110||
      !isObservabilityComponent(event.component)||isComponentEvidenceComponent(event.component)!==extended||isObservedIntegrationComponent(event.component)&&!integrationComponentInProduct(event.component,product)||typeof event.phase!=='string'||event.phase.length>100||typeof event.status!=='string'||event.status.length>100||
      typeof event.observed_at!=='string'||!Number.isFinite(Date.parse(event.observed_at))||
      ['card_id','run_id','project_id','agent','model','effort','step_id'].some(key=>event[key]!==null&&event[key]!==undefined&&(typeof event[key]!=='string'||event[key].length>100))||
      ['card_revision','duration_ms','attempt','exit_code'].some(key=>event[key]!==null&&event[key]!==undefined&&(!Number.isInteger(event[key])||Math.abs(Number(event[key]))>1_000_000_000)))return null;
    events.push({id:event.id,component:String(event.component),phase:event.phase,status:event.status,card_id:typeof event.card_id==='string'?event.card_id:null,run_id:typeof event.run_id==='string'?event.run_id:null,project_id:typeof event.project_id==='string'?event.project_id:null,card_revision:typeof event.card_revision==='number'?event.card_revision:null,agent:typeof event.agent==='string'?event.agent:null,model:typeof event.model==='string'?event.model:null,effort:typeof event.effort==='string'?event.effort:null,observed_at:event.observed_at,duration_ms:typeof event.duration_ms==='number'?event.duration_ms:null,attempt:typeof event.attempt==='number'?event.attempt:null,exit_code:typeof event.exit_code==='number'?event.exit_code:null,step_id:typeof event.step_id==='string'?event.step_id:null,product});
  }
  let connections:ConnectionWindowMetric[]|null=null;
  if(source.connections!==undefined){
    if(!Array.isArray(source.connections)||source.connections.length>1024)return null;
    connections=[];
    const seen=new Set<string>();
    for(const raw of source.connections){
      const row=normalizeConnectionWindow(raw,product);if(!row)return null;
      const key=row.edge+':'+row.bucket;if(seen.has(key))return null;
      seen.add(key);connections.push(row);
    }
  }
  let modelCostReceipts:ModelCostReceipt[]|null=null;
  if(source.modelCostReceipts!==undefined){
    if(!Array.isArray(source.modelCostReceipts)||source.modelCostReceipts.length>100)return null;
    modelCostReceipts=[];
    const seen=new Set<string>();
    for(const raw of source.modelCostReceipts){const receipt=normalizeModelCostReceipt(raw,product);if(!receipt||seen.has(receipt.eventId))return null;seen.add(receipt.eventId);modelCostReceipts.push(receipt)}
  }
  const runtimeResource=normalizeRuntimeResources(source.runtimeResource),runtimeHistory=normalizeRuntimeResourceHistory(source.runtimeHistory);
  if(!Array.isArray(source.metrics))return {events,metrics:null,connections,modelCostReceipts,runtimeResource,runtimeHistory};
  if(source.metrics.length>1024)return null;
  const metrics:SourceMetric[]=[];
  for(const value of source.metrics){
    if(!value||typeof value!=='object'||Array.isArray(value))return null;
    const row=value as Record<string,unknown>;
    if(row.product!==product||!isObservabilityComponent(row.component)||isComponentEvidenceComponent(row.component)!==extended||typeof row.bucket!=='string'||!Number.isFinite(Date.parse(row.bucket))||
      ['events','failures','knownDurations'].some(key=>!Number.isSafeInteger(row[key])||Number(row[key])<0||Number(row[key])>1_000_000_000)||
      Number(row.failures)>Number(row.events)||Number(row.knownDurations)>Number(row.events)||
      row.averageDurationMs!==null&&(!Number.isSafeInteger(row.averageDurationMs)||Number(row.averageDurationMs)<0||Number(row.averageDurationMs)>1_000_000_000))return null;
    const budget=row.budget===undefined?null:normalizeBudgetWindow(row.budget);
    if(row.budget!==undefined&&(row.component!=='budget'||!budget||budget.attempts>Number(row.events)))return null;
    const retrieval=row.component==='lexical'||row.component==='semantic';
    const integration=isObservedIntegrationComponent(row.component);
    if(integration&&!integrationComponentInProduct(String(row.component),product))return null;
    const resourceCounters=mergeRemoteResourceCounters(row.operationCounters,row.resourceCounters,Number(row.events),String(row.component));
    const rawCounters=mergeRemoteBrowserResourceCounters(resourceCounters,row.browserResourceCounters,Number(row.events),String(row.component));
    if((row.resourceCounters!==undefined||row.browserResourceCounters!==undefined)&&!rawCounters)return null;
    const operationCounters=extended?normalizeComponentEvidenceCounters(rawCounters,Number(row.events),String(row.component)):rawCounters===undefined?null:row.component==='compactor'?normalizeCompactionCounters(rawCounters,Number(row.events)):retrieval?normalizeRetrievalCounters(rawCounters,Number(row.events),row.component as 'lexical'|'semantic'):integration?normalizeIntegrationCounters(rawCounters,Number(row.events),String(row.component)):null;
    if(extended&&!operationCounters||(row.component==='compactor'||retrieval||integration)&&row.operationCounters!==undefined&&!operationCounters)return null;
    metrics.push({product,component:String(row.component),bucket:row.bucket,events:Number(row.events),failures:Number(row.failures),knownDurations:Number(row.knownDurations),averageDurationMs:row.averageDurationMs===null?null:Number(row.averageDurationMs),...(budget?{budget}:{}),...(operationCounters?{operationCounters}:{})});
  }
  return {events,metrics,connections,modelCostReceipts,runtimeResource,runtimeHistory};
}

export function mergeProductSnapshots(local:Awaited<ReturnType<typeof architectureSnapshot>>,responses:Partial<Record<RemoteProduct,unknown>>){
  const requestedProducts:RemoteProduct[]=local.product&&local.product!=='forge'?[local.product]:local.product==='forge'?[]:['workspace','rumo','gastro-oceanica'];
  const requested=requestedProducts.filter(product=>!isComponentEvidenceComponent(local.component)||componentEvidenceSupportsProduct(local.component,product));
  const sourceStatus:Record<string,string>={};
  const metricSourceStatus:Record<string,string>={};
  const componentEvidenceSourceStatus:Record<string,string>=Object.fromEntries(requestedProducts.filter(product=>!requested.includes(product)).map(product=>[sourceKey[product],'not-applicable']));
  const connectionSourceStatus:Record<string,string>={};
  const runtimeResources:Partial<Record<ArchitectureProduct,RuntimeResourceSample|null>>=local.resourceScope==='global'?{...local.runtimeResources}:{};
  const runtimeHistory:Partial<Record<ArchitectureProduct,RuntimeResourceHistory|null>>=local.resourceScope==='global'?{...local.runtimeHistory}:{};
  const statuses:string[]=[];
  const collected:SourceEvent[]=[];
  const metrics:SourceMetric[]=[],connections:ConnectionWindowMetric[]=[],modelCostReceipts:ModelCostReceipt[]=[];
  if(local.product!=='rumo'&&local.product!=='gastro-oceanica'){sourceStatus.forge=local.status;metricSourceStatus.forge=local.status;componentEvidenceSourceStatus.forge=('componentEvidenceAvailable' in local&&local.componentEvidenceAvailable)?'available':'unavailable';connectionSourceStatus.forge=local.status;statuses.push(local.status);if(local.status==='available'){collected.push(...local.events);metrics.push(...local.metrics);connections.push(...local.connections);modelCostReceipts.push(...local.modelCostReceipts)}}
  for(const product of requested){
    const source=normalizedSource(product,responses[product]);
    const extension=source?(responses[product] as {componentEvidence?:unknown}).componentEvidence:undefined;
    const payload=extension&&typeof extension==='object'&&!Array.isArray(extension)?extension as Record<string,unknown>:null;
    const expectedComponents=componentEvidenceComponents.filter(component=>componentEvidenceSupportsProduct(component,product));
    const declared=Array.isArray(payload?.components)?payload.components:[];
    // Older version-one extensions remain valid for the components they declared.
    const legacyComponents=expectedComponents.filter(component=>component!=='provider_process');
    const earliestComponents=legacyComponents.filter(component=>component!=='plugin_operations');
    const exactCoverage=(components:string[])=>declared.length===components.length&&components.every(component=>declared.includes(component));
    const validCoverage=exactCoverage(expectedComponents)||exactCoverage(legacyComponents)||exactCoverage(earliestComponents);
    const extended=payload?.schema===componentEvidenceSchema&&Object.keys(payload).length===4&&validCoverage?normalizedSource(product,{schema:'orbit-observability-source/1',product,events:payload.events,metrics:payload.metrics},true):null;
    const additional=extended&&extended.events.every(row=>declared.includes(row.component))&&extended.metrics?.every(row=>declared.includes(row.component))?extended:null;
    const requestedComponentAvailable=!isComponentEvidenceComponent(local.component)||declared.includes(local.component);
    const componentAvailable=additional?.metrics&&requestedComponentAvailable;
    componentEvidenceSourceStatus[sourceKey[product]]=componentAvailable?exactCoverage(expectedComponents)||isComponentEvidenceComponent(local.component)?'available':'partial':'unavailable';
    if(local.resourceScope==='global'){runtimeResources[product]=source?.runtimeResource??null;runtimeHistory[product]=source?.runtimeHistory??null;}
    const status=source&&(!isComponentEvidenceComponent(local.component)||componentAvailable)?'available':'unavailable';sourceStatus[sourceKey[product]]=status;metricSourceStatus[sourceKey[product]]=(isComponentEvidenceComponent(local.component)?componentAvailable:source?.metrics)?'available':'unavailable';connectionSourceStatus[sourceKey[product]]=source?.connections?'available':'unavailable';statuses.push(status);
    if(additional?.metrics){collected.push(...additional.events);metrics.push(...additional.metrics);}
    if(source){collected.push(...source.events);if(source.metrics)metrics.push(...source.metrics);if(source.connections)connections.push(...source.connections);if(source.modelCostReceipts)modelCostReceipts.push(...source.modelCostReceipts)}
  }
  const unique=new Map<string,SourceEvent>();
  for(const event of collected)unique.set(`${event.product}:${event.id}`,event);
  const events=[...unique.values()].sort((a,b)=>Date.parse(String(b.observed_at))-Date.parse(String(a.observed_at))||b.id.localeCompare(a.id)).slice(0,100);
  const counts=events.reduce<Record<string,number>>((result,event)=>{result[event.component]=(result[event.component]||0)+1;return result},{});
  const status=statuses.length&&statuses.every(item=>item==='available')?'available' as const:statuses.some(item=>item==='available')?'partial' as const:'unavailable' as const;
  return {...local,status,events,metrics,connections,modelCostReceipts:modelCostReceipts.sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt)||b.eventId.localeCompare(a.eventId)).slice(0,100),counts,source:'federated-signed-sources',sourceStatus,metricSourceStatus,componentEvidenceSourceStatus,connectionSourceStatus,connectionCoverage:Object.keys(connectionMeasurements),runtimeResources,runtimeHistory};
}

/** Compatibility helper for the existing Workspace-only tests and callers. */
export function mergeWorkspaceNativeSnapshot(local:Awaited<ReturnType<typeof architectureSnapshot>>,remote:unknown){return mergeProductSnapshots(local,{workspace:remote})}
