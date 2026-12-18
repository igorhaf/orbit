import type {Db} from './db';
import {budgetWindowCtes,type ObservabilityOperationMode,type ObservabilitySubsystem,observabilitySubsystems,agentResolutionEventsSql,integrationGateEventsSql,knowledgeGraphEventsSql,operationalMemoryEventsSql,semanticRetrievalEventsSql,modelBudgetEventsSql,operationalAgentEventsSql,discoveryEventsSql,discoveryReviewAvailabilitySql,observabilityScopeSql} from './product-observability-contract';

export type NativeObservabilityFilters={cardId?:string;runId?:string;component?:string;agent?:string;model?:string;hours:number;cardScope?:string[];operationMode?:ObservabilityOperationMode;subsystem?:ObservabilitySubsystem};

/** Read-only Workspace source adapter. Forge owns the merged OAM view. */
export async function workspaceNativeSnapshot(db:Db,filters:NativeObservabilityFilters){
  const {cardId=null,runId=null,component=null,agent=null,model=null,hours,cardScope=null,operationMode=null,subsystem=null}=filters;
  const includeDiscoveryReview=(!component||component==='discovery_review')&&(await db.query<{available:boolean}>(discoveryReviewAvailabilitySql))[0]?.available===true;
  const since="now()-($6::int * interval '1 hour')";
  const observedSql=`
    SELECT id,component,phase,status,card_id::text,run_id::text,project_id::text,card_revision,agent,model,effort,observed_at,duration_ms,attempt,exit_code,step_id::text,product FROM (
      SELECT ('workspace_native:'||id)::text AS id,'orchestrator'::text AS component,stage AS phase,status,card_id,id AS run_id,project_id,card_revision,agent,input->>'selected_model' AS model,NULL::text AS effort,COALESCE(finished_at,started_at,created_at) AS observed_at,
        CASE WHEN started_at IS NOT NULL AND finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (finished_at-started_at))*1000)::int ELSE NULL END AS duration_ms,NULL::int AS attempt,NULL::int AS exit_code,NULL::uuid AS step_id,'workspace'::text AS product
      FROM card_runs WHERE COALESCE(finished_at,started_at,created_at)>=${since} AND (NOT (COALESCE(metadata,'{}'::jsonb) ? 'forge_remote') OR metadata #>> '{forge_remote,state}'='dispatch_failed')
      UNION ALL
      ${integrationGateEventsSql('workspace')}
        UNION ALL
        ${agentResolutionEventsSql('workspace')}
        UNION ALL
        ${modelBudgetEventsSql('workspace')}
        UNION ALL
        ${operationalAgentEventsSql('workspace')}
        UNION ALL
        ${knowledgeGraphEventsSql('workspace')}
        UNION ALL
        ${discoveryEventsSql('workspace',includeDiscoveryReview)}
        UNION ALL
        ${operationalMemoryEventsSql('workspace')}
        UNION ALL
        ${semanticRetrievalEventsSql('workspace')}
      UNION ALL
      SELECT ('workspace_native_log:'||l.id)::text,'orchestrator',l.stage,'observed'::text,r.card_id,r.id,r.project_id,r.card_revision,r.agent,r.input->>'selected_model',NULL::text,l.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM card_run_logs l JOIN card_runs r ON r.id=l.run_id WHERE l.created_at>=${since} AND (NOT (COALESCE(r.metadata,'{}'::jsonb) ? 'forge_remote') OR r.metadata #>> '{forge_remote,state}'='dispatch_failed')
      UNION ALL
      SELECT ('workspace_decision:'||id)::text,'orchestrator','decision_captured','recorded',card_id,id,project_id,card_revision,agent,input->>'selected_model',NULL::text,created_at,
        NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM card_runs WHERE input ? 'execution_decision' AND created_at>=${since}
      UNION ALL
      SELECT ('workspace_compiler:'||id)::text,'context-compiler','compiled_manifest','recorded',card_id,run_id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,
        NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM context_run_manifests WHERE manifest #>> '{configuration,contextCompilation,status}'='ready' AND created_at>=${since}
      UNION ALL
      SELECT ('workspace_delivery:'||v.id)::text,'context-compiler','adapter_delivery',v.status,m.card_id,m.run_id,m.project_id,m.card_revision,NULL::text,NULL::text,NULL::text,v.observed_at,
        NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM context_manifest_verifications v JOIN context_run_manifests m ON m.id=v.manifest_id WHERE v.phase='delivered' AND v.observed_at>=${since}
      UNION ALL
      SELECT ('workspace_bridge:'||id)::text,'context-bridge',phase,COALESCE(status,'observed'),card_id,run_id,project_id,card_revision,NULL::text,NULL::text,NULL::text,observed_at,
        NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM context_bridge_events WHERE observed_at>=${since}
      UNION ALL
      SELECT ('workspace_lexical:'||id)::text,'lexical','retrieval_'||(manifest #>> '{configuration,knowledgeRetrieval,status}'),'recorded',card_id,run_id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,
        NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM context_run_manifests WHERE manifest #>> '{configuration,knowledgeRetrieval,status}' IN ('matched','no_match','insufficient_corpus') AND created_at>=${since}
      UNION ALL
      SELECT ('workspace_knowledge_record:'||id)::text,'knowledge_record_host','record_selected','recorded',card_id,run_id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,
        NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM context_run_manifests WHERE manifest @> '{"sources":[{"type":"knowledge_record","availability":"available"}]}'::jsonb AND created_at>=${since}
      UNION ALL
      SELECT ('workspace_prompt:'||id)::text,'prompt_engine','prompt_'||source,status,card_id,id,project_id,card_revision,NULL::text,model::text,effort::text,COALESCE(finished_at,started_at,created_at),
        CASE WHEN started_at IS NOT NULL AND finished_at IS NOT NULL THEN round(EXTRACT(epoch FROM (finished_at-started_at))*1000)::int ELSE NULL END,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM card_ai_runs WHERE COALESCE(finished_at,started_at,created_at)>=${since}
      UNION ALL
      SELECT ('workspace_dependency_snapshot:'||id)::text,'card_dependencies','execution_snapshot','recorded',card_id,id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM card_runs WHERE input #>> '{execution_snapshots,card_dependencies,schemaVersion}' IN ('1','2') AND input #>> '{execution_snapshots,card_dependencies,contentHash}' ~ '^[a-f0-9]{64}$' AND created_at>=${since}
      UNION ALL
      SELECT ('workspace_dependency:'||card_id::text||':'||revision)::text,'card_dependencies','dependency_revision','recorded',card_id,
        NULL::uuid,NULL::uuid,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM card_dependency_history WHERE created_at>=${since}
      UNION ALL
      SELECT ('workspace_succession:'||s.predecessor_id::text||':'||observed_card.phase)::text,'card_succession',observed_card.phase,'recorded',observed_card.card_id,
        NULL::uuid,NULL::uuid,observed_card.card_revision,NULL::text,NULL::text,NULL::text,s.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,'workspace'::text
      FROM card_successions s CROSS JOIN LATERAL (VALUES
        (s.predecessor_id,s.predecessor_revision,'predecessor_replaced'::text),
        (s.successor_id,s.successor_revision,'successor_registered'::text)
      ) observed_card(card_id,card_revision,phase) WHERE s.created_at>=${since}
    ) observed WHERE ($1::uuid IS NULL OR card_id=$1::uuid) AND ($2::uuid IS NULL OR run_id=$2::uuid)
      AND ($3::text IS NULL OR component=$3::text) AND ($4::text IS NULL OR agent=$4::text) AND ($5::text IS NULL OR model=$5::text)
      ${observabilityScopeSql('workspace',7,8,9)}
  `;
  const rows=await db.query<{events:unknown[];metrics:unknown[]}>(`
    WITH filtered AS MATERIALIZED (${observedSql}),
      ${budgetWindowCtes(true)},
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
      (SELECT COALESCE(jsonb_agg(to_jsonb(bucketed)||CASE WHEN budget_buckets.budget IS NOT NULL THEN jsonb_build_object('budget',budget_buckets.budget) ELSE '{}'::jsonb END ORDER BY bucketed.bucket,bucketed.product,bucketed.component),'[]'::jsonb) FROM bucketed LEFT JOIN budget_buckets ON bucketed.component='budget' AND budget_buckets.product=bucketed.product AND budget_buckets.bucket=bucketed.bucket) AS metrics
  `,[cardId,runId,component,agent,model,hours,cardScope,operationMode,subsystem?observabilitySubsystems[subsystem]:null]);
  return rows[0]??{events:[],metrics:[]};
}
