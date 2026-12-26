import {randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {operationResources} from './architecture-observation.mjs';
import {globalProjection} from './global-reconciliation.mjs';
import {digest} from './ucs-contract.mjs';
import {check,pin} from './feature-plan.mjs';

const label=value=>typeof value==='string'&&/^[a-z0-9][a-z0-9_.-]{0,81}$/i.test(value);
const oid=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
const counter=value=>Number.isSafeInteger(value)&&value>=0;
const operations={
  registered:['workspace_cards','recordChange','Card e revisão registrados no ledger'],
  baseline:['git','resolveBaseline','Origem validada nos dois destinos de ensaio'],
  leased:['orchestrator','executionCheckpoints','Permissão temporária de execução recebida'],
  preparing:['ce','prepare','Contrato fixado no checkpoint'],
  'context-resolved':['cc','deliverFromLedger','Contexto entregue por manifesto'],
  routed:['router','local-validation','Rota de validação local registrada'],
  queued:['orchestrator','queue','Referência da fila registrada'],
  running:['forge','checkout','Execução iniciada no checkout privado'],
  qualified:['validation','qualifyDevelopment','Candidato e verificações locais materializados'],
  validating:['gate','checkpoint','Checkpoint de validação registrado'],
  reconciling:['global_gate','reconcile','Composição global conciliada'],
  restored:['controlled_recovery','deploy','Falha induzida e restauração confirmada'],
  recovered:['controlled_recovery','recover','Interrupção conciliada. Saúde e idempotência verificadas'],
  aligned:['git','syncDevelopment','Base do grupo ocioso atualizada. Checkout ativo preservado'],
  homolog:['global_gate','globalEvent','Saúde de homologação conferida em DEV'],
  replica:['global_gate','globalEvent','Réplica de ensaio conciliada com a nova base'],
  projected:['core_events','reconcileEvent','Prova e projeções reconciliadas'],
  'next-context':['cc','deliverFromLedger','Contexto entregue para o próximo Card'],
  completed:['orchestrator','executionCheckpoints','Aceite de laboratório confirmado']
};

function gateSummary(row){
  check(row?.schema==='orbit.grg-event/1'&&['homolog','replica'].includes(row.stage)&&
    Array.isArray(row.components)&&row.components.length>0&&row.components.length<=64&&
    pin(row.referenceHash)&&pin(row.matrixHash)&&pin(row.baseline)&&pin(row.gateHash)&&oid(row.versions?.candidate)&&
    (oid(row.versions.dev)||pin(row.versions.dev))&&counter(row.at)&&counter(row.durationMs)&&label(row.gate),'invalid-gate-event');
  const projection=globalProjection([row],row.at);
  const parts=row.components.map(item=>{
    check(label(item.id)&&label(item.version)&&oid(item.commit)&&pin(item.proof)&&pin(item.artifact)&&
      ['reuse','revalidate'].includes(item.action)&&item.dependencies.every(label)&&item.invalidatedBy.every(label)&&
      typeof item.tag==='string'&&/^[a-z0-9_.\/-]{1,120}$/i.test(item.tag),'invalid-release-entry');
    return {id:item.id,commit:item.commit,version:item.version,tag:item.tag,artifact:item.artifact,proof:item.proof,
      dependencies:item.dependencies,action:item.action,causes:item.invalidatedBy};
  });
  const selected=action=>parts.filter(item=>item.action===action).map(item=>item.id);
  check(new Set(parts.map(item=>item.id)).size===parts.length&&
    digest(selected('revalidate'))===digest(projection.revalidated)&&digest(selected('reuse'))===digest(projection.reused),
    'gate-membership-drift');
  // Durations and process counters from G12 are cumulative and overlap.
  const measured=projection.measured;
  return {stage:row.stage,gate:projection.gate,baseline:row.baseline,parent:row.versions.dev,
    reference:row.referenceHash,components:parts,tagged:row.versions.candidate,approval:row.gateHash,matrix:row.matrixHash,
    at:row.at,revalidated:projection.revalidated,reused:projection.reused,elapsed:row.durationMs,
    cpuMicros:counter(measured?.cpuMicros)?measured.cpuMicros:null,
    calls:counter(measured?.calls)?measured.calls:null,tokens:counter(measured?.tokens)?measured.tokens:null,
    source:'G12 · contadores HTTP e Undici na decisão síncrona · DEV'};
}
export function deliveryState({time,last,failed=false,live=false,threshold=60000}){
  if(failed)return 'interrompido';
  if(!last||!Number.isFinite(time)||last.received>time||last.at>last.received)return 'desconhecido';
  if(time-last.received>threshold||last.received-last.at>threshold)return 'atrasado';
  return live?'coletando':'registrado';
}
export function replay(events,cursor=0){
  let previous=null;
  for(const [index,event] of events.entries()){
    const {hash,...payload}=event;
    check(payload.sequence===index+1&&payload.previous===previous&&digest(payload)===hash&&
      (!index||event.execution===events[0].execution&&event.scope===events[0].scope&&
        event.input===events[index-1].output),'event-gap');
    previous=hash;
  }
  check(counter(cursor)&&cursor<=events.length,'invalid-cursor');
  return events.slice(0,cursor||events.length);
}
const sum=(events,get)=>events.length&&events.every(row=>Number.isFinite(get(row)))?
  events.reduce((total,row)=>total+get(row),0):null;
export function summarizeExecution(events){
  const groups=new Map();
  for(const row of events){
    const id=digest([row.project,row.stage,row.repository,row.actor,row.card,row.model,row.provider]);
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(row);
  }
  return [...groups].map(([id,items])=>{
    const first=items[0],last=items.at(-1);
    return {id,project:first.project,stage:first.stage,card:first.card,agent:first.actor,model:first.model,provider:first.provider,
      count:items.length,failures:items.filter(row=>row.status==='restored'||row.status==='failed').length,
      retries:new Set(items.filter(row=>row.attempt>1).map(row=>row.attempt)).size,wallMs:sum(items,row=>row.durationMs),
      tokens:sum(items,row=>row.usage?.kind==='measured'?row.usage.tokens:null),
      forecast:sum(items,row=>row.usage?.kind==='estimated'?row.usage.tokens:null),
      cost:sum(items,row=>row.usage?.kind==='measured'?row.usage.cost:null),quota:last.usage?.quota??null,
      deterministic:items.filter(row=>row.mode==='deterministic').length,
      inference:items.filter(row=>row.mode==='inference').length,unknown:items.filter(row=>row.mode==='unknown').length,
      hit:items.find(row=>row.phase==='next-context')?.count??null,avoided:null};
  });
}

// Single private host stream, bounded by complete runs. Event fields are
// selected here, never by the web form. No executable command is stored.
export function executionFeed({audience,allow,limit=6,ttl=3600000,now=Date.now}){
  check(audience?.actor&&pin(audience.acl)&&counter(limit)&&limit>0&&limit<=30&&counter(ttl)&&ttl>0&&
    typeof allow==='function','monitor-context-required');
  const binding=structuredClone(audience);
  const runs=new Map();

  function prune(){
    for(const [id,session] of runs)if(!session.live&&now()-session.last>ttl)runs.delete(id);
    while(runs.size>limit){
      const victim=[...runs.values()].find(row=>!row.live);
      if(!victim)break;
      runs.delete(victim.execution);
    }
  }
  function permitted(operation,session){
    return digest(audience)===digest(binding)&&allow({operation,actor:binding.actor,scope:session.scope,
      project:session.project,workspace:session.workspace,card:session.card,execution:session.execution})===true;
  }
  function start({execution,card,project,workspace,scope,revision,code}){
    check([project,workspace,execution,card].every(label)&&pin(scope)&&oid(code)&&counter(revision)&&revision>0,
      'invalid-monitor-scope');
    prune();
    const session={execution,project,workspace,card,scope,stage:'dev',repository:'orbit',revision,
      live:true,fault:false,last:now(),rows:[]};
    check(!runs.has(execution)&&![...runs.values()].some(row=>row.live)&&permitted('collect',session),'invalid-execution');
    runs.set(execution,session);
    prune();
    let previous=null,incoming=null,attempt=null,current=code;
    let begun=performance.now(),resources=process.resourceUsage();
    return (phase,output,detail={})=>{
      try{
        check(permitted('collect',session)&&session.live&&Object.hasOwn(operations,phase)&&pin(output)&&
          session.rows.length<160,'invalid-operation');
        const [node,tool,message]=operations[phase];
        const done=performance.now(),after=process.resourceUsage();
        const {cpu,additional}=operationResources({start:resources,end:after,platform:process.platform});
        const receipt=detail.gate?gateSummary(detail.gate):null;
        if(receipt)check(receipt.stage===phase&&receipt.tagged===current,'gate-version-mismatch');
        if(detail.commit){check(oid(detail.commit),'missing-runtime-release');current=detail.commit;}
        if(detail.attempt!=null){check(counter(detail.attempt)&&detail.attempt>0,'invalid-attempt');attempt=detail.attempt;}
        const time=receipt?.at??now();
        const event={schema:'orbit.oam-checkpoint/1',eventId:randomUUID(),execution,card,project,workspace,scope,revision,
          stage:'dev',repository:'orbit',phase,node,tool,message,sequence:session.rows.length+1,previous,at:time,received:now(),
          attempt,version:current,input:incoming,output,count:counter(detail.count)?detail.count:null,
          cause:phase==='restored'&&['migration','cutover','smoke'].includes(detail.cause)?detail.cause:null,
          durationMs:Math.round((done-begun)*1000)/1000,counters:{...cpu,...additional},
          status:phase==='restored'?'restored':phase==='running'?'running':phase==='completed'?'completed':'recorded',
          actor:'fixture-author',provider:null,model:null,effort:null,usage:null,escalation:null,
          mode:phase==='routed'?'deterministic':'unknown',source:'DEV · rehearsal · checkpoint e recibos locais',gate:receipt};
        session.rows.push({...event,hash:digest(event)});
        session.last=event.received;
        incoming=output;
        previous=session.rows.at(-1).hash;
        begun=done;
        resources=after;
        if(phase==='completed')session.live=false;
      }catch{

        session.fault=true;
        if(phase==='completed')session.live=false;
      }
    };
  }
  function protect(id,operation){
    prune();
    const state=runs.get(id);
    check(state&&permitted(operation,state),'monitor-forbidden');
    return state;
  }
  function list(){
    prune();
    return [...runs.values()].filter(row=>row.rows.length&&permitted('read',row)).map(row=>({id:row.execution,project:row.project,stage:row.stage,
      card:row.card,rev:row.revision,last:row.last,live:row.live,size:row.rows.length}));
  }
  function read(id,{after=0,previous=null,until=0,action='read'}={}){
    check(['read','compare','export','control'].includes(action),'invalid-action');
    const state=protect(id,action);
    const selected=replay(state.rows,until);
    const mismatch=after>selected.length||!counter(after)||after>0&&selected[after-1].hash!==previous;
    const reset=state.fault||mismatch;
    const events=selected.slice(reset?0:after);
    const last=selected.at(-1),time=now();
    const health=deliveryState({time,last:state.rows.at(-1),failed:state.fault,live:state.live});
    check(permitted(action,state),'monitor-forbidden');
    return structuredClone({id,events,health,live:state.live,failure:state.fault,
      at:time,head:state.rows.length,reset,cursor:selected.length,previous:last?.hash??null,
      last:state.last,lagMs:time>=state.last?time-state.last:null,summary:summarizeExecution(selected),
      count:state.rows.length,errors:state.fault?1:0});
  }
  function interrupt(){
    for(const session of runs.values())if(session.live){session.fault=true;session.live=false;}
  }
  return Object.freeze({monitor:Object.freeze({start}),list,read,interrupt});
}

const amount=charge=>charge&&label(charge.currency)&&Number.isFinite(charge.amount)&&charge.amount>=0?
  {amount:charge.amount,currency:charge.currency}:null;

// G21 performs the actual ACL, settlement and withdrawal checks. The caller
// binds the journal once per authenticated request. Only numeric facts, public
// names and object references may cross this boundary.
export function evaluationRows({registry,execution,card,project,revision,permit}){
  check(permit({execution,card,project,revision})===true,'evaluation-forbidden');
  const record=registry.read(execution);
  const {work,attempts}=record.run;
  check(work.card===card&&work.execution===execution&&work.project===project&&work.revision===revision&&
    pin(record.receipt)&&pin(record.revision),'different-evaluation-scope');
  const items=attempts.map((attempt,index)=>{
    const {usage,economic,model}=attempt;
    const tokens=Object.fromEntries(['input','output','total','cache','uncached'].map(name=>
      [name,counter(usage[name])?usage[name]:null]));
    const times=Object.fromEntries(['prepare','authorize','inference','validation','total'].map(name=>
      [name,Number.isFinite(attempt.timing[name])&&attempt.timing[name]>=0?attempt.timing[name]:null]));
    const measured=economic.quota;
    const money={estimated:amount(economic.estimated),calculated:amount(economic.calculated),actual:amount(economic.actual)};
    const observed=typeof attempt.actualVersion==='string';
    return {execution,card,project,revision,attempt:index+1,layer:work.layer,agent:work.agent,provider:model.provider,
      mode:record.run.ai?'inference':'deterministic',requested:model.model,model:observed?attempt.actualVersion:null,
      effort:attempt.actualEffort??null,requestedEffort:model.requestedEffort,tokens,times,money,
      quota:measured&&label(measured.unit)&&Number.isFinite(measured.used)?{unit:measured.unit,used:measured.used}:null,
      providerReceipt:attempt.observed,context:attempt.context,receipt:record.receipt,review:record.revision,
      usageSource:usage.source??null,escalated:attempt.escalated,retry:attempt.retry,cause:attempt.outcome.failure,
      handoff:attempt.transferred,decision:attempt.decision?digest(attempt.decision):null,
      avoidedInference:null,confidence:record.quality?.verified??null};
  });
  check(permit({execution,card,project,revision})===true,'evaluation-forbidden');
  return structuredClone(items);
}
