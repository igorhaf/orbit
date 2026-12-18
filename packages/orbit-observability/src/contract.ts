export const productObservabilityPath='/internal/forge/observability';
export const productObservabilityAudience='orbit-forge-observability';
export const productObservabilitySchema='orbit-observability-source/1';
const observabilityComponents=['orchestrator','arp','router','budget','operational_agents','prompt_engine','marketplace','delivery','gate','context-bridge','context-compiler','card_dependencies','card_succession','tools','independent_validation','lexical','graph','knowledge_record_host','memory','discovery_journal','discovery_review','dsr','semantic','psr','kr','oke','da'];
export function isObservabilityComponent(value:unknown):value is string{return typeof value==='string'&&observabilityComponents.includes(value)}
export const observabilitySubsystems={
  execution:['orchestrator','arp','router','budget','operational_agents','prompt_engine','tools','independent_validation','card_dependencies','card_succession'],
  knowledge:['context-bridge','context-compiler','lexical','semantic','graph','memory','discovery_journal','discovery_review','kr','oke','knowledge_record_host'],
  reconciliation:['delivery','gate','psr','dsr','da'],
  marketplace:['marketplace'],
} as const;
export type ObservabilitySubsystem=keyof typeof observabilitySubsystems;
export function isObservabilitySubsystem(value:unknown):value is ObservabilitySubsystem{
  return typeof value==='string'&&Object.hasOwn(observabilitySubsystems,value);
}
export type ObservabilityOperationMode='deterministic'|'assisted'|'unknown';
export function isObservabilityOperationMode(value:unknown):value is ObservabilityOperationMode{return value==='deterministic'||value==='assisted'||value==='unknown'}
const observabilityUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isObservabilityCardScope(value:unknown):value is string[]{return Array.isArray(value)&&value.every(id=>typeof id==='string'&&observabilityUuid.test(id))}

/** Classify the persisted execution route. Other operations and legacy runs
 * remain unknown; a model name alone does not prove token consumption. */
export function observabilityScopeSql(source:'forge'|'workspace'|'product',cardScopeParameter:number,modeParameter:number,componentScopeParameter?:number){
  const cardScope=`$${cardScopeParameter}::uuid[]`,mode=`$${modeParameter}::text`;
  const reads=(expression:string)=>{
    const values=`CASE WHEN jsonb_typeof(${expression})='array' THEN ${expression} ELSE '[]'::jsonb END`;
    return `jsonb_array_length(${values})>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(${values}) integration WHERE integration->>'plugin' IS DISTINCT FROM 'filesystem' OR integration->>'action' IS DISTINCT FROM 'read')`;
  };
  const remoteAssisted=source==='forge'?" OR EXISTS(SELECT 1 FROM workspace_codex_runs remote WHERE remote.source_run_id=observed.run_id AND remote.input->>'executor'='codex')":'';
  const remoteDeterministic=source==='forge'?` OR EXISTS(SELECT 1 FROM workspace_codex_runs remote WHERE remote.source_run_id=observed.run_id AND remote.input->>'executor'='plugin' AND remote.input->>'action'='execute' AND ${reads("remote.input->'integrations'")})`:'';
  const componentScope=componentScopeParameter===undefined?'':`AND ($${componentScopeParameter}::text[] IS NULL OR observed.component=ANY($${componentScopeParameter}::text[]))`;
  return `${componentScope} AND (${cardScope} IS NULL OR observed.card_id=ANY(${cardScope}))
    AND (${mode} IS NULL OR ${mode}=CASE
      WHEN EXISTS(SELECT 1 FROM card_runs run WHERE run.id=observed.run_id AND run.executor='codex')
        OR EXISTS(SELECT 1 FROM card_ai_runs prompt WHERE prompt.id=observed.run_id AND prompt.model IS NOT NULL)${remoteAssisted} THEN 'assisted'
      WHEN EXISTS(SELECT 1 FROM card_runs run WHERE run.id=observed.run_id AND run.executor='plugin' AND run.input #>> '{config,action}'='execute' AND run.input #>> '{execution_decision,model,status}'='not_applicable' AND ${reads("run.input #> '{config,integrations}'")})${remoteDeterministic} THEN 'deterministic'
      ELSE 'unknown' END)`;
}

/** Journal proposals, review decisions and latest terminal receipts are distinct
 * observations. Only bounded classifications and correlation IDs cross OAM. */
export const discoveryReviewAvailabilitySql="SELECT to_regclass('discovery_review_decisions') IS NOT NULL AS available";
export function discoveryEventsSql(source:'forge'|'workspace'|'product',includeReview=false){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  const cutoff="now()-($6::int * interval '1 hour')";
  const receipts=(table:'card_runs'|'card_ai_runs',path:string)=>`SELECT (${product}||'_discovery_receipt:${table}:'||id)::text,'discovery_journal',
    'latest_capture_receipt',${path},card_id,id,project_id,card_revision,NULL::text,NULL::text,NULL::text,finished_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM ${table} WHERE finished_at>=${cutoff} AND ${path} IN ('disabled','absent','empty','persisted','duplicate','rejected','pending')`;
  return `SELECT (${product}||'_discovery_proposal:'||e.id)::text,'discovery_journal',e.category,e.review_state,
    h.card_id,h.run_id,h.project_id,h.card_revision,NULL::text,NULL::text,NULL::text,e.recorded_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM discovery_journal_entries e JOIN discovery_journal_captures h ON h.id=e.capture_id WHERE e.recorded_at>=${cutoff}
    ${includeReview?`UNION ALL
    SELECT (${product}||'_discovery_review:'||d.discovery_id||':'||d.review_revision)::text,'discovery_review',d.action,d.state,
    h.card_id,h.run_id,h.project_id,h.card_revision,NULL::text,NULL::text,NULL::text,d.persisted_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM discovery_review_decisions d JOIN discovery_journal_entries e ON e.id=d.discovery_id JOIN discovery_journal_captures h ON h.id=e.capture_id WHERE d.persisted_at>=${cutoff}`:''}
    UNION ALL ${receipts('card_runs',"metadata #>> '{discovery_capture,receipts,0,state}'")}
    UNION ALL ${receipts('card_ai_runs',"discovery_capture #>> '{receipts,0,state}'")}`;
}

/** Fixed metadata projection of persisted decisions, shared by all signed telemetry sources. */
export function integrationGateEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `SELECT (${product}||'_integration:'||id)::text,'gate',
    CASE WHEN event='integration.commit' THEN 'commit_recorded' ELSE details->>'operation' END,
    details->>'status',
    CASE WHEN details->>'cardId' ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN (details->>'cardId')::uuid ELSE NULL END,
    run_id,
    CASE WHEN details->>'projectId' ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN (details->>'projectId')::uuid ELSE NULL END,
    NULL::int,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM delivery_audit WHERE event IN ('integration.gate','integration.commit') AND details->>'status' IN ('approved','blocked')
      AND details->>'operation' IN ('commit','push','pull','merge','promotion','deploy','tag')
      AND created_at>=now()-($6::int * interval '1 hour')`;
}

/** Reveals only the recorded strategy and principal identity, never demand or agent instructions. */
export function agentResolutionEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `SELECT (${product}||'_agent_resolution:'||id)::text,'arp',
    input->'execution_decision'->'principalAgent'->>'strategy',
    CASE WHEN agent IS NULL THEN 'unassigned' ELSE 'selected' END,
    card_id,id,project_id,card_revision,agent,input->>'selected_model',NULL::text,created_at,
    NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM card_runs WHERE input->'execution_decision'->'principalAgent'->>'strategy' IN ('manual','deterministic','previous','default','semantic','fallback','pinned','unassigned')
      AND created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_prompt_agent:'||m.id)::text,'arp',m.manifest #>> '{configuration,principalAgent,strategy}',
      CASE WHEN m.manifest #>> '{configuration,principalAgent,agentId}' IS NULL THEN 'unassigned' ELSE 'selected' END,
      m.card_id,m.run_id,m.project_id,m.card_revision,m.manifest #>> '{configuration,principalAgent,agentId}',r.model::text,r.effort::text,m.created_at,
      NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests m JOIN card_ai_runs r ON r.id=m.run_id
    WHERE m.queue='card_ai_runs' AND m.turn=0 AND m.manifest #>> '{configuration,principalAgent,schemaVersion}'='1'
      AND m.manifest #>> '{configuration,principalAgent,strategy}' IN ('manual','deterministic','previous','default','semantic','fallback','pinned','unassigned')
      AND m.created_at>=now()-($6::int * interval '1 hour')`;
}

/** Model selection and budget observations originate in the sealed decision and actual run output. */
export function modelBudgetEventsSql(source:'forge'|'workspace'|'product',includePromptUsage=source!=='product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `SELECT (${product}||'_model_routing:'||id)::text,'router',
    input #>> '{execution_decision,model,receipt,strategy}',CASE WHEN input->>'selected_model' IS NULL THEN 'unverified' ELSE 'selected' END,
    card_id,id,project_id,card_revision,agent,input->>'selected_model',NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM card_runs WHERE input #>> '{execution_decision,model,receipt,strategy}' IN ('manual','lowest_known_cost','capability','provider_default','catalog_unavailable','capacity_escalation')
      AND created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_prompt_model:'||m.id)::text,'router',m.manifest #>> '{configuration,modelRouting,strategy}',
      CASE WHEN m.manifest #>> '{configuration,modelRouting,selected}' IS NULL THEN 'unverified' ELSE 'selected' END,
      m.card_id,m.run_id,m.project_id,m.card_revision,m.manifest #>> '{configuration,principalAgent,agentId}',m.manifest #>> '{configuration,modelRouting,selected}',r.effort::text,m.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests m JOIN card_ai_runs r ON r.id=m.run_id
    WHERE m.queue='card_ai_runs' AND m.manifest #>> '{configuration,modelRouting,schemaVersion}'='1'
      AND m.manifest #>> '{configuration,modelRouting,strategy}' IN ('manual','lowest_known_cost','capability','provider_default','catalog_unavailable','capacity_escalation') AND m.created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_budget_plan:'||run_id)::text,'budget','estimated','recorded',card_id,run_id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests WHERE queue='card_runs' AND manifest #>> '{configuration,tokenBudget,schemaVersion}'='1'
      AND created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_budget_usage:'||id)::text,'budget',output #>> '{aiUsage,status}',
      CASE WHEN output #>> '{aiUsage,budgetStatus}' IN ('exceeded','unverified') THEN 'blocked' ELSE output #>> '{aiUsage,budgetStatus}' END,
      card_id,id,project_id,card_revision,agent,input->>'selected_model',NULL::text,finished_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM card_runs WHERE output #>> '{aiUsage,status}' IN ('observed','partial','unknown')
      AND output #>> '{aiUsage,budgetStatus}' IN ('within_limit','exceeded','unverified','unlimited')
      AND finished_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_revision_budget:'||id)::text,'budget','revision_'||(output #>> '{aiUsage,revisionObserved,status}'),
      CASE WHEN output #>> '{aiUsage,budgetStatus}' IN ('exceeded','unverified') THEN 'blocked' ELSE output #>> '{aiUsage,revisionObserved,status}' END,
      card_id,id,project_id,card_revision,agent,input->>'selected_model',NULL::text,finished_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM card_runs WHERE output #>> '{aiUsage,revisionObserved,status}' IN ('observed','partial','unknown')
      AND finished_at>=now()-($6::int * interval '1 hour')
    ${includePromptUsage?`UNION ALL
    SELECT (${product}||'_prompt_budget_plan:'||m.id)::text,'budget','prompt_estimated','recorded',m.card_id,m.run_id,m.project_id,m.card_revision,
      m.manifest #>> '{configuration,principalAgent,agentId}',r.model::text,r.effort::text,m.created_at,NULL::int,m.turn+1,NULL::int,m.id,${product}
    FROM context_run_manifests m JOIN card_ai_runs r ON r.id=m.run_id WHERE m.queue='card_ai_runs' AND m.manifest #>> '{configuration,tokenBudget,schemaVersion}'='1'
      AND m.created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_prompt_budget_usage:'||m.id)::text,'budget','prompt_'||(u.receipt->>'status'),
      CASE WHEN u.receipt->>'budgetStatus' IN ('exceeded','unverified') THEN 'blocked' ELSE u.receipt->>'budgetStatus' END,
      m.card_id,m.run_id,m.project_id,m.card_revision,m.manifest #>> '{configuration,principalAgent,agentId}',r.model::text,r.effort::text,u.created_at,NULL::int,m.turn+1,NULL::int,m.id,${product}
    FROM prompt_turn_usage u JOIN context_run_manifests m ON m.id=u.manifest_id JOIN card_ai_runs r ON r.id=m.run_id
    WHERE m.queue='card_ai_runs' AND u.receipt->>'status' IN ('observed','partial','unknown') AND u.receipt->>'budgetStatus' IN ('within_limit','exceeded','unverified','unlimited')
      AND u.created_at>=now()-($6::int * interval '1 hour')`:''}`;
}

/** Operational-agent telemetry is limited to trigger, status, model and step
 * metadata. The protected configuration, input, result and account are excluded. */
export function operationalAgentEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `SELECT (${product}||'_operational_agent:'||id)::text,'operational_agents',trigger,status,NULL::uuid,id,NULL::uuid,NULL::int,agent_key,NULL::text,NULL::text,
    COALESCE(finished_at,created_at),CASE WHEN finished_at IS NOT NULL THEN least(2147483647,greatest(0,round(EXTRACT(epoch FROM (finished_at-created_at))*1000)))::int END,NULL::int,NULL::int,NULL::uuid,${product}
    FROM operational_agent_runs WHERE COALESCE(finished_at,created_at)>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_operational_step:'||s.id)::text,'operational_agents','step',s.status,NULL::uuid,s.run_id,NULL::uuid,NULL::int,s.agent_key,s.model,s.effort,
    COALESCE(s.finished_at,s.created_at),CASE WHEN s.finished_at IS NOT NULL THEN least(2147483647,greatest(0,round(EXTRACT(epoch FROM (s.finished_at-s.created_at))*1000)))::int END,s.position,NULL::int,s.id,${product}
    FROM operational_agent_steps s JOIN operational_agent_runs r ON r.id=s.run_id WHERE COALESCE(s.finished_at,s.created_at)>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_operational_budget:'||s.id)::text,'budget','operational_'||(s.usage #>> '{budget,status}'),
    CASE WHEN s.usage #>> '{budget,status}' IN ('blocked','exceeded','unverified') THEN 'blocked' WHEN s.usage #>> '{budget,status}'='estimated' THEN 'recorded' ELSE s.usage #>> '{budget,status}' END,
    NULL::uuid,s.run_id,NULL::uuid,NULL::int,s.agent_key,s.model,s.effort,COALESCE(s.finished_at,s.created_at),NULL::int,s.position,NULL::int,s.id,${product}
    FROM operational_agent_steps s WHERE s.usage #>> '{budget,status}' IN ('estimated','blocked','within_limit','exceeded','unverified','unlimited') AND COALESCE(s.finished_at,s.created_at)>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_operational_domain_event:'||j.id)::text,'operational_agents','domain_event',j.state,
    NULL::uuid,j.run_id,NULL::uuid,NULL::int,j.agent_key,NULL::text,NULL::text,COALESCE(j.finished_at,j.created_at),NULL::int,j.attempts,NULL::int,NULL::uuid,${product}
    FROM operational_agent_event_jobs j WHERE COALESCE(j.finished_at,j.created_at)>=now()-($6::int * interval '1 hour')`;
}

export type BudgetWindowMetric = {
  attempts:number; planned:number; measured:number; partial:number; unknown:number; notUsed:number; blocked:number;
  estimatedInput:number|null; estimatedOutput:number|null; observedInput:number|null; observedOutput:number|null; observedCachedInput:number|null;
};

/** Aggregate each captured attempt/step once. A plan without a final receipt
 * contributes only an estimate; incomplete provider measurements remain distinct. */
export function budgetWindowCtes(includeOperational:boolean){
  const integer=(value:string)=>`CASE WHEN (${value}) ~ '^[0-9]{1,15}$' THEN (${value})::numeric END`;
  return `budget_receipts AS (
    SELECT f.product,f.observed_at,r.output #>> '{aiUsage,status}' AS usage_status,
      r.output #> '{aiUsage,observed}' AS observation,r.output #> '{aiUsage,plan}' AS plan,
      f.status='blocked' AS blocked,NULL::numeric AS attempted_input,NULL::numeric AS attempted_output
    FROM filtered f JOIN card_runs r ON r.id=f.run_id::uuid
    WHERE f.component='budget' AND f.id=f.product||'_budget_usage:'||r.id
    UNION ALL
    SELECT f.product,f.observed_at,'unknown',NULL::jsonb,m.plan,false,NULL::numeric,NULL::numeric
    FROM (SELECT DISTINCT ON(product,run_id) product,run_id,observed_at FROM filtered WHERE component='budget' AND phase='estimated' ORDER BY product,run_id,observed_at DESC) f
    JOIN LATERAL (SELECT manifest #> '{configuration,tokenBudget}' AS plan FROM context_run_manifests WHERE queue='card_runs' AND run_id=f.run_id::uuid AND manifest #>> '{configuration,tokenBudget,schemaVersion}'='1' ORDER BY turn DESC,created_at DESC,id DESC LIMIT 1) m ON true
    WHERE NOT EXISTS(SELECT 1 FROM filtered ended WHERE ended.product=f.product AND ended.run_id=f.run_id AND ended.id=ended.product||'_budget_usage:'||ended.run_id)
    ${includeOperational?`UNION ALL
    SELECT f.product,f.observed_at,s.usage->>'status',s.usage,s.usage #> '{budget,plan}',f.status='blocked',
      ${integer("s.usage #>> '{budget,inputBytes}'")}+${integer("s.usage #>> '{budget,providerReserve}'")},${integer("s.usage #>> '{budget,outputReserve}'")}
    FROM filtered f JOIN operational_agent_steps s ON s.id=f.step_id::uuid
    WHERE f.component='budget' AND f.id=f.product||'_operational_budget:'||s.id
    UNION ALL
    SELECT f.product,f.observed_at,u.receipt->>'status',u.receipt->'observed',u.receipt->'plan',f.status='blocked',NULL::numeric,NULL::numeric
    FROM filtered f JOIN prompt_turn_usage u ON u.manifest_id=f.step_id::uuid
    WHERE f.component='budget' AND f.id=f.product||'_prompt_budget_usage:'||u.manifest_id
    UNION ALL
    SELECT f.product,f.observed_at,'unknown',NULL::jsonb,m.manifest #> '{configuration,tokenBudget}',false,NULL::numeric,NULL::numeric
    FROM filtered f JOIN context_run_manifests m ON m.id=f.step_id::uuid
    WHERE f.component='budget' AND f.phase='prompt_estimated' AND NOT EXISTS(
      SELECT 1 FROM filtered measured WHERE measured.product=f.product AND measured.step_id=f.step_id AND measured.id=measured.product||'_prompt_budget_usage:'||measured.step_id
    )`:''}
  ), budget_values AS (
    SELECT product,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,observed_at) AS bucket,usage_status,blocked,
      COALESCE(${integer("plan->>'inputEstimate'")},attempted_input) AS estimated_input,
      COALESCE(${integer("plan->>'outputReserve'")},attempted_output) AS estimated_output,
      ${integer("observation->>'input'")} AS actual_input,${integer("observation->>'output'")} AS actual_output,${integer("observation->>'cachedInput'")} AS actual_cache
    FROM budget_receipts
  ), budget_classified AS (
    SELECT *,estimated_input IS NOT NULL AND estimated_output IS NOT NULL AS planned,
      CASE WHEN usage_status='not_used' THEN 'not_used'
        WHEN usage_status IN ('observed','partial') AND actual_input IS NOT NULL AND actual_output IS NOT NULL AND actual_cache BETWEEN 0 AND actual_input THEN usage_status
        ELSE 'unknown' END AS measurement
    FROM budget_values
  ), budget_buckets AS (
    SELECT product,bucket,jsonb_build_object(
      'attempts',count(*)::int,'planned',count(*) FILTER(WHERE planned)::int,
      'measured',count(*) FILTER(WHERE measurement='observed')::int,'partial',count(*) FILTER(WHERE measurement='partial')::int,
      'unknown',count(*) FILTER(WHERE measurement='unknown')::int,'notUsed',count(*) FILTER(WHERE measurement='not_used')::int,
      'blocked',count(*) FILTER(WHERE blocked)::int,
      'estimatedInput',sum(estimated_input) FILTER(WHERE planned),'estimatedOutput',sum(estimated_output) FILTER(WHERE planned),
      'observedInput',sum(actual_input) FILTER(WHERE measurement IN ('observed','partial')),
      'observedOutput',sum(actual_output) FILTER(WHERE measurement IN ('observed','partial')),
      'observedCachedInput',sum(actual_cache) FILTER(WHERE measurement IN ('observed','partial'))
    ) AS budget FROM budget_classified GROUP BY product,bucket
  )`;
}

/** Accept numeric aggregates only. Additional payload fields never cross hosts. */
export function normalizeBudgetWindow(value:unknown):BudgetWindowMetric|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>,counts=['attempts','planned','measured','partial','unknown','notUsed','blocked'] as const;
  const amounts=['estimatedInput','estimatedOutput','observedInput','observedOutput','observedCachedInput'] as const;
  const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
  if(counts.some(key=>!valid(row[key]))||amounts.some(key=>row[key]!==null&&!valid(row[key])))return null;
  const result=Object.fromEntries([...counts,...amounts].map(key=>[key,row[key]])) as BudgetWindowMetric;
  if(result.planned>result.attempts||result.blocked>result.attempts||result.measured+result.partial+result.unknown+result.notUsed!==result.attempts)return null;
  if((result.planned===0)!==(result.estimatedInput===null)||(result.planned===0)!==(result.estimatedOutput===null))return null;
  const measured=result.measured+result.partial;
  if((measured===0)!==(result.observedInput===null)||(measured===0)!==(result.observedOutput===null)||(measured===0)!==(result.observedCachedInput===null)||(result.observedCachedInput??0)>(result.observedInput??0))return null;
  return result;
}

/** Graph evidence comes from the manifest; status and phase contain only fixed metadata. */
export function knowledgeGraphEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `SELECT (${product}||'_knowledge_graph:'||id)::text,'graph',
    CASE WHEN EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(manifest #> '{configuration,knowledgeRetrieval,selected}')='array' THEN manifest #> '{configuration,knowledgeRetrieval,selected}' ELSE '[]'::jsonb END) item WHERE item ? 'graphPath') THEN 'related_recovered' ELSE 'graph_considered' END,
    manifest #>> '{configuration,knowledgeRetrieval,status}',card_id,run_id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests WHERE manifest #>> '{configuration,knowledgeRetrieval,graph,algorithm}'='orbit-context-graph/1'
      AND manifest #>> '{configuration,knowledgeRetrieval,graph,hash}' ~ '^[0-9a-f]{64}$'
      AND manifest #>> '{configuration,knowledgeRetrieval,status}' IN ('matched','no_match','insufficient_corpus')
      AND created_at>=now()-($6::int * interval '1 hour')`;
}

export function parseProductObservabilityRequest(payload:Record<string,unknown>){
  if(Object.keys(payload).some(key=>!['operation','actorEmail','cardId','runId','component','agent','model','hours','cardScope','operationMode','subsystem'].includes(key))||
    payload.operation!=='observability_read'||typeof payload.actorEmail!=='string'||payload.actorEmail.length>254||
    ['cardId','runId'].some(key=>payload[key]!==undefined&&(typeof payload[key]!=='string'||!observabilityUuid.test(payload[key])))||
    payload.cardScope!==undefined&&!isObservabilityCardScope(payload.cardScope)||payload.operationMode!==undefined&&!isObservabilityOperationMode(payload.operationMode)||
    payload.component!==undefined&&!isObservabilityComponent(payload.component)||payload.subsystem!==undefined&&!isObservabilitySubsystem(payload.subsystem)||
    ['agent','model'].some(key=>payload[key]!==undefined&&(typeof payload[key]!=='string'||payload[key].length>100||!(/^[\w.:/+-]+$/).test(payload[key])))||
    typeof payload.hours!=='number'||![1,24,168,720].includes(payload.hours))return null;
  return {actorEmail:payload.actorEmail,filters:{cardId:typeof payload.cardId==='string'?payload.cardId:undefined,runId:typeof payload.runId==='string'?payload.runId:undefined,component:typeof payload.component==='string'?payload.component:undefined,agent:typeof payload.agent==='string'?payload.agent:undefined,model:typeof payload.model==='string'?payload.model:undefined,hours:payload.hours,subsystem:isObservabilitySubsystem(payload.subsystem)?payload.subsystem:undefined,cardScope:isObservabilityCardScope(payload.cardScope)?[...new Set(payload.cardScope.map(id=>id.toLowerCase()))]:undefined,operationMode:isObservabilityOperationMode(payload.operationMode)?payload.operationMode:undefined}};
}

/** A persisted compilation records consideration and actual inclusion of prior revision memory. */
export function operationalMemoryEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `SELECT (${product}||'_memory:'||id)::text,'memory',
    CASE WHEN EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(manifest #> '{configuration,contextCompilation,sourceUsage}')='array' THEN manifest #> '{configuration,contextCompilation,sourceUsage}' ELSE '[]'::jsonb END) usage WHERE usage->>'sourceId' LIKE 'memory:%' AND usage->>'state' IN ('included','partial','deduplicated')) THEN 'history_included'
      WHEN manifest #>> '{configuration,operationalMemory,selectedCount}'='0' THEN 'history_empty' ELSE 'history_omitted' END,
    'recorded',card_id,run_id,project_id,card_revision,NULL::text,NULL::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests WHERE manifest #>> '{configuration,operationalMemory,schemaVersion}'='1'
      AND manifest #>> '{configuration,contextCompilation,status}'='ready' AND created_at>=now()-($6::int * interval '1 hour')`;
}

/** Semantic fallback observations are derived only from persisted, scoped manifests. */
export function semanticRetrievalEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `SELECT (${product}||'_semantic:'||id)::text,'semantic',
    'retrieval_'||(manifest #>> '{configuration,knowledgeRetrieval,semantic,status}'),
    CASE manifest #>> '{configuration,knowledgeRetrieval,semantic,status}' WHEN 'provider_error' THEN 'error' WHEN 'unavailable' THEN 'unavailable' ELSE 'recorded' END,
    card_id,run_id,project_id,card_revision,NULL::text,'text-embedding-3-small'::text,NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests WHERE manifest #>> '{configuration,knowledgeRetrieval,semantic,schemaVersion}'='1'
      AND manifest #>> '{configuration,knowledgeRetrieval,semantic,model}'='text-embedding-3-small'
      AND manifest #>> '{configuration,knowledgeRetrieval,semantic,status}' IN ('matched','no_match','unavailable','provider_error')
      AND created_at>=now()-($6::int * interval '1 hour')`;
}
