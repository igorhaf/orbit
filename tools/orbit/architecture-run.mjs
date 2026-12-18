import {callForgeArchitecture} from './dsr-telemetry.mjs';
import {observationActor} from './architecture-observation.mjs';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const sha=/^[a-f0-9]{64}$/;
export function assertRunId(runId){if(typeof runId!=='string'||!uuid.test(runId))throw new Error('Identificador de execução inválido.');return runId.toLowerCase();}
export function verifyRunBinding(value,runId){
 if(value?.schemaVersion!==1||value.runtimeId!=='prod'||value.runId!==runId||value.status!=='success'||![value.cardId,value.projectId,value.contextManifestId].every(id=>typeof id==='string'&&uuid.test(id))||![value.contextManifestHash,value.dispatchDigest].every(hash=>typeof hash==='string'&&sha.test(hash))||!Number.isSafeInteger(value.cardRevision)||value.cardRevision<1||!Number.isSafeInteger(value.developmentFacetRevision)||value.developmentFacetRevision<1||!Number.isFinite(Date.parse(value.createdAt))||!Number.isFinite(Date.parse(value.finishedAt))||Date.parse(value.finishedAt)<Date.parse(value.createdAt)||!['codex','plugin'].includes(value.executor)||!['implement-feature','execute'].includes(value.action)||value.fileScopeEvidenceHash!==null&&(typeof value.fileScopeEvidenceHash!=='string'||!sha.test(value.fileScopeEvidenceHash)))throw new Error('Vínculo de execução inválido no gateway.');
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
 if(!Array.isArray(out.receipt.links)||out.receipt.links.length!==ids.length||out.receipt.links.some(link=>!ids.includes(link.eventId)))throw new Error('Recibo de vinculação incompleto.');
 return out.receipt;
}
export async function execute(_command,args,context){
 const action=args[0],options={},events=[];
 if(!['inspect','link'].includes(action))throw new Error('Use architecture-run inspect ou link.');
 for(let i=1;i<args.length;i++){
  const key=args[i];if(key==='--actor-bootstrap'){options['actor-bootstrap']=true;continue;}
  if(!['--actor-email','--run-id','--event-id'].includes(key)||!args[i+1]||args[i+1].startsWith('--'))throw new Error('Argumento de vinculação inválido.');
  const value=args[++i];if(key==='--event-id')events.push(value);else options[key.slice(2)]=value;
 }
 const actor=observationActor(options);if(!actor)throw new Error('Informe um ator autorizado.');
 if(action==='inspect'){if(events.length)throw new Error('Eventos são aceitos apenas em link.');return {ok:true,binding:await inspectArchitectureRun(context,options['run-id'],actor)};}
 return {ok:true,...await linkArchitectureRun(context,options['run-id'],events,actor)};
}
