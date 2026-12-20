import {componentEvidenceComponents,componentEvidenceCounters,isComponentEvidenceComponent} from './component-evidence';
import {readFileSync} from 'node:fs';
export const productObservabilityPath='/internal/forge/observability';
export const productObservabilityAudience='orbit-forge-observability';
export const productObservabilitySchema='orbit-observability-source/1';
export type RuntimeIoSample={source:'linux-proc-self-io';readBytes:number;writeBytes:number;logicalReadBytes:number;logicalWriteBytes:number};
export type RuntimeResourceSample={source:'node-api-process';observedAt:string;rssBytes:number;heapUsedBytes:number;heapTotalBytes:number;externalBytes:number;cpuUserMicros:number;cpuSystemMicros:number;uptimeSeconds:number;io?:RuntimeIoSample};
export type ResourceScope={cardId?:unknown;runId?:unknown;boardId?:unknown;cardScope?:unknown;component?:unknown;agent?:unknown;model?:unknown;operationMode?:unknown;subsystem?:unknown};

const ioFields={read_bytes:'readBytes',write_bytes:'writeBytes',rchar:'logicalReadBytes',wchar:'logicalWriteBytes'} as const;
export function parseProcIo(text:string):RuntimeIoSample|null{
  const values:Record<string,number>={};
  for(const line of text.split('\n')){
    const match=/^([a-z_]+):\s*(\d+)$/.exec(line);
    if(!match||!Object.hasOwn(ioFields,match[1]))continue;
    const key=ioFields[match[1] as keyof typeof ioFields],value=Number(match[2]);
    if(Object.hasOwn(values,key)||!Number.isSafeInteger(value)||value<0)return null;
    values[key]=value;
  }
  return normalizeRuntimeIo({source:'linux-proc-self-io',...values});
}
function normalizeRuntimeIo(value:unknown):RuntimeIoSample|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>,keys=Object.values(ioFields);
  if(row.source!=='linux-proc-self-io'||Object.keys(row).length!==keys.length+1||keys.some(key=>typeof row[key]!=='number'||!Number.isSafeInteger(row[key])||Number(row[key])<0))return null;
  return {source:'linux-proc-self-io',readBytes:Number(row.readBytes),writeBytes:Number(row.writeBytes),logicalReadBytes:Number(row.logicalReadBytes),logicalWriteBytes:Number(row.logicalWriteBytes)};
}
function captureRuntimeIo():RuntimeIoSample|null{
  if(process.platform!=='linux')return null;
  try{return parseProcIo(readFileSync('/proc/self/io','utf8'));}catch{return null;}
}

/** A process-wide gauge cannot be attributed to a selected Card or component. */
export function globalRuntimeResourceScope(scope:ResourceScope):boolean{
  return [scope.cardId,scope.runId,scope.boardId,scope.cardScope,scope.component,scope.agent,scope.model,scope.operationMode,scope.subsystem].every(value=>value===undefined||value===null);
}

export function captureRuntimeResources(scope:ResourceScope):RuntimeResourceSample|null{
  if(!globalRuntimeResourceScope(scope))return null;
  const memory=process.memoryUsage(),cpu=process.cpuUsage(),io=captureRuntimeIo();
  return {source:'node-api-process',observedAt:new Date().toISOString(),rssBytes:memory.rss,heapUsedBytes:memory.heapUsed,heapTotalBytes:memory.heapTotal,externalBytes:memory.external,cpuUserMicros:cpu.user,cpuSystemMicros:cpu.system,uptimeSeconds:Math.floor(process.uptime()),...(io?{io}:{})};
}

export function normalizeRuntimeResources(value:unknown):RuntimeResourceSample|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>,measurements=['rssBytes','heapUsedBytes','heapTotalBytes','externalBytes','cpuUserMicros','cpuSystemMicros','uptimeSeconds'] as const;
  if(row.source!=='node-api-process'||typeof row.observedAt!=='string'||row.observedAt.length>40||!Number.isFinite(Date.parse(row.observedAt))||Object.keys(row).length!==measurements.length+2+(row.io!==undefined?1:0)||measurements.some(key=>typeof row[key]!=='number'||!Number.isSafeInteger(row[key])||Number(row[key])<0)||Number(row.heapUsedBytes)>Number(row.heapTotalBytes))return null;
  const io=row.io!==undefined?normalizeRuntimeIo(row.io):null;if(row.io!==undefined&&!io)return null;
  return {source:'node-api-process',observedAt:row.observedAt,rssBytes:Number(row.rssBytes),heapUsedBytes:Number(row.heapUsedBytes),heapTotalBytes:Number(row.heapTotalBytes),externalBytes:Number(row.externalBytes),cpuUserMicros:Number(row.cpuUserMicros),cpuSystemMicros:Number(row.cpuSystemMicros),uptimeSeconds:Number(row.uptimeSeconds),...(io?{io}:{})};
}
const observedIntegrationComponents=['trello','olx_official','rumo_finance','google_calendar','google_authorization','microsoft_graph','spider','olx_https','olx_browser','integration_collector'] as const;
export function integrationComponentInProduct(component:string,product:string):boolean{
  if(['google_calendar','google_authorization','microsoft_graph','integration_collector'].includes(component))return ['forge','workspace','rumo','gastro-oceanica'].includes(product);
  if(component==='trello')return product==='forge'||product==='rumo';
  if(component==='spider')return product==='forge';
  return product==='rumo'&&['olx_official','rumo_finance','olx_https','olx_browser'].includes(component);
}
export function isObservedIntegrationComponent(value:unknown):value is typeof observedIntegrationComponents[number]{return typeof value==='string'&&observedIntegrationComponents.some(component=>component===value);}
const observabilityComponents=['orchestrator','recovery','arp','router','budget','operational_agents','prompt_engine','marketplace','delivery','gate','context-bridge','context-compiler','compactor','card_dependencies','card_succession','tools','independent_validation','validation','lexical','graph','knowledge_record_host','memory','discovery_journal','discovery_review','dsr','semantic','psr','kr','oke','da',...componentEvidenceComponents,...observedIntegrationComponents];
export function isObservabilityComponent(value:unknown):value is string{return typeof value==='string'&&observabilityComponents.includes(value)}
export const observabilitySubsystems={
  execution:['orchestrator','recovery','arp','router','budget','operational_agents','prompt_engine','tools','independent_validation','card_dependencies','card_succession','cvm'],
  knowledge:['context-bridge','context-compiler','compactor','lexical','semantic','graph','memory','discovery_journal','discovery_review','kr','oke','knowledge_record_host','pcr','ce'],
  reconciliation:['delivery','gate','validation','psr','dsr','da','pce','plugin_architecture','plugin_operations'],
  marketplace:['marketplace'],
  integrations:observedIntegrationComponents,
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
export function observabilityScopeSql(source:'forge'|'workspace'|'product',cardScopeParameter:number,modeParameter:number,componentScopeParameter?:number,includeAssistance=false,includeIntegration=false){
  const cardScope=`$${cardScopeParameter}::uuid[]`,mode=`$${modeParameter}::text`;
  const reads=(expression:string)=>{
    const values=`CASE WHEN jsonb_typeof(${expression})='array' THEN ${expression} ELSE '[]'::jsonb END`;
    return `jsonb_array_length(${values})>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(${values}) integration WHERE integration->>'plugin' IS DISTINCT FROM 'filesystem' OR integration->>'action' IS DISTINCT FROM 'read')`;
  };
  const remoteAssisted=source==='forge'?" OR EXISTS(SELECT 1 FROM workspace_codex_runs remote WHERE remote.source_run_id=observed.run_id AND remote.input->>'executor'='codex')":'';
  const remoteDeterministic=source==='forge'?` OR EXISTS(SELECT 1 FROM workspace_codex_runs remote WHERE remote.source_run_id=observed.run_id AND remote.input->>'executor'='plugin' AND remote.input->>'action'='execute' AND ${reads("remote.input->'integrations'")})`:'';
  const componentScope=componentScopeParameter===undefined?'':`AND ($${componentScopeParameter}::text[] IS NULL OR observed.component=ANY($${componentScopeParameter}::text[]))`;
  const assistance=includeAssistance?"(observed.component='budget' AND starts_with(observed.id,observed.product||'_assistance_budget:')) OR ":'';
  return `${componentScope} AND (${cardScope} IS NULL OR observed.card_id=ANY(${cardScope}))
    AND (${mode} IS NULL OR ${mode}=CASE
      ${source==='forge'&&includeAssistance?"WHEN observed.component='validation' AND (starts_with(observed.id,'forge_architecture:') OR right(observed.id,11)=':validation') THEN 'deterministic'":''}
      ${includeIntegration?"WHEN starts_with(observed.id,observed.product||'_integration_transport:') OR starts_with(observed.id,observed.product||'_integration_loss:') THEN 'deterministic'":''}
      WHEN ${assistance}EXISTS(SELECT 1 FROM card_runs run WHERE run.id=observed.run_id AND run.executor='codex')
        OR EXISTS(SELECT 1 FROM card_ai_runs prompt WHERE prompt.id=observed.run_id AND prompt.model IS NOT NULL)${remoteAssisted} THEN 'assisted'
      WHEN EXISTS(SELECT 1 FROM card_runs run WHERE run.id=observed.run_id AND run.executor='plugin' AND run.input #>> '{config,action}'='execute' AND run.input #>> '{execution_decision,model,status}'='not_applicable' AND ${reads("run.input #> '{config,integrations}'")})${remoteDeterministic} THEN 'deterministic'
      ELSE 'unknown' END)`;
}

/** Journal proposals, review decisions and latest terminal receipts are distinct
 * observations. Only bounded classifications and correlation IDs cross OAM. */
export const discoveryReviewAvailabilitySql="SELECT to_regclass('discovery_review_decisions') IS NOT NULL AS available,to_regclass('discovery_review_publications') IS NOT NULL AS publication_available";
export function discoveryEventsSql(source:'forge'|'workspace'|'product',includeReview=false,includePublication=false){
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
    ${includePublication?`UNION ALL
    SELECT (${product}||'_discovery_publication:'||p.discovery_id||':'||p.review_revision)::text,'discovery_review','publication_recorded','recorded',
    h.card_id,h.run_id,h.project_id,h.card_revision,NULL::text,NULL::text,NULL::text,p.recorded_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM discovery_review_publications p JOIN discovery_journal_entries e ON e.id=p.discovery_id
    JOIN discovery_journal_captures h ON h.id=e.capture_id WHERE p.recorded_at>=${cutoff}`:''}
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
      AND m.created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_prompt_collaboration:'||m.id)::text,'orchestrator','collaborator_admitted','recorded',
      m.card_id,m.run_id,m.project_id,m.card_revision,m.manifest #>> '{configuration,collaborationAgent,agentId}',m.manifest #>> '{configuration,model}',m.manifest #>> '{configuration,effort}',m.created_at,
      NULL::int,m.turn+1,NULL::int,m.id,${product}
    FROM context_run_manifests m WHERE m.queue='card_ai_runs' AND m.manifest #>> '{configuration,collaborationAgent,strategy}'='registered_review'
      AND m.created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_prompt_collaboration_observation:'||v.id)::text,'orchestrator',
      CASE WHEN v.phase='collaboration_skipped' THEN 'collaborator_skipped' ELSE 'collaborator_finished' END,
      CASE WHEN v.observation #>> '{delivery,collaborationOutcome}'='completed' THEN 'success' ELSE 'unavailable' END,
      m.card_id,m.run_id,m.project_id,m.card_revision,COALESCE(m.manifest #>> '{configuration,collaborationAgent,agentId}',m.manifest #>> '{configuration,promptCollaboration,agentId}'),
      CASE WHEN v.phase='finished' THEN m.manifest #>> '{configuration,model}' END,CASE WHEN v.phase='finished' THEN m.manifest #>> '{configuration,effort}' END,v.observed_at,
      NULL::int,m.turn+1,NULL::int,m.id,${product}
    FROM context_manifest_verifications v JOIN context_run_manifests m ON m.id=v.manifest_id
    WHERE m.queue='card_ai_runs' AND v.phase IN ('finished','collaboration_skipped')
      AND v.observation #>> '{delivery,collaborationOutcome}' IN ('completed','unavailable')
      AND v.observed_at>=now()-($6::int * interval '1 hour')`;
}

/** A terminal parent decision and the corresponding captured child are separate
 * observations. No diagnostic text, instructions or file content is exported. */
export function recoveryEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  const cutoff="now()-($6::int * interval '1 hour')";
  return `SELECT (${product}||'_recovery:'||r.id)::text,'recovery',
    CASE WHEN r.metadata #>> '{recovery,status}'='intervention' THEN 'intervention' ELSE r.metadata #>> '{recovery,strategy}' END,
    CASE WHEN r.metadata #>> '{recovery,status}'='intervention' THEN 'blocked' ELSE 'recorded' END,
    r.card_id,r.id,r.project_id,r.card_revision,r.agent,r.input->>'selected_model',NULL::text,r.finished_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM card_runs r WHERE r.status='failed' AND r.finished_at>=${cutoff} AND (r.metadata #>> '{recovery,status}'='intervention' OR (r.metadata #>> '{recovery,status}'='queued' AND r.metadata #>> '{recovery,strategy}' IN ('same_agent_retry','model_escalation','specialist_recovery')))
    UNION ALL
    SELECT (${product}||'_recovery_attempt:'||r.id)::text,'recovery',r.input #>> '{execution_recovery,strategy}',
    r.status,r.card_id,r.id,r.project_id,r.card_revision,r.agent,r.input->>'selected_model',NULL::text,r.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM card_runs r WHERE r.created_at>=${cutoff} AND r.input #>> '{execution_recovery,schemaVersion}'='1' AND r.input #>> '{execution_recovery,strategy}' IN ('same_agent_retry','model_escalation','specialist_recovery')`;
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
      m.card_id,m.run_id,m.project_id,m.card_revision,COALESCE(m.manifest #>> '{configuration,collaborationAgent,agentId}',m.manifest #>> '{configuration,principalAgent,agentId}'),m.manifest #>> '{configuration,modelRouting,selected}',COALESCE(m.manifest #>> '{configuration,effort}',r.effort::text),m.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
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
      COALESCE(m.manifest #>> '{configuration,collaborationAgent,agentId}',m.manifest #>> '{configuration,principalAgent,agentId}'),COALESCE(m.manifest #>> '{configuration,model}',r.model::text),COALESCE(m.manifest #>> '{configuration,effort}',r.effort::text),m.created_at,NULL::int,m.turn+1,NULL::int,m.id,${product}
    FROM context_run_manifests m JOIN card_ai_runs r ON r.id=m.run_id WHERE m.queue='card_ai_runs' AND m.manifest #>> '{configuration,tokenBudget,schemaVersion}'='1'
      AND m.created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_prompt_budget_usage:'||m.id)::text,'budget','prompt_'||(u.receipt->>'status'),
      CASE WHEN u.receipt->>'budgetStatus' IN ('exceeded','unverified') THEN 'blocked' ELSE u.receipt->>'budgetStatus' END,
      m.card_id,m.run_id,m.project_id,m.card_revision,COALESCE(m.manifest #>> '{configuration,collaborationAgent,agentId}',m.manifest #>> '{configuration,principalAgent,agentId}'),COALESCE(m.manifest #>> '{configuration,model}',r.model::text),COALESCE(m.manifest #>> '{configuration,effort}',r.effort::text),u.created_at,NULL::int,m.turn+1,NULL::int,m.id,${product}
    FROM prompt_turn_usage u JOIN context_run_manifests m ON m.id=u.manifest_id JOIN card_ai_runs r ON r.id=m.run_id
    WHERE m.queue='card_ai_runs' AND u.receipt->>'status' IN ('observed','partial','unknown') AND u.receipt->>'budgetStatus' IN ('within_limit','exceeded','unverified','unlimited')
      AND u.created_at>=now()-($6::int * interval '1 hour')
    UNION ALL
    SELECT (${product}||'_assistance_budget:'||id)::text,'budget',budget_receipt->>'stage',
      CASE WHEN budget_receipt->>'state'='rejected_before_dispatch' OR budget_receipt #>> '{usage,budgetStatus}'='exceeded'
        OR (budget_receipt->>'state'='finished' AND budget_receipt #>> '{usage,budgetStatus}'='unverified') THEN 'blocked' ELSE status END,
      card_id,NULL::uuid,project_id,NULL::bigint,NULL::text,NULL::text,NULL::text,updated_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM ai_activity_events WHERE budget_receipt->>'schemaVersion'='1' AND budget_receipt->>'stage' IN ('assist-text','assist-untrusted-text','interactive-planning')
      AND updated_at>=now()-($6::int * interval '1 hour')`:''}`;
}

/** Only router receipts attached to already filtered OAM events are exposed. */
export function modelCostReceiptsCtes(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `model_cost_receipts AS (
    SELECT f.id AS "eventId",f.product,f.card_id AS "cardId",f.run_id AS "runId",f.model,f.observed_at AS "observedAt",
      CASE WHEN jsonb_typeof(r.input #> '{execution_decision,model,receipt,estimatedCost}')='number' THEN r.input #> '{execution_decision,model,receipt,estimatedCost}' ELSE NULL END AS "estimatedCost"
    FROM filtered f JOIN card_runs r ON f.id=(${product}||'_model_routing:'||r.id::text)
    WHERE f.component='router' AND f.product=${product}
    UNION ALL
    SELECT f.id,f.product,f.card_id,f.run_id,f.model,f.observed_at,
      CASE WHEN jsonb_typeof(m.manifest #> '{configuration,modelRouting,estimatedCost}')='number' THEN m.manifest #> '{configuration,modelRouting,estimatedCost}' ELSE NULL END
    FROM filtered f JOIN context_run_manifests m ON f.id=(${product}||'_prompt_model:'||m.id::text)
    WHERE f.component='router' AND f.product=${product}
  )`;
}

export type ModelCostReceipt={eventId:string;product:string;cardId:string|null;runId:string|null;model:string|null;observedAt:string;estimatedCost:number|null;unit:null;kind:'model_router_estimate'};

/** The router receipt has no billing currency. Preserve unknown values and never infer one. */
export function normalizeModelCostReceipt(value:unknown,product?:string):ModelCostReceipt|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>;
  const eventId=row.eventId,receiptProduct=row.product;
  if(typeof eventId!=='string'||eventId.length>150||typeof receiptProduct!=='string'||
    ![`${receiptProduct}_model_routing:`,`${receiptProduct}_prompt_model:`].some(prefix=>eventId.startsWith(prefix))||
    (product!==undefined&&receiptProduct!==product)||
    typeof row.observedAt!=='string'||!Number.isFinite(Date.parse(row.observedAt))||
    ['cardId','runId','model'].some(key=>row[key]!==null&&row[key]!==undefined&&(typeof row[key]!=='string'||row[key].length>100)))return null;
  const cost=row.estimatedCost===null||row.estimatedCost===undefined?null:typeof row.estimatedCost==='number'?row.estimatedCost:NaN;
  if(cost!==null&&(!Number.isFinite(cost)||cost<0||cost>100_000_000))return null;
  return {eventId,product:receiptProduct,cardId:typeof row.cardId==='string'?row.cardId:null,runId:typeof row.runId==='string'?row.runId:null,model:typeof row.model==='string'?row.model:null,observedAt:row.observedAt,estimatedCost:cost,unit:null,kind:'model_router_estimate'};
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
    )
    UNION ALL
    SELECT f.product,f.observed_at,CASE WHEN a.budget_receipt->>'state'='rejected_before_dispatch' THEN 'not_used' ELSE a.budget_receipt #>> '{usage,status}' END,
      a.budget_receipt #> '{usage,observed}',a.budget_receipt #> '{usage,plan}',f.status='blocked',
      ${integer("a.budget_receipt->>'inputEstimate'")},${integer("a.budget_receipt->>'outputReserve'")}
    FROM filtered f JOIN ai_activity_events a ON f.id=f.product||'_assistance_budget:'||a.id::text
    WHERE f.component='budget' AND a.updated_at>=now()-($6::int * interval '1 hour')`:''}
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
    ['agent','model'].some(key=>payload[key]!==undefined&&(typeof payload[key]!=='string'||payload[key].length>100||!(key==='model'?/^[\w.:/@+-]+$/:/^[\w.:/+-]+$/).test(payload[key])))||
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
    card_id,run_id,project_id,card_revision,NULL::text,manifest #>> '{configuration,knowledgeRetrieval,semantic,model}',NULL::text,created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests WHERE manifest #>> '{configuration,knowledgeRetrieval,semantic,schemaVersion}'='1'
      AND (manifest #>> '{configuration,knowledgeRetrieval,semantic,model}'='text-embedding-3-small' OR manifest #>> '{configuration,knowledgeRetrieval,semantic,model}' ~ '^multilingual-e5-(base|small)-q8@[0-9a-f]{40}$')
      AND manifest #>> '{configuration,knowledgeRetrieval,semantic,status}' IN ('matched','no_match','unavailable','provider_error')
      AND created_at>=now()-($6::int * interval '1 hour')`;
}

/** Measured cache and provider work are distinct from immutable selection receipts. */
export function retrievalObservationEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':source==='forge'?"'forge'::text":"'workspace'::text";
  return `SELECT (${product}||'_retrieval_work:'||r.id)::text,r.component,
    CASE r.component WHEN 'lexical' THEN 'lexical_cache_' ELSE 'embedding_rank_' END||r.purpose,r.status,
    r.card_id,r.run_id,r.project_id,r.card_revision,execution.agent,COALESCE(r.model,execution.input->>'selected_model',prompt.model::text),prompt.effort::text,r.observed_at,r.duration_ms,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_retrieval_observations r
    LEFT JOIN card_runs execution ON r.queue='card_runs' AND execution.id=r.run_id
    LEFT JOIN card_ai_runs prompt ON r.queue='card_ai_runs' AND prompt.id=r.run_id
    WHERE r.observed_at>=now()-($6::int * interval '1 hour')`;
}

/** Measurable data handoffs on the canonical Architecture Registry. Each value
 * is sourced from an established receipt, never inferred from neighbouring events. */
export const connectionMeasurements={
  'ce>cc':'eligible_context_utf8',
  'cc>manifest':'compiled_manifest_receipt',
  'cc>orchestrator':'delivered_compiled_utf8',
  'orchestrator>codex':'adapter_envelope_utf8',
  'manifest>bridge':'bound_manifest_receipt',
  'bridge>mcp':'adapter_response_utf8',
  'lexical>ce':'selected_rendered_knowledge_utf8',
  'graph>ce':'selected_rendered_knowledge_utf8',
  'hybrid>cc':'selected_rendered_knowledge_utf8',
} as const;
export type ObservabilityConnection=keyof typeof connectionMeasurements;
export type ConnectionWindowMetric={product:string;edge:ObservabilityConnection;bucket:string;operations:number;knownBytes:number;bytes:number|null;knownItems:number;items:number|null};

/** The same persisted context events are projected by each source. Keep the
 * historical IDs of Forge/Workspace; product adapters prefix their own IDs. */
export function contextTransferEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='forge'?"'forge'::text":source==='workspace'?"'workspace'::text":'$7::text';
  const prefix=(label:string)=>source==='forge'?(label==='compiler'||label==='bridge'?"''":`'${label==='delivery'?'context_delivery':label}:'`):`(${product}||'_${label}:')`;
  const since="now()-($6::int * interval '1 hour')";
  const principals=(record:string)=>`LEFT JOIN card_runs execution ON ${record}.queue='card_runs' AND execution.id=${record}.run_id
      LEFT JOIN card_ai_runs prompt ON ${record}.queue='card_ai_runs' AND prompt.id=${record}.run_id`;
  const identity=`execution.agent,COALESCE(execution.input->>'selected_model',prompt.model::text),prompt.effort::text`;
  const manifestIdentity=`COALESCE(execution.agent,m.manifest #>> '{configuration,collaborationAgent,agentId}',m.manifest #>> '{configuration,principalAgent,agentId}'),COALESCE(execution.input->>'selected_model',m.manifest #>> '{configuration,model}',prompt.model::text),COALESCE(m.manifest #>> '{configuration,effort}',prompt.effort::text)`;
  return `SELECT (${prefix('compiler')}||m.id)::text,'context-compiler','compiled_manifest','ready',m.card_id,m.run_id,m.project_id,m.card_revision,${manifestIdentity},m.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests m ${principals('m')} WHERE m.created_at>=${since} AND m.manifest #>> '{configuration,contextCompilation,status}'='ready'
    UNION ALL
    SELECT (${prefix('compactor')}||m.id)::text,'compactor',CASE WHEN m.manifest #> '{configuration,contextCompilation,compactions}' @> '[{"method":"semantic"}]'::jsonb THEN 'semantic_compaction'
      WHEN m.manifest #> '{configuration,contextCompilation,compactions}' @> '[{"method":"lexical"}]'::jsonb THEN 'lexical_compaction'
      WHEN m.manifest #>> '{configuration,contextCompilation,metrics,originalEligibleEstimatedTokens}' IS DISTINCT FROM m.manifest #>> '{configuration,contextCompilation,metrics,compiledEstimatedTokens}' THEN 'deterministic_compaction' ELSE 'no_compaction' END,'recorded',m.card_id,m.run_id,m.project_id,m.card_revision,${manifestIdentity},m.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests m ${principals('m')} WHERE m.created_at>=${since} AND m.manifest #>> '{configuration,contextCompilation,status}'='ready' AND m.manifest #>> '{configuration,contextCompilation,metrics,estimator}'='utf8-bytes-upper-bound/1'
      AND m.manifest #>> '{configuration,contextCompilation,metrics,originalEligibleEstimatedTokens}' ~ '^[0-9]{1,9}$' AND m.manifest #>> '{configuration,contextCompilation,metrics,compiledEstimatedTokens}' ~ '^[0-9]{1,9}$'
    UNION ALL
    SELECT (${prefix('delivery')}||v.id)::text,'context-compiler','adapter_delivery',v.status,m.card_id,m.run_id,m.project_id,m.card_revision,${manifestIdentity},v.observed_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_manifest_verifications v JOIN context_run_manifests m ON m.id=v.manifest_id ${principals('m')} WHERE v.phase='delivered' AND v.observed_at>=${since}
    UNION ALL
    SELECT (${prefix('bridge')}||b.id)::text,'context-bridge',b.phase,COALESCE(b.status,'observed'),b.card_id,b.run_id,b.project_id,b.card_revision,${identity},b.observed_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_bridge_events b ${principals('b')} WHERE b.observed_at>=${since}
    UNION ALL
    SELECT (${prefix('lexical')}||m.id)::text,'lexical','retrieval_'||(m.manifest #>> '{configuration,knowledgeRetrieval,status}'),m.manifest #>> '{configuration,knowledgeRetrieval,status}',m.card_id,m.run_id,m.project_id,m.card_revision,${manifestIdentity},m.created_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM context_run_manifests m ${principals('m')} WHERE m.created_at>=${since} AND m.manifest #>> '{configuration,knowledgeRetrieval,status}' IN ('matched','no_match','insufficient_corpus')`;
}

const compactionCounterNames=['compactionOriginalEstimatedBytes','compactionDeliveredEstimatedBytes','compactionSavedEstimatedBytes','compactionLexicalBlocks','compactionSemanticBlocks','compactionSemanticAttempts','compactionExcerptOriginalEstimatedBytes','compactionExcerptDeliveredEstimatedBytes'] as const;
const retrievalCounterNames={lexical:['lexicalCandidates','lexicalCorpusBytes','lexicalCacheHits','lexicalCacheMisses','lexicalSelectedChunks','semanticSelectionReplays'],semantic:['embeddingCacheHits','embeddingCacheMisses','embeddingRequests','embeddingPassages','embeddingQueries']} as const;
export type CompactionCounters=Record<string,{sum:number|null;known:number;latest:number|null;latestAt:string}>;

/** Keep the version-1 remote counter shape readable by existing Forge instances.
 * The additive resource field is combined by consumers that understand it. */
export function remoteOperationCounterProjection(kind:'retrieval'|'integration'){
  const counters=`${kind}_buckets.counters`,key=kind==='retrieval'?lexicalCpuCounter:integrationCpuCounter;
  return `CASE WHEN ${counters} IS NOT NULL THEN jsonb_build_object('operationCounters',${counters}-'${key}')||CASE WHEN ${counters} ? '${key}' THEN jsonb_build_object('resourceCounters',jsonb_build_object('${key}',${counters}->'${key}')) ELSE '{}'::jsonb END ELSE '{}'::jsonb END`;
}
export function mergeRemoteResourceCounters(base:unknown,resource:unknown,events:number,component:string):unknown{
  if(resource===undefined)return base;
  const key=component==='lexical'?lexicalCpuCounter:isObservedIntegrationComponent(component)&&component!=='olx_browser'&&component!=='integration_collector'?integrationCpuCounter:null;
  if(!key||!base||typeof base!=='object'||Array.isArray(base)||Object.hasOwn(base,key))return null;
  const normalized=normalizeNamedCounters(resource,events,[key]);
  return normalized?{...base,...normalized}:null;
}

const lexicalCpuCounter='lexicalThreadCpuMicros';
const integrationCpuCounter='providerDecodeCpuMicros';
const integrationCounterNames=['providerHttpRequests','providerRetryAttempts','providerRequestBodyBytes','providerResponseBodyBytes','providerHttp2xx','providerHttp3xx','providerHttp4xx','providerHttp5xx','providerNoResponse'] as const;
const browserCounters=['browserPublished','browserIntervention','browserFailed','browserInconclusive'] as const;
const lossCounters=['collectorOverloadLosses','collectorInvalidReceipts','collectorShutdownLosses','collectorUnconfirmedWrites'] as const;
export function normalizeIntegrationCounters(raw:unknown,events:number,component?:string):CompactionCounters|null{
  if(component==='olx_browser'||component==='integration_collector'){
    const names=component==='olx_browser'?browserCounters:lossCounters;
    const counters=normalizeNamedCounters(raw,events,names);
    if(!counters||names.some(name=>counters[name].known!==events))return null;
    const total=names.reduce((sum,name)=>sum+Number(counters[name].sum),0);
    return component==='olx_browser'?total===events?counters:null:total>=events?counters:null;
  }
  const counters=normalizeNamedCounters(raw,events,raw&&typeof raw==='object'&&Object.hasOwn(raw,integrationCpuCounter)?[...integrationCounterNames,integrationCpuCounter]:integrationCounterNames);
  if(!counters||counters.providerHttpRequests.known!==events||counters.providerHttpRequests.sum!==events)return null;
  for(const name of ['providerRetryAttempts','providerHttp2xx','providerHttp3xx','providerHttp4xx','providerHttp5xx','providerNoResponse']){
    if(counters[name].known!==events||Number(counters[name].sum)>events)return null;
  }
  return counters;
}

/** A recorded HTTP attempt is deterministic transport, independent of the business
 * result or an assistant that may have triggered the integration. No Card is inferred. */
export function integrationTransportEventsSql(source:'forge'|'workspace'|'product'){
  const product=source==='product'?'$7::text':`'${source}'::text`;
  return `SELECT (${product}||'_integration_transport:'||id)::text,component,CASE WHEN method='BROWSER' THEN 'browser_operation' ELSE 'http_'||lower(method) END,COALESCE(operation_result,CASE WHEN failed THEN 'failed' ELSE 'recorded' END),
    NULL::uuid,NULL::uuid,NULL::uuid,NULL::int,NULL::text,NULL::text,NULL::text,observed_at,duration_ms,attempt,NULL::int,NULL::uuid,${product}
    FROM integration_transport_observations WHERE observed_at>=now()-($6::int*interval '1 hour') AND observed_at<=now()
    UNION ALL SELECT (${product}||'_integration_loss:'||id)::text,'integration_collector','collection_loss','observed',
      NULL::uuid,NULL::uuid,NULL::uuid,NULL::int,NULL::text,NULL::text,NULL::text,observed_at,NULL::int,NULL::int,NULL::int,NULL::uuid,${product}
    FROM integration_observation_losses WHERE observed_at>=now()-($6::int*interval '1 hour') AND observed_at<=now()`;
}
export function integrationTransportWindowCtes(){
  const id=`CASE WHEN starts_with(f.id,f.product||'_integration_transport:') AND right(f.id,36) ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN right(f.id,36)::uuid END`;
  const lossId=id.replace('_integration_transport:','_integration_loss:');
  return `integration_receipts AS (
    SELECT f.product,f.component,f.id,f.observed_at,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at) AS bucket,
      r.attempt,r.status_code,r.request_bytes,r.response_bytes,r.operation_result,r.decode_cpu_micros
    FROM filtered f JOIN integration_transport_observations r ON r.id=${id} AND r.component=f.component
  ), integration_counter_values AS (
    SELECT product,component,id,observed_at,bucket,entry.key,entry.value FROM integration_receipts
    CROSS JOIN LATERAL (VALUES ('providerHttpRequests',1::bigint),('providerRetryAttempts',(attempt>1)::int::bigint),
      ('providerRequestBodyBytes',request_bytes),('providerResponseBodyBytes',response_bytes),('providerDecodeCpuMicros',decode_cpu_micros),
      ('providerHttp2xx',COALESCE(status_code BETWEEN 200 AND 299,false)::int::bigint),
      ('providerHttp3xx',COALESCE(status_code BETWEEN 300 AND 399,false)::int::bigint),
      ('providerHttp4xx',COALESCE(status_code BETWEEN 400 AND 499,false)::int::bigint),
      ('providerHttp5xx',COALESCE(status_code BETWEEN 500 AND 599,false)::int::bigint),('providerNoResponse',(status_code IS NULL)::int::bigint)) entry(key,value)
    WHERE operation_result IS NULL
    UNION ALL
    SELECT product,component,id,observed_at,bucket,entry.key,(operation_result=entry.result)::int::bigint
    FROM integration_receipts CROSS JOIN (VALUES ('browserPublished','published'),('browserIntervention','intervention'),
      ('browserFailed','failed'),('browserInconclusive','inconclusive')) entry(key,result)
    WHERE operation_result IS NOT NULL
    UNION ALL
    SELECT f.product,f.component,f.id,f.observed_at,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at),entry.key,entry.value
    FROM filtered f JOIN integration_observation_losses l ON l.id=${lossId}
    CROSS JOIN LATERAL (VALUES ('collectorOverloadLosses',l.overload_count),('collectorInvalidReceipts',l.invalid_count),
      ('collectorShutdownLosses',l.shutdown_count),('collectorUnconfirmedWrites',l.unconfirmed_count)) entry(key,value)
  ), integration_counter_sums AS (
    SELECT product,component,bucket,key,jsonb_build_object('sum',sum(value),'known',count(value)::int,'latest',(array_agg(value ORDER BY observed_at DESC,id DESC))[1],'latestAt',max(observed_at)) metric
    FROM integration_counter_values GROUP BY product,component,bucket,key
  ), integration_buckets AS (SELECT product,component,bucket,jsonb_object_agg(key,metric) counters FROM integration_counter_sums GROUP BY product,component,bucket)`;
}
export function normalizeCompactionCounters(raw:unknown,events:number):CompactionCounters|null{
  return normalizeNamedCounters(raw,events,compactionCounterNames);
}
export function normalizeRetrievalCounters(raw:unknown,events:number,component:'lexical'|'semantic'):CompactionCounters|null{
  const names=retrievalCounterNames[component];
  return normalizeNamedCounters(raw,events,component==='lexical'&&raw&&typeof raw==='object'&&Object.hasOwn(raw,lexicalCpuCounter)?[...names,lexicalCpuCounter]:names);
}
export function normalizeComponentEvidenceCounters(raw:unknown,events:number,component:string):CompactionCounters|null{
  if(!isComponentEvidenceComponent(component)||!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const names=Object.keys(raw),allowed:readonly string[]=componentEvidenceCounters[component];
  if(!names.length||names.some(name=>!allowed.includes(name)))return null;
  return normalizeNamedCounters(raw,events,names);
}
function normalizeNamedCounters(raw:unknown,events:number,names:readonly string[]):CompactionCounters|null{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  const value=raw as Record<string,unknown>,result:CompactionCounters={};
  const keys=Object.keys(value);if(keys.length!==names.length||keys.some(key=>!names.includes(key)))return null;
  const count=(item:unknown):item is number=>typeof item==='number'&&Number.isSafeInteger(item)&&item>=0;
  for(const key of names){
    const item=value[key] as Record<string,unknown>|undefined;
    if(!item||typeof item!=='object'||Array.isArray(item)||!count(item.known)||item.known>events||typeof item.latestAt!=='string'||!Number.isFinite(Date.parse(item.latestAt))||item.sum!==null&&!count(item.sum)||item.latest!==null&&!count(item.latest)||item.known===0&&item.sum!==null||item.known>0&&item.sum===null||item.latest!==null&&(item.known===0||item.sum===null||Number(item.latest)>Number(item.sum)))return null;
    result[key]={sum:item.sum as number|null,known:item.known,latest:item.latest as number|null,latestAt:item.latestAt};
  }
  return result;
}

export function retrievalWindowCtes(){
  const id=`CASE WHEN right(f.id,36) ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN right(f.id,36)::uuid END`;
  const names=(component:'lexical'|'semantic')=>retrievalCounterNames[component].map(key=>`'${key}'`).join(',');
  return `retrieval_receipts AS (
    SELECT f.product,f.component,f.id,f.observed_at,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at) AS bucket,r.counters
    FROM filtered f JOIN context_retrieval_observations r ON r.id=${id}
    WHERE starts_with(f.id,f.product||'_retrieval_work:') AND f.component=r.component
  ), retrieval_counter_values AS (
    SELECT product,component,id,observed_at,bucket,entry.key,
      CASE WHEN jsonb_typeof(entry.value)='number' AND entry.value #>> '{}' ~ '^([0-9]{1,9}|1000000000)$' THEN (entry.value #>> '{}')::bigint END AS value
    FROM retrieval_receipts CROSS JOIN LATERAL jsonb_each(counters) entry
    WHERE (component='lexical' AND entry.key IN (${names('lexical')})) OR (component='semantic' AND entry.key IN (${names('semantic')}))
    UNION ALL
    SELECT product,component,id,observed_at,bucket,'lexicalThreadCpuMicros',
      CASE WHEN jsonb_typeof(counters->'lexicalThreadCpuMicros')='number' AND counters->>'lexicalThreadCpuMicros' ~ '^([0-9]{1,9}|1000000000)$' THEN (counters->>'lexicalThreadCpuMicros')::bigint END
    FROM retrieval_receipts WHERE component='lexical'
  ), retrieval_counter_sums AS (
    SELECT product,component,bucket,key,jsonb_build_object('sum',sum(value),'known',count(value)::int,'latest',(array_agg(value ORDER BY observed_at DESC,id DESC))[1],'latestAt',max(observed_at)) AS metric
    FROM retrieval_counter_values GROUP BY product,component,bucket,key
  ), retrieval_buckets AS (SELECT product,component,bucket,jsonb_object_agg(key,metric) counters FROM retrieval_counter_sums GROUP BY product,component,bucket)`;
}

/** Measurements are estimated UTF-8 volumes from the sealed compilation, never
 * provider-billed tokens. The filtered event set is the authority for scope. */
export function compactionWindowCtes(){
 const integer=(value:string)=>`CASE WHEN (${value}) ~ '^[0-9]{1,9}$' THEN (${value})::bigint END`;
 const id=`CASE WHEN right(f.id,36) ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN right(f.id,36)::uuid END`;
 const metrics="m.manifest #> '{configuration,contextCompilation,metrics}'";
 const compactions="m.manifest #> '{configuration,contextCompilation,compactions}'";
 const decisions="m.manifest #> '{configuration,contextCompilation,decisions}'";
 const original=integer(`${metrics}->>'originalEligibleEstimatedTokens'`),delivered=integer(`${metrics}->>'compiledEstimatedTokens'`);
 const excerptOriginal=integer("d.value->>'originalEstimatedTokens'"),excerptDelivered=integer("d.value->>'deliveredEstimatedTokens'");
 return `compaction_receipts AS (
    SELECT f.product,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,f.observed_at) bucket,f.id,f.observed_at,
      ${original} AS original_bytes,${delivered} AS delivered_bytes,
      (SELECT count(*) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(${compactions})='array' THEN ${compactions} ELSE '[]'::jsonb END) value WHERE value->>'method'='lexical') AS lexical_blocks,
      (SELECT count(*) FROM jsonb_array_elements(CASE WHEN jsonb_typeof(${compactions})='array' THEN ${compactions} ELSE '[]'::jsonb END) value WHERE value->>'method'='semantic') AS semantic_blocks,
      CASE WHEN m.manifest #>> '{configuration,contextCompaction,semantic,status}' IN ('matched','no_match','unavailable','provider_error') THEN 1 ELSE 0 END AS semantic_attempts,
      excerpts.original_bytes AS excerpt_original,excerpts.delivered_bytes AS excerpt_delivered
    FROM filtered f JOIN context_run_manifests m ON m.id=${id}
    CROSS JOIN LATERAL (SELECT sum(${excerptOriginal}) AS original_bytes,sum(${excerptDelivered}) AS delivered_bytes FROM jsonb_array_elements(CASE WHEN jsonb_typeof(${decisions})='array' THEN ${decisions} ELSE '[]'::jsonb END) d(value) WHERE d.value->>'state'='partial' AND d.value->>'reason' IN ('lexical_documentary_compaction','semantic_documentary_compaction') AND ${excerptOriginal}>=${excerptDelivered}) excerpts
    WHERE f.component='compactor' AND ${metrics}->>'estimator'='utf8-bytes-upper-bound/1'
 ), compaction_counter_values AS (
   SELECT product,bucket,id,observed_at,entry.key,entry.value FROM compaction_receipts
   CROSS JOIN LATERAL (VALUES ('compactionOriginalEstimatedBytes',original_bytes),('compactionDeliveredEstimatedBytes',delivered_bytes),('compactionSavedEstimatedBytes',CASE WHEN original_bytes>=delivered_bytes THEN original_bytes-delivered_bytes END),('compactionLexicalBlocks',lexical_blocks),('compactionSemanticBlocks',semantic_blocks),('compactionSemanticAttempts',semantic_attempts::bigint),('compactionExcerptOriginalEstimatedBytes',excerpt_original),('compactionExcerptDeliveredEstimatedBytes',excerpt_delivered)) entry(key,value)
 ), compaction_counter_sums AS (
   SELECT product,bucket,key,jsonb_build_object('sum',sum(value),'known',count(value)::int,'latest',(array_agg(value ORDER BY observed_at DESC,id DESC))[1],'latestAt',max(observed_at)) AS metric FROM compaction_counter_values GROUP BY product,bucket,key
 ), compaction_buckets AS (SELECT product,bucket,jsonb_object_agg(key,metric) counters FROM compaction_counter_sums GROUP BY product,bucket)`;
}

/** Scope is inherited from the filtered OAM event set. The UUID suffix links
 * each precise observation to its authoritative row by primary key. Counts and
 * byte sizes are aggregated before transmission, without exposing prompt text. */
export function connectionWindowCtes(){
  const id=`CASE WHEN right(f.id,36) ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN right(f.id,36)::uuid END`;
  const integer=(value:string)=>`CASE WHEN (${value}) ~ '^[0-9]{1,9}$' THEN (${value})::bigint END`;
  const compile="m.manifest->'configuration'->'contextCompilation'";
  const retrieval="m.manifest->'configuration'->'knowledgeRetrieval'";
  const receipt="v.observation->'delivery'";
  const bucket="date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,observed_at)";
  return `connection_observations AS (
    SELECT f.product,f.observed_at,edge.id AS edge,edge.bytes,edge.items
    FROM filtered f JOIN context_run_manifests m ON m.id=${id}
    CROSS JOIN LATERAL (VALUES
      ('ce>cc'::text,CASE WHEN ${compile} #>> '{metrics,estimator}'='utf8-bytes-upper-bound/1' THEN ${integer(`${compile} #>> '{metrics,originalEligibleEstimatedTokens}'`)} END,${integer(`${compile} #>> '{metrics,originalSourceCount}'`)}),
      ('cc>manifest',NULL::bigint,1::bigint)
    ) edge(id,bytes,items)
    WHERE f.component='context-compiler' AND f.phase='compiled_manifest' AND ${compile}->>'status'='ready'
    UNION ALL
    SELECT f.product,f.observed_at,edge.id,edge.bytes,1::bigint
    FROM filtered f JOIN context_manifest_verifications v ON v.id=${id} JOIN context_run_manifests m ON m.id=v.manifest_id
    CROSS JOIN LATERAL (VALUES
      ('cc>orchestrator'::text,${integer(`${receipt}->>'compiledEstimatedTokens'`)}),
      ('orchestrator>codex',${integer(`${receipt}->>'envelopeEstimatedTokens'`)})
    ) edge(id,bytes)
    WHERE f.component='context-compiler' AND f.phase='adapter_delivery' AND v.phase='delivered' AND v.status='compatible'
      AND ${receipt}->>'boundary'='codex_cli_stdin' AND ${receipt}->>'estimator'='utf8-bytes-upper-bound/1'
      AND ${receipt}->>'compiledHash'=${compile}->>'compiledHash' AND ${receipt}->>'compiledHash' ~ '^[a-f0-9]{64}$'
      AND ${receipt}->>'envelopeHash' ~ '^[a-f0-9]{64}$'
    UNION ALL
    SELECT f.product,f.observed_at,CASE WHEN b.phase='bridge_created' THEN 'manifest>bridge' ELSE 'bridge>mcp' END,
      CASE WHEN b.phase='response_emitted' AND b.response_hash IS NOT NULL AND b.returned_bytes>0 THEN b.returned_bytes::bigint END,1::bigint
    FROM filtered f JOIN context_bridge_events b ON b.id=${id}
    WHERE f.component='context-bridge' AND f.phase=b.phase AND b.phase IN ('bridge_created','response_emitted')
    UNION ALL
    SELECT f.product,f.observed_at,CASE ${retrieval}->>'algorithm' WHEN 'orbit-bm25/1' THEN 'lexical>ce' WHEN 'orbit-bm25-graph/1' THEN 'graph>ce' ELSE 'hybrid>cc' END,
      CASE WHEN counts.items=0 THEN 0::bigint WHEN ${compile} #>> '{metrics,estimator}'='utf8-bytes-upper-bound/1'
        AND rendered.known=counts.items AND rendered.distinct_blocks=counts.items AND rendered.total=counts.items THEN rendered.bytes END,
      counts.items::bigint
    FROM filtered f JOIN context_run_manifests m ON m.id=${id}
    CROSS JOIN LATERAL (SELECT CASE WHEN jsonb_typeof(${retrieval}->'selected')='array' THEN jsonb_array_length(${retrieval}->'selected') END AS items) counts
    CROSS JOIN LATERAL (
      SELECT count(*) AS total,count(${integer("decision->>'originalEstimatedTokens'")}) AS known,count(DISTINCT decision->>'blockId') AS distinct_blocks,
        sum(${integer("decision->>'originalEstimatedTokens'")})::bigint AS bytes
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(${retrieval}->'compilationDecisions')='array' THEN ${retrieval}->'compilationDecisions' ELSE '[]'::jsonb END) decision
      WHERE EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(${retrieval}->'selected')='array' THEN ${retrieval}->'selected' ELSE '[]'::jsonb END) selected WHERE selected->>'id'=decision->>'blockId')
    ) rendered
    WHERE f.component='lexical' AND f.phase LIKE 'retrieval_%' AND (${retrieval}->>'algorithm' IN ('orbit-bm25/1','orbit-bm25-graph/1')
      OR (${retrieval}->>'algorithm'='orbit-bm25-semantic/1' AND ${compile}->>'status'='ready'))
  ), connection_buckets AS (
    SELECT product,edge,${bucket} AS bucket,count(*)::int AS operations,
      count(bytes)::int AS "knownBytes",sum(bytes)::bigint AS bytes,count(items)::int AS "knownItems",sum(items)::bigint AS items
    FROM connection_observations GROUP BY product,edge,bucket
  )`;
}
export const connectionWindowSelect="(SELECT COALESCE(jsonb_agg(to_jsonb(connection_buckets) ORDER BY bucket,product,edge),'[]'::jsonb) FROM connection_buckets) AS connections";

/** Validate and reconstruct fixed fields at the federation boundary. Missing
 * byte measurements remain null, even when a counted transfer exists. */
export function normalizeConnectionWindow(value:unknown,product:string):ConnectionWindowMetric|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const row=value as Record<string,unknown>;
  const valid=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
  if(row.product!==product||typeof row.edge!=='string'||!Object.hasOwn(connectionMeasurements,row.edge)||typeof row.bucket!=='string'||!Number.isFinite(Date.parse(row.bucket))||
    !valid(row.operations)||row.operations<1||!valid(row.knownBytes)||row.knownBytes>row.operations||!valid(row.knownItems)||row.knownItems>row.operations||
    (row.knownBytes===0?row.bytes!==null:!valid(row.bytes))||(row.knownItems===0?row.items!==null:!valid(row.items)))return null;
  return {product,edge:row.edge as ObservabilityConnection,bucket:row.bucket,operations:row.operations,knownBytes:row.knownBytes,bytes:row.bytes as number|null,knownItems:row.knownItems,items:row.items as number|null};
}
