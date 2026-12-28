import {componentEvidenceCounters,componentEvidenceSchema} from './domain/component-evidence';
export * from './domain/component-evidence';

const since="now()-($6::int * interval '1 hour')";
const emptyIdentity='NULL::uuid,NULL::uuid,NULL::bigint,NULL::text,NULL::text,NULL::text';
const emptyAttempt='NULL::int,NULL::int,NULL::uuid';
const manifestPrincipals=`LEFT JOIN card_runs execution ON m.queue='card_runs' AND execution.id=m.run_id LEFT JOIN card_ai_runs prompt ON m.queue='card_ai_runs' AND prompt.id=m.run_id`;
const manifestIdentity=`m.card_id,m.run_id,m.project_id,m.card_revision,COALESCE(execution.agent,m.manifest #>> '{configuration,collaborationAgent,agentId}',m.manifest #>> '{configuration,principalAgent,agentId}'),COALESCE(execution.input->>'selected_model',m.manifest #>> '{configuration,model}',prompt.model::text),COALESCE(m.manifest #>> '{configuration,effort}',prompt.effort::text)`;
const wants=(...components:string[])=>`($3::text IS NULL OR $3::text IN (${components.map(name=>`'${name}'`).join(',')}))`;
const counterKeys=Object.values(componentEvidenceCounters).flat().map(name=>`'${name}'`).join(',');

/** Read once per manifest/verification and emit separate component measurements.
 * No manifest body, source ID, card content or verification reason leaves SQL. */
export function componentEvidenceCtes(source:'forge'|'workspace'|'product',scopeSql:string,forgeReceipts=''){
  const product=source==='forge'?"'forge'::text":source==='workspace'?"'workspace'::text":'$7::text';
  const cardScope=source==='workspace'?7:8;
  const scoped=(record:string,hasRun:boolean)=>`($1::uuid IS NULL OR ${record}.card_id=$1::uuid) AND ($${cardScope}::uuid[] IS NULL OR ${record}.card_id=ANY($${cardScope}::uuid[])) AND ($2::uuid IS NULL${hasRun?` OR ${record}.run_id=$2::uuid`:''})`;
  const contextEnabled=source==='product'?"$7::text='workspace'":'true';
  const eventId=(part:string,id:string)=>`(${product}||'_${part}:'||${id})::text`;
  const remote=source==='forge'?`LEFT JOIN workspace_codex_runs remote ON remote.source_run_id=o.run_id AND remote.source_card_id=o.card_id AND remote.forge_project_id=o.project_id`:'';
  const providerRemote=source==='forge'?`LEFT JOIN workspace_codex_runs remote_provider ON remote_provider.source_run_id=o.run_id AND remote_provider.source_card_id=o.card_id AND remote_provider.source_project_id=o.project_id`:'';
  const providerProduct=source==='forge'?`CASE WHEN remote_provider.source_run_id IS NOT NULL THEN 'workspace'::text ELSE ${product} END`:product;
  const operationProduct=source==='forge'?`CASE WHEN remote.source_run_id IS NOT NULL THEN 'workspace'::text ELSE ${product} END`:product;
  const operationProject=source==='forge'?'COALESCE(remote.source_project_id,o.project_id)':'o.project_id';
  const operationRevision=source==='forge'?'COALESCE(remote.card_revision,execution.card_revision)':'execution.card_revision';
  const operationAgent=source==='forge'?"COALESCE(remote.input->>'agent',execution.agent)":'execution.agent';
  const operationModel=source==='forge'?"COALESCE(remote.input->>'model',execution.input->>'selected_model')":"execution.input->>'selected_model'";
  // Numeric zero is meaningful only where an operation actually measured that counter.
  return `component_evidence(id,component,phase,status,card_id,run_id,project_id,card_revision,agent,model,effort,observed_at,duration_ms,attempt,exit_code,step_id,product,counters) AS MATERIALIZED (
    SELECT ${eventId('base_revision',"r.card_id::text||':'||r.revision")},'cvm',CASE WHEN r.revision>1 THEN 'base_revision_changed' ELSE 'base_revision_recorded' END,'recorded',r.card_id,${emptyIdentity.replace('NULL::bigint','r.revision::bigint')},r.created_at,NULL::int,${emptyAttempt},${product},jsonb_build_object('cvmBaseRevisions',1,'cvmBaseChanges',(r.revision>1)::int)
    FROM card_revisions r WHERE ${wants('cvm')} AND ${scoped('r',false)} AND r.created_at>=${since}
    UNION ALL
    SELECT ${eventId('facet_revision',"r.card_id::text||':'||r.facet||':'||r.revision")},'cvm',CASE WHEN r.revision>1 THEN 'facet_revision_changed' ELSE 'facet_revision_recorded' END,'recorded',r.card_id,${emptyIdentity},r.created_at,NULL::int,${emptyAttempt},${product},jsonb_build_object('cvmFacetRevisions',1,'cvmFacetChanges',(r.revision>1)::int)
    FROM card_facet_revisions r WHERE ${wants('cvm')} AND ${scoped('r',false)} AND r.created_at>=${since}
    UNION ALL
    SELECT ${eventId('cvm_succession',"s.predecessor_id::text||':'||role.phase")},'cvm',role.phase,'recorded',role.card_id,${emptyIdentity.replace('NULL::bigint','role.revision::bigint')},s.created_at,NULL::int,${emptyAttempt},${product},role.counters
    FROM card_successions s CROSS JOIN LATERAL (VALUES (s.predecessor_id,s.predecessor_revision,'predecessor_replaced',jsonb_build_object('cvmSuccessionPredecessors',1)),(s.successor_id,s.successor_revision,'successor_registered',jsonb_build_object('cvmSuccessionSuccessors',1))) role(card_id,revision,phase,counters)
    WHERE ${wants('cvm')} AND ${scoped('role',false)} AND s.created_at>=${since}
    UNION ALL
    SELECT (${product}||'_'||entry.component||'_manifest:'||m.id)::text,entry.component,entry.phase,'recorded',${manifestIdentity},m.created_at,NULL::int,${emptyAttempt},${product},entry.counters
    FROM context_run_manifests m ${manifestPrincipals}
    CROSS JOIN LATERAL (SELECT count(*)::int AS total,count(*) FILTER (WHERE value->>'availability'='available')::int AS available,count(*) FILTER (WHERE value->>'availability' IN ('missing','unavailable','unverified'))::int AS unavailable FROM jsonb_array_elements(CASE WHEN jsonb_typeof(m.manifest->'sources')='array' THEN m.manifest->'sources' ELSE '[]'::jsonb END) value) refs
    CROSS JOIN LATERAL (VALUES ('pcr','source_references_captured',jsonb_build_object('pcrCapturedReferences',CASE WHEN jsonb_typeof(m.manifest->'sources')='array' THEN refs.total END,'pcrAvailableReferences',CASE WHEN jsonb_typeof(m.manifest->'sources')='array' THEN refs.available END,'pcrUnavailableReferences',CASE WHEN jsonb_typeof(m.manifest->'sources')='array' THEN refs.unavailable END)),('ce','context_resolved',jsonb_build_object('ceResolvedContexts',1))) entry(component,phase,counters)
    WHERE ${wants('pcr','ce')} AND ${contextEnabled} AND ${scoped('m',true)} AND m.created_at>=${since} AND ($3::text IS NULL OR $3=entry.component)
    UNION ALL
    SELECT (${product}||'_'||entry.component||'_verification:'||v.id)::text,entry.component,entry.phase,CASE WHEN v.status IN ('changed','unavailable') THEN 'blocked' ELSE v.status END,${manifestIdentity},v.observed_at,NULL::int,${emptyAttempt},${product},entry.counters
    FROM context_manifest_verifications v JOIN context_run_manifests m ON m.id=v.manifest_id ${manifestPrincipals}
    CROSS JOIN LATERAL (SELECT count(*) FILTER(WHERE jsonb_typeof(value)='string' AND value #>> '{}' LIKE 'source:%')::int AS refs,bool_or(value #>> '{}'='source:card:'||m.card_id)::boolean AS demand FROM jsonb_array_elements(CASE WHEN jsonb_typeof(v.observation #> '{compatibility,changes}')='array' THEN v.observation #> '{compatibility,changes}' ELSE '[]'::jsonb END) value) changes
    CROSS JOIN LATERAL (VALUES ('ce','context_revalidated',jsonb_build_object('ceRevalidations',1,'ceIncompatibleContexts',(v.status='changed')::int,'ceUnavailableContexts',(v.status='unavailable')::int)),('pcr','source_references_changed',jsonb_build_object('pcrChangedReferences',changes.refs)),('cvm','demand_source_conflict',jsonb_build_object('cvmDemandConflicts',1))) entry(component,phase,counters)
    WHERE ${wants('pcr','ce','cvm')} AND ${contextEnabled} AND ${scoped('m',true)} AND v.observed_at>=${since} AND ($3::text IS NULL OR $3=entry.component)
      AND (entry.component='ce' OR entry.component='pcr' AND changes.refs>0 OR entry.component='cvm' AND changes.demand AND v.status IN ('changed','unavailable'))
    UNION ALL
    SELECT ${eventId('pcr_request','b.id')},'pcr',CASE WHEN b.phase='request_received' THEN 'source_query' ELSE 'reference_read' END,'recorded',b.card_id,b.run_id,b.project_id,b.card_revision,execution.agent,COALESCE(execution.input->>'selected_model',prompt.model::text),prompt.effort::text,b.observed_at,NULL::int,${emptyAttempt},${product},CASE WHEN b.phase='request_received' THEN jsonb_build_object('pcrSourceQueries',1) ELSE jsonb_build_object('pcrReferenceReads',1) END
    FROM context_bridge_events b LEFT JOIN card_runs execution ON b.queue='card_runs' AND execution.id=b.run_id LEFT JOIN card_ai_runs prompt ON b.queue='card_ai_runs' AND prompt.id=b.run_id
    WHERE ${wants('pcr')} AND ${contextEnabled} AND ${scoped('b',true)} AND b.observed_at>=${since} AND (b.phase='request_received' AND b.capability IN ('sources.list','sources.read','sources.dependencies') OR b.phase='response_emitted' AND b.capability='sources.read' AND b.status='ok')
    UNION ALL
    SELECT ${eventId('ce_retrieval','b.id')},'ce','additional_retrieval',CASE WHEN b.status='ok' THEN 'recorded' ELSE 'blocked' END,b.card_id,b.run_id,b.project_id,b.card_revision,execution.agent,COALESCE(execution.input->>'selected_model',prompt.model::text),prompt.effort::text,b.observed_at,CASE WHEN started.observed_at IS NOT NULL AND EXTRACT(epoch FROM (b.observed_at-started.observed_at))*1000 BETWEEN 0 AND 1000000000 THEN round(EXTRACT(epoch FROM (b.observed_at-started.observed_at))*1000)::int END,${emptyAttempt},${product},jsonb_build_object('ceAdditionalRetrievals',1,'ceAdditionalRetrievalFailures',CASE WHEN b.status IS NOT NULL THEN (b.status<>'ok')::int END)
    FROM context_bridge_events b LEFT JOIN card_runs execution ON b.queue='card_runs' AND execution.id=b.run_id LEFT JOIN card_ai_runs prompt ON b.queue='card_ai_runs' AND prompt.id=b.run_id
    LEFT JOIN LATERAL (SELECT request.observed_at FROM context_bridge_events request WHERE request.bridge_id=b.bridge_id AND request.request_id=b.request_id AND request.phase='request_received' AND request.event_sequence<b.event_sequence ORDER BY request.event_sequence DESC LIMIT 1) started ON true
    WHERE ${wants('ce')} AND ${contextEnabled} AND ${scoped('b',true)} AND b.observed_at>=${since} AND b.phase='response_prepared' AND b.capability='knowledge.search'
    UNION ALL
    SELECT ${eventId('context_operation','o.id')},o.component,CASE WHEN o.component='pcr' THEN 'catalog_query' ELSE 'resolution_attempt' END,o.status,o.card_id,o.run_id,o.project_id,o.card_revision,execution.agent,COALESCE(execution.input->>'selected_model',prompt.model::text),prompt.effort::text,o.observed_at,o.duration_ms,${emptyAttempt},${product},
      CASE WHEN o.component='pcr' THEN jsonb_build_object('pcrCatalogQueries',1,'pcrCatalogFailures',(o.status='failed')::int,'pcrCatalogVisibleSources',o.visible_sources,'pcrCatalogDeclaredReferences',o.declared_references)
      ELSE jsonb_build_object('ceResolutionAttempts',1,'ceResolutionFailures',(o.status='failed')::int,'ceResolutionSuccesses',(o.status='recorded')::int) END
    FROM context_operation_observations o LEFT JOIN card_runs execution ON o.queue='card_runs' AND execution.id=o.run_id LEFT JOIN card_ai_runs prompt ON o.queue='card_ai_runs' AND prompt.id=o.run_id
    WHERE ${wants('pcr','ce')} AND ${contextEnabled} AND ${scoped('o',true)} AND o.observed_at>=${since} AND ($3::text IS NULL OR $3=o.component)
    UNION ALL
    SELECT (${operationProduct}||'_plugin_operation:'||o.id)::text,'plugin_operations',left(o.plugin_id||':'||o.action_id,100),o.status,o.card_id,o.run_id,${operationProject},${operationRevision},${operationAgent},${operationModel},NULL::text,o.observed_at,o.duration_ms,${emptyAttempt},${operationProduct},
      jsonb_build_object('pluginOperationsAttempted',1,'pluginOperationsInvoked',o.invoked::int,'pluginOperationsSucceeded',(o.status='recorded')::int,'pluginOperationFailures',(o.status='failed')::int,'pluginOperationBlocks',(o.status='blocked')::int,'pluginOperationCancellations',(o.status='cancelled')::int)
    FROM plugin_operation_observations o LEFT JOIN card_runs execution ON execution.id=o.run_id AND execution.card_id=o.card_id AND execution.project_id=o.project_id ${remote}
    WHERE ${wants('plugin_operations')} AND ${scoped('o',true)} AND o.observed_at>=${since}
    UNION ALL
    SELECT (${providerProduct}||'_provider_process:'||o.id)::text,'provider_process',CASE WHEN o.turn IS NULL THEN o.source ELSE o.source||'_turn_'||o.turn END,CASE WHEN o.status='completed' THEN 'recorded' WHEN o.status='interrupted' THEN 'cancelled' ELSE 'failed' END,o.card_id,o.run_id,o.project_id,o.card_revision,o.agent,o.model,o.effort,o.observed_at,o.duration_ms,${emptyAttempt},${providerProduct},
      CASE WHEN o.source='interactive' THEN jsonb_build_object('providerInteractiveTurns',1,'providerInteractiveResourcesKnown',COALESCE((o.resources->>'measurementStatus'='observed')::int,0),'providerInteractiveOverlaps',COALESCE((o.resources->>'measurementStatus'='overlap')::int,0),'providerInteractiveUnavailable',COALESCE((o.resources->>'measurementStatus'='unavailable')::int,(o.resources IS NULL)::int),'providerInteractiveInterrupted',COALESCE((o.resources->>'measurementStatus'='interrupted')::int,0),'providerInteractiveCpuUserMs',o.resources->'userCpuMs','providerInteractiveCpuSystemMs',o.resources->'systemCpuMs','providerInteractiveRssBoundaryMaxKiB',o.resources->'rssBoundaryMaxKiB','providerInteractiveReadKiB',o.resources->'readKiB','providerInteractiveWriteKiB',o.resources->'writeKiB')
      ELSE jsonb_build_object('providerProcesses',1,'providerProcessResourcesKnown',(o.resources IS NOT NULL)::int,'providerProcessCpuUserMs',o.resources->'userCpuMs','providerProcessCpuSystemMs',o.resources->'systemCpuMs','providerProcessPeakRssKiB',o.resources->'peakRssKiB','providerProcessFilesystemInputs',o.resources->'filesystemInputs','providerProcessFilesystemOutputs',o.resources->'filesystemOutputs') END
    FROM provider_process_observations o ${providerRemote}
    WHERE ${wants('provider_process')} AND ${scoped('o',true)} AND o.observed_at>=${since}
    ${forgeReceipts?`UNION ALL ${forgeReceipts}`:''}
  ), component_evidence_filtered AS MATERIALIZED (
    SELECT * FROM component_evidence observed WHERE ($1::uuid IS NULL OR card_id=$1::uuid) AND ($2::uuid IS NULL OR run_id=$2::uuid) AND ($3::text IS NULL OR component=$3::text) AND ($4::text IS NULL OR agent=$4::text) AND ($5::text IS NULL OR model=$5::text) ${scopeSql} ${source==='forge'?'AND ($7::text IS NULL OR product=$7::text)':''}
  ), component_evidence_recent AS (SELECT * FROM component_evidence_filtered ORDER BY observed_at DESC,id DESC LIMIT 100),
  component_evidence_buckets AS (
    SELECT product,component,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,observed_at) AS bucket,count(*)::int AS events,count(*) FILTER(WHERE status IN ('failed','blocked','denied','error'))::int AS failures,count(*) FILTER(WHERE duration_ms BETWEEN 0 AND 1000000000)::int AS "knownDurations",round(avg(duration_ms) FILTER(WHERE duration_ms BETWEEN 0 AND 1000000000))::int AS "averageDurationMs" FROM component_evidence_filtered GROUP BY product,component,bucket
  ), component_evidence_values AS (
    SELECT product,component,date_trunc(CASE WHEN $6::int<=24 THEN 'hour' ELSE 'day' END,observed_at) AS bucket,observed_at,id,item.key,CASE WHEN jsonb_typeof(item.value)='number' AND item.value::text ~ '^([0-9]{1,9}|1000000000)$' THEN item.value::text::bigint END AS value
    FROM component_evidence_filtered CROSS JOIN LATERAL jsonb_each(counters) item WHERE item.key IN (${counterKeys})
  ), component_evidence_counter_sums AS (
    SELECT product,component,bucket,key,jsonb_build_object('sum',sum(value),'known',count(value)::int,'latest',(array_agg(value ORDER BY observed_at DESC,id DESC))[1],'latestAt',max(observed_at))||CASE WHEN key IN ('providerProcessPeakRssKiB','providerInteractiveRssBoundaryMaxKiB') THEN jsonb_build_object('max',max(value)) ELSE '{}'::jsonb END AS metric FROM component_evidence_values GROUP BY product,component,bucket,key
  ), component_evidence_counters AS (SELECT product,component,bucket,jsonb_object_agg(key,metric) AS counters FROM component_evidence_counter_sums GROUP BY product,component,bucket)`;
}
export function componentEvidenceSelect(source:'forge'|'workspace'|'product'){
  const components=source==='forge'?"'[\"pcr\",\"ce\",\"cvm\",\"pce\",\"plugin_architecture\",\"plugin_operations\",\"provider_process\"]'::jsonb":source==='workspace'?"'[\"pcr\",\"ce\",\"cvm\",\"plugin_operations\",\"provider_process\"]'::jsonb":"CASE WHEN $7::text='workspace' THEN '[\"pcr\",\"ce\",\"cvm\",\"plugin_operations\",\"provider_process\"]'::jsonb ELSE '[\"cvm\",\"plugin_operations\",\"provider_process\"]'::jsonb END";
  return `jsonb_build_object('schema','${componentEvidenceSchema}','components',${components},
  'events',(SELECT COALESCE(jsonb_agg(to_jsonb(r)-'counters' ORDER BY observed_at DESC,id DESC),'[]'::jsonb) FROM component_evidence_recent r),
  'metrics',(SELECT COALESCE(jsonb_agg(to_jsonb(b)||jsonb_build_object('operationCounters',c.counters) ORDER BY b.bucket,b.product,b.component),'[]'::jsonb) FROM component_evidence_buckets b JOIN component_evidence_counters c USING(product,component,bucket))) AS "componentEvidence"`;
}
