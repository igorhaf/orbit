import {componentEvidenceCtes,componentEvidenceSelect,type ComponentEvidencePayload} from './component-evidence';
import {runtimeResourceHistory,type RuntimeResourceHistory} from './runtime-resource-history';
import type {QueryResultRow} from 'pg';
import {captureRuntimeResources,type RuntimeResourceSample,contextTransferEventsSql,compactionWindowCtes,type CompactionCounters,connectionWindowCtes,connectionWindowSelect,type ConnectionWindowMetric,budgetWindowCtes,type BudgetWindowMetric,type ObservabilityOperationMode,type ObservabilitySubsystem,observabilitySubsystems,agentResolutionEventsSql,integrationGateEventsSql,knowledgeGraphEventsSql,operationalMemoryEventsSql,semanticRetrievalEventsSql,retrievalObservationEventsSql,retrievalWindowCtes,modelBudgetEventsSql,recoveryEventsSql,modelCostReceiptsCtes,operationalAgentEventsSql,discoveryEventsSql,discoveryReviewAvailabilitySql,observabilityScopeSql,integrationTransportEventsSql,integrationTransportWindowCtes,remoteOperationCounterProjection} from './product-observability-contract';

export type SourceProduct='rumo'|'gastro-oceanica';
export type SourceFilters={cardId?:string;runId?:string;component?:string;agent?:string;model?:string;hours:number;cardScope?:string[];operationMode?:ObservabilityOperationMode;subsystem?:ObservabilitySubsystem};
type ReadDb={query<T extends QueryResultRow=QueryResultRow>(sql:string,params?:unknown[]):Promise<T[]>};
export type SourceEvent={id:string;component:string;phase:string;status:string;card_id:string|null;run_id:string|null;project_id:string|null;card_revision:number|null;agent:string|null;model:string|null;effort:string|null;observed_at:string;duration_ms:number|null;attempt:number|null;exit_code:number|null;step_id:string|null;product:SourceProduct};
export type SourceMetric={product:SourceProduct;component:string;bucket:string;events:number;failures:number;knownDurations:number;averageDurationMs:number|null;budget?:BudgetWindowMetric;operationCounters?:CompactionCounters;resourceCounters?:CompactionCounters};

/** Optional product adapter. Only fixed metadata columns cross the signed service boundary. */
export async function productNativeSnapshot(db:ReadDb,product:SourceProduct,filters:SourceFilters):Promise<{events:SourceEvent[];metrics:SourceMetric[];connections:ConnectionWindowMetric[];modelCostReceipts:unknown[];componentEvidence?:ComponentEvidencePayload<SourceEvent,SourceMetric>;runtimeResource?:RuntimeResourceSample;runtimeHistory?:RuntimeResourceHistory}>{
  const {cardId=null,runId=null,component=null,agent=null,model=null,hours,cardScope=null,operationMode=null,subsystem=null}=filters;
  const discoveryAvailability=product==='rumo'&&(!component||component==='discovery_review')?(await db.query<{available:boolean;publication_available:boolean}>(discoveryReviewAvailabilitySql))[0]:undefined;
  const includeDiscoveryReview=discoveryAvailability?.available===true;
  const since="now()-($6::int * interval '1 hour')";
  const observedSql=`
    SELECT id,component,phase,status,card_id::text,run_id::text,project_id::text,card_revision,agent,model,effort,observed_at,duration_ms,attempt,exit_code,step_id::text,product FROM (
      SELECT ($7::text||'_native:'||id)::text AS id,'orchestrator'::text AS component,stage AS phase,status,card_id,id AS run_id,project_id,card_revision,agent,input->>'selected_model' AS model,NULL::text AS effort,COALESCE(finished_at,started_at,created_at) AS observed_at,
        CASE WHEN started_at IS NOT NULL AND finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (finished_at-started_at))*1000)::int ELSE NULL END AS duration_ms,NULL::int AS attempt,NULL::int AS exit_code,NULL::uuid AS step_id,$7::text AS product
      FROM card_runs WHERE COALESCE(finished_at,started_at,created_at)>=${since}
      UNION ALL
      ${integrationGateEventsSql('product')}
        UNION ALL
        ${integrationTransportEventsSql('product')}
        UNION ALL
        ${agentResolutionEventsSql('product')}
        UNION ALL
        ${modelBudgetEventsSql('product',product==='rumo')}
        UNION ALL
        ${recoveryEventsSql('product')}
        ${product==='rumo'?`UNION ALL ${operationalAgentEventsSql('product')}`:''}
        ${product==='rumo'?`UNION ALL ${discoveryEventsSql('product',includeDiscoveryReview,discoveryAvailability?.publication_available===true)}`:''}
        UNION ALL
        ${knowledgeGraphEventsSql('product')}
        UNION ALL
        ${operationalMemoryEventsSql('product')}
        UNION ALL
        ${semanticRetrievalEventsSql('product')}
        UNION ALL
        ${retrievalObservationEventsSql('product')}
      UNION ALL
      ${contextTransferEventsSql('product')}
      UNION ALL
      SELECT ($7::text||'_native_log:'||l.id)::text,'orchestrator',l.stage,'observed'::text,r.card_id,r.id,r.project_id,r.card_revision,r.agent,r.input->>'selected_model',NULL::text,l.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,$7::text
      FROM card_run_logs l JOIN card_runs r ON r.id=l.run_id WHERE l.created_at>=${since}
      UNION ALL
      SELECT ($7::text||'_prompt:'||id)::text,'prompt_engine','prompt_'||source,status,card_id,id,project_id,card_revision,NULL::text,model::text,effort::text,COALESCE(finished_at,started_at,created_at),
        CASE WHEN started_at IS NOT NULL AND finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (finished_at-started_at))*1000)::int ELSE NULL END,NULL::int,NULL::int,NULL::uuid,$7::text
      FROM card_ai_runs WHERE COALESCE(finished_at,started_at,created_at)>=${since}
      UNION ALL
      SELECT ($7::text||'_dependency:'||card_id::text||':'||revision)::text,'card_dependencies','dependency_revision','recorded',card_id,
        NULL::uuid,NULL::uuid,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,$7::text
      FROM card_dependency_history WHERE created_at>=${since}
      UNION ALL
      SELECT ($7::text||'_succession:'||s.predecessor_id::text||':'||observed_card.phase)::text,'card_succession',observed_card.phase,'recorded',observed_card.card_id,
        NULL::uuid,NULL::uuid,observed_card.card_revision,NULL::text,NULL::text,NULL::text,s.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,$7::text
      FROM card_successions s CROSS JOIN LATERAL (VALUES
        (s.predecessor_id,s.predecessor_revision,'predecessor_replaced'::text),
        (s.successor_id,s.successor_revision,'successor_registered'::text)
      ) observed_card(card_id,card_revision,phase) WHERE s.created_at>=${since}
    ) observed WHERE ($1::uuid IS NULL OR card_id=$1::uuid) AND ($2::uuid IS NULL OR run_id=$2::uuid)
      AND ($3::text IS NULL OR component=$3::text) AND ($4::text IS NULL OR agent=$4::text) AND ($5::text IS NULL OR model=$5::text)
      ${observabilityScopeSql('product',8,9,10,product==='rumo',true)}
  `;
  const rows=await db.query<{events:SourceEvent[];metrics:SourceMetric[];connections:ConnectionWindowMetric[];modelCostReceipts:unknown[];componentEvidence:ComponentEvidencePayload<SourceEvent,SourceMetric>}>(`
    WITH filtered AS MATERIALIZED (${observedSql}),
      ${modelCostReceiptsCtes('product')},
      ${connectionWindowCtes()},
      ${compactionWindowCtes()},
      ${retrievalWindowCtes()},
      ${budgetWindowCtes(product==='rumo')},
      ${integrationTransportWindowCtes()},
      ${componentEvidenceCtes('product',observabilityScopeSql('product',8,9,10,product==='rumo',true))},
    recent AS (SELECT * FROM filtered ORDER BY observed_at DESC,id DESC LIMIT 100),
    bucketed AS (
      SELECT product,component,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,observed_at) AS bucket,
        count(*)::int AS events,
        count(*) FILTER (WHERE lower(status) IN ('failed','error','denied','rejected','blocked','intervention','inconclusive'))::int AS failures,
        count(*) FILTER (WHERE duration_ms BETWEEN 0 AND 1000000000)::int AS "knownDurations",
        round(avg(duration_ms) FILTER (WHERE duration_ms BETWEEN 0 AND 1000000000))::int AS "averageDurationMs"
      FROM filtered GROUP BY product,component,bucket
    )
    SELECT (SELECT COALESCE(jsonb_agg(to_jsonb(recent) ORDER BY observed_at DESC,id DESC),'[]'::jsonb) FROM recent) AS events,
      (SELECT COALESCE(jsonb_agg(to_jsonb(bucketed)||CASE WHEN budget_buckets.budget IS NOT NULL THEN jsonb_build_object('budget',budget_buckets.budget) ELSE '{}'::jsonb END||CASE WHEN compaction_buckets.counters IS NOT NULL THEN jsonb_build_object('operationCounters',compaction_buckets.counters) ELSE '{}'::jsonb END||${remoteOperationCounterProjection('retrieval')}||${remoteOperationCounterProjection('integration')} ORDER BY bucketed.bucket,bucketed.product,bucketed.component),'[]'::jsonb) FROM bucketed LEFT JOIN budget_buckets ON bucketed.component='budget' AND budget_buckets.product=bucketed.product AND budget_buckets.bucket=bucketed.bucket LEFT JOIN compaction_buckets ON bucketed.component='compactor' AND compaction_buckets.product=bucketed.product AND compaction_buckets.bucket=bucketed.bucket LEFT JOIN retrieval_buckets ON retrieval_buckets.component=bucketed.component AND retrieval_buckets.product=bucketed.product AND retrieval_buckets.bucket=bucketed.bucket LEFT JOIN integration_buckets ON integration_buckets.product=bucketed.product AND integration_buckets.component=bucketed.component AND integration_buckets.bucket=bucketed.bucket) AS metrics,
      ${connectionWindowSelect},
      ${componentEvidenceSelect('product')},
      (SELECT COALESCE(jsonb_agg(to_jsonb(cost) ORDER BY "observedAt" DESC,"eventId" DESC),'[]'::jsonb) FROM (SELECT * FROM model_cost_receipts ORDER BY "observedAt" DESC,"eventId" DESC LIMIT 100) cost) AS "modelCostReceipts"
  `,[cardId,runId,component,agent,model,hours,product,cardScope,operationMode,subsystem?observabilitySubsystems[subsystem]:null]);
  const snapshot=rows[0],runtimeResource=captureRuntimeResources(filters),runtimeHistory=await runtimeResourceHistory(db,filters,hours);return {...(snapshot?{...snapshot,connections:snapshot.connections??[],modelCostReceipts:snapshot.modelCostReceipts??[]}:{events:[],metrics:[],connections:[],modelCostReceipts:[]}),...(runtimeResource?{runtimeResource}:{}),...(runtimeHistory?{runtimeHistory}:{})};
}
