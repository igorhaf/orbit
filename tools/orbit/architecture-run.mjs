import {createRequire} from 'node:module';
import {safePath} from './shared.mjs';
import {runtimeEnvironment} from './plugin-state.mjs';
import {callForgeArchitecture} from './dsr-telemetry.mjs';
import {observationActor} from './architecture-observation.mjs';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const sha=/^[a-f0-9]{64}$/;
export function assertRunId(runId){if(typeof runId!=='string'||!uuid.test(runId))throw new Error('Identificador de execução inválido.');return runId.toLowerCase();}
export function verifyRunBinding(value,runId){
 if(value?.schemaVersion!==1||value.runtimeId!=='prod'||value.runId!==runId||value.status!=='success'||![value.cardId,value.projectId,value.contextManifestId].every(id=>typeof id==='string'&&uuid.test(id))||![value.contextManifestHash,value.dispatchDigest].every(hash=>typeof hash==='string'&&sha.test(hash))||!Number.isSafeInteger(value.cardRevision)||value.cardRevision<1||!Number.isSafeInteger(value.developmentFacetRevision)||value.developmentFacetRevision<1||!Number.isFinite(Date.parse(value.createdAt))||!Number.isFinite(Date.parse(value.finishedAt))||Date.parse(value.finishedAt)<Date.parse(value.createdAt)||!(value.executor==='plugin'?value.action==='execute':value.executor==='codex'&&['implement-feature','analyze','review-code'].includes(value.action))||value.fileScopeEvidenceHash!==null&&(typeof value.fileScopeEvidenceHash!=='string'||!sha.test(value.fileScopeEvidenceHash)))throw new Error('Vínculo de execução inválido no gateway.');
 return value;
}
export async function inspectArchitectureRun(context,runId,actor){
 runId=assertRunId(runId);const out=await callForgeArchitecture(context,'architecture_run_binding',{runId},actor);
 if(out.status!=='available'||out.receipt?.status!=='available')throw new Error(`Vínculo de execução indisponível: ${out.reason??'invalid-receipt'}`);
 return verifyRunBinding(out.receipt.binding,runId);
}
export async function linkArchitectureRun(context,runId,eventIds,actor){
 runId=assertRunId(runId);if(!Array.isArray(eventIds)||!eventIds.length||eventIds.length>32)throw new Error('Informe os eventos observados para vinculação.');
 const ids=eventIds.map(assertRunId);if(new Set(ids).size!==ids.length)throw new Error('Eventos duplicados.');
 const out=await callForgeArchitecture(context,'architecture_run_link',{runId,eventIds:ids},actor);
 if(out.status!=='available'||out.receipt?.status!=='linked')throw new Error(`Vinculação indisponível: ${out.reason??'invalid-receipt'}`);
 verifyRunBinding(out.receipt.binding,runId);
 verifyEventLinks(out.receipt.binding,ids,out.receipt.links);
 return out.receipt;
}
export async function execute(_command,args,context){
 const action=args[0],options={},events=[];
 if(!['inspect','link'].includes(action))throw new Error('Use architecture-run inspect ou link.');
 for(let i=1;i<args.length;i++){
  const key=args[i];
  if(key==='--assisted'&&action==='inspect'){options.assisted=true;continue;}
  if(key==='--actor-bootstrap'){options['actor-bootstrap']=true;continue;}
  if(!['--actor-email','--run-id','--event-id'].includes(key)||!args[i+1]||args[i+1].startsWith('--'))throw new Error('Argumento de vinculação inválido.');
  const value=args[++i];if(key==='--event-id')events.push(value);else options[key.slice(2)]=value;
 }
 const actor=observationActor(options);if(!actor)throw new Error('Informe um ator autorizado.');
 if(action==='inspect'){if(events.length)throw new Error('Eventos são aceitos apenas em link.');
  const binding=await inspectArchitectureRun(context,options['run-id'],actor);
  if(!options.assisted)return {ok:true,binding};
  if(binding.executor!=='codex')throw new Error('A auditoria assistida exige uma execução Codex.');
  return {ok:true,binding,assisted:await inspectAssisted(context,binding)};
 }
 return {ok:true,...await linkArchitectureRun(context,options['run-id'],events,actor)};
}

// A replay may reorder links, but must account for every requested event exactly once.
export function verifyEventLinks(binding, eventIds, links) {
 const pending = new Set(eventIds.map(assertRunId));
 if (!pending.size || pending.size !== eventIds.length || !Array.isArray(links) || links.length !== pending.size)
   throw new Error('Recibo de vinculação incompleto.');
 for (const link of links) {
   const time = typeof link?.observedAt === 'string' ? Date.parse(link.observedAt) : NaN;
   const relation = time < Date.parse(binding.createdAt) ? 'before'
     : time <= Date.parse(binding.finishedAt) ? 'during' : 'after';
   if (!pending.delete(assertRunId(link?.eventId)) || !Number.isFinite(time)
       || link.relation !== relation || typeof link.replayed !== 'boolean')
     throw new Error('Evento duplicado ou metadados de vínculo inconsistentes.');
 }
}

// The signed Forge/Workspace binding must be obtained before reading local receipts.
// Return fixed indicators only. A response emitted by MCP does not prove consumption.
async function inspectAssisted({root,config},binding){
 const runtime=config.runtimes.find(r=>r.id==='prod');
 const {Client}=createRequire(safePath(root,runtime.app+'/package.json'))('pg');
 const connectionString=runtimeEnvironment(root,runtime).DATABASE_URL;
 if(!connectionString)throw new Error('Banco do Workspace não configurado.');
 const client=new Client({connectionString,connectionTimeoutMillis:3000,statement_timeout:4000,application_name:'orbit-assisted-read-only'});
 try{
  await client.connect();
  await client.query('BEGIN READ ONLY');
  const {rows}=await client.query(`
    WITH matched AS (
      SELECT r.id,r.input,m.id AS manifest_id,m.manifest->'configuration' AS cfg,
        m.actor_id,m.card_id,m.project_id,m.card_revision,m.turn,m.fingerprint
      FROM card_runs r JOIN context_run_manifests m ON m.run_id=r.id
        AND m.card_id=r.card_id AND m.project_id=r.project_id AND m.actor_id=r.user_id
        AND m.card_revision=r.card_revision AND m.queue='card_runs' AND m.runtime_id='prod'
      WHERE r.id=$1 AND r.card_id=$2 AND r.project_id=$3 AND r.card_revision=$4
        AND r.executor='codex' AND r.action=$5 AND r.status='success'
        AND r.input#>>'{development_facet,revision}'=$6
        AND m.id=$7 AND m.integrity_hash=$8
        AND r.input->>'context_manifest_id'=m.id::text
        AND r.metadata#>>'{forge_remote,context_manifest_id}'=m.id::text
        AND r.metadata#>>'{forge_remote,context_manifest_hash}'=m.integrity_hash
        AND r.metadata#>>'{forge_remote,dispatch_digest}'=$9
        AND r.metadata#>>'{forge_remote,state}'='success'
    ), events AS (
      SELECT e.* FROM context_bridge_events e JOIN matched m
        ON e.run_id=m.id AND e.manifest_id=m.manifest_id AND e.turn=m.turn
        AND e.actor_id=m.actor_id AND e.card_id=m.card_id AND e.project_id=m.project_id
        AND e.card_revision=m.card_revision AND e.context_fingerprint=m.fingerprint
        AND e.queue='card_runs' AND e.runtime_id='prod'
    )
    SELECT COALESCE(input#>>'{execution_decision,principalAgent,strategy}' IN
      ('manual','deterministic','previous','default','semantic','fallback','pinned'),false) AS "agentRecorded",
      COALESCE(cfg#>>'{modelRouting,schemaVersion}'='1'
        AND cfg->'modelRouting'=input#>'{execution_decision,model,receipt}'
        AND cfg#>>'{modelRouting,selected}'=input->>'selected_model',false) AS "modelReceiptMatched",
      COALESCE(cfg#>>'{modelRouting,strategy}'='capacity_escalation',false) AS "escalationRecorded",
      COALESCE(cfg#>>'{tokenBudget,schemaVersion}'='1'
        AND jsonb_typeof(cfg#>'{tokenBudget,limits}')='object',false) AS "budgetRecorded",
      COALESCE(cfg#>>'{contextBridge,codexIntegration}'='stdio_peer_bound',false) AS "mcpConfigured",
      (SELECT count(DISTINCT (e.bridge_id,e.request_id))::int FROM events e
        WHERE e.phase='response_emitted' AND e.status='ok' AND e.response_hash IS NOT NULL
        AND EXISTS(SELECT 1 FROM events a WHERE a.phase='authorized' AND a.status='authorized'
          AND a.bridge_id=e.bridge_id AND a.request_id=e.request_id AND a.capability=e.capability
          AND a.event_sequence<e.event_sequence)) AS "authorizedResponses",
      (SELECT count(*)::int FROM events WHERE phase='delivery_unverified') AS "unverifiedDeliveries"
    FROM matched`,[binding.runId,binding.cardId,binding.projectId,binding.cardRevision,binding.action,
      String(binding.developmentFacetRevision),binding.contextManifestId,binding.contextManifestHash,binding.dispatchDigest]);
  if(rows.length!==1)throw new Error();
  return rows[0];
 }catch{throw new Error('Recibos assistidos indisponíveis ou divergentes no Workspace.');}
 finally{await client.end();}
}
