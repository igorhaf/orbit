import {architectureProjection} from './host-sources.mjs';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const path='/internal/workspace/codex';
const audience='orbit-forge-codex';
const products=['forge','workspaceNative','rumoNative','gastroNative'];
const hoursAllowed=new Set([1,24,168,720]);

function parse(args){
  if(args[0]!=='verify')throw new Error('Uso: observability verify --actor-email <email>|--actor-bootstrap [--hours 1|24|168|720]');
  const options={hours:24,actorEmail:null,actorBootstrap:false};
  for(let i=1;i<args.length;i++){
    const value=args[i];
    if(value==='--actor-email'&&args[i+1])options.actorEmail=args[++i];
    else if(value==='--actor-bootstrap')options.actorBootstrap=true;
    else if(value==='--hours'&&args[i+1])options.hours=Number(args[++i]);
    else throw new Error(`Opção inválida: ${value}`);
  }
  if(!hoursAllowed.has(options.hours)||Boolean(options.actorEmail)===options.actorBootstrap)throw new Error('Informe um único ator e uma janela válida.');
  return options;
}

function gatewayOrigin(raw,allowLoopback){
  const origin=new URL(raw);
  const local=origin.protocol==='http:'&&['127.0.0.1','[::1]'].includes(origin.hostname);
  if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||
    (origin.protocol!=='https:'&&!(allowLoopback&&local)))throw new Error('Origem privada do Forge inválida.');
  return origin;
}

export function signedRequest(origin,secret,payload,allowLoopback){
  if(typeof secret!=='string'||secret.length<32)throw new Error('Chave de serviço indisponível.');
  const url=new URL(path,gatewayOrigin(origin,allowLoopback));
  const body=JSON.stringify(payload),expires=String(Date.now()+20_000),nonce=randomUUID(),requestId=randomUUID();
  const digest=createHash('sha256').update(body).digest('hex');
  const signature=createHmac('sha256',secret).update(['orbit-service-v1','POST',path,audience,expires,nonce,requestId,digest].join('\n')).digest('hex');
  return new Request(url,{method:'POST',body,redirect:'error',signal:AbortSignal.timeout(15_000),headers:{
    'content-type':'application/json','x-orbit-audience':audience,'x-orbit-expires':expires,
    'x-orbit-nonce':nonce,'x-orbit-request-id':requestId,'x-orbit-signature':signature,
  }});
}

export function normalizeSourceReadObservation(row){
  if(!row||!['received','unavailable','refused'].includes(row.status)||!Number.isSafeInteger(row.elapsedMs)||row.elapsedMs<0||row.elapsedMs>1_000_000_000)return null;
  return {elapsedMs:row.elapsedMs,status:row.status,...(row.status==='refused'&&[400,401,403,404,409,429].includes(row.serviceStatus)?{serviceStatus:row.serviceStatus}:{})};
}

export function summarize(value,hours,registeredEdges){
  if(!value||typeof value!=='object'||value.schema!=='orbit-observability/1'||
    !['available','partial','unavailable'].includes(value.status)||!Array.isArray(value.events)||!Array.isArray(value.metrics)||
    !Number.isSafeInteger(value.sampleLimit)||value.sampleLimit<1||value.sampleLimit>100||value.events.length>value.sampleLimit||
    value.metrics.some(row=>!row||!Number.isSafeInteger(row.events)||row.events<0))throw new Error('Resposta OAM inválida.');
  const safeStatus=status=>['available','unavailable'].includes(status)?status:'missing';
  const sourceStatus=Object.fromEntries(products.map(product=>[product,safeStatus(value.sourceStatus?.[product])]));
  const metricSourceStatus=Object.fromEntries(products.map(product=>[product,safeStatus(value.metricSourceStatus?.[product])]));
  const metricEvents=value.metrics.reduce((total,row)=>total+(Number.isSafeInteger(row?.events)&&row.events>=0?row.events:0),0);
  const connectionSourceStatus=Object.fromEntries(products.map(product=>[product,safeStatus(value.connectionSourceStatus?.[product])]));
  const coverage=value.connectionCoverage??[],connections=value.connections??[];
  const validCount=n=>Number.isSafeInteger(n)&&n>=0;
  if(!Array.isArray(coverage)||new Set(coverage).size!==coverage.length||coverage.some(id=>typeof id!=='string'||!/^[-a-z0-9_]+>[-a-z0-9_]+$/.test(id)||registeredEdges&&!registeredEdges.has(id))||!Array.isArray(connections))throw new Error('Cobertura de conexões OAM inválida.');
  const allowedProducts=new Set(['forge','workspace','rumo','gastro-oceanica']),seen=new Set(),summaries=new Map();
  for(const row of connections){
    if(!row||!allowedProducts.has(row.product)||!coverage.includes(row.edge)||!Number.isFinite(Date.parse(row.bucket))||!validCount(row.operations)||row.operations===0||!validCount(row.knownBytes)||row.knownBytes>row.operations||!validCount(row.knownItems)||row.knownItems>row.operations||(row.knownBytes===0?row.bytes!==null:!validCount(row.bytes))||(row.knownItems===0?row.items!==null:!validCount(row.items)))throw new Error('Métrica de conexão OAM inválida.');
    const key=`${row.product}:${row.edge}`,bucketKey=key+':'+new Date(row.bucket).toISOString();
    if(seen.has(bucketKey))throw new Error('Métrica de conexão OAM duplicada.');seen.add(bucketKey);
    const entry=summaries.get(key)??{product:row.product,edge:row.edge,operations:0,knownBytes:0,bytes:null,knownItems:0,items:null};
    entry.operations+=row.operations;entry.knownBytes+=row.knownBytes;entry.knownItems+=row.knownItems;
    if(row.bytes!==null)entry.bytes=(entry.bytes??0)+row.bytes;if(row.items!==null)entry.items=(entry.items??0)+row.items;
    summaries.set(key,entry);
  }
  const components=new Map();
  for(const row of value.metrics){
    if(row.product===undefined&&row.component===undefined)continue; // compatibility with old aggregate-only responses
    if(!allowedProducts.has(row.product)||typeof row.component!=='string'||!/^[a-z0-9_-]{1,80}$/.test(row.component)||!validCount(row.failures)||row.failures>row.events||!validCount(row.knownDurations)||row.knownDurations>row.events||(row.averageDurationMs!==null&&!validCount(row.averageDurationMs)))throw new Error('Métrica de componente OAM inválida.');
    const key=row.product+':'+row.component;
    const entry=components.get(key)??{product:row.product,component:row.component,buckets:0,events:0,failures:0,knownDurations:0,durationTotal:0};
    entry.buckets++;entry.events+=row.events;entry.failures+=row.failures;entry.knownDurations+=row.knownDurations;entry.durationTotal+=(row.averageDurationMs??0)*row.knownDurations;
    components.set(key,entry);
  }
  const componentObservations=[...components.values()].map(({durationTotal,...entry})=>({...entry,averageDurationMs:entry.knownDurations?Math.round(durationTotal/entry.knownDurations):null}));
  const resourceObservations=[];
  for(const product of allowedProducts){
    const history=value.runtimeHistory?.[product],sample=value.runtimeResources?.[product];
    const unavailable={product,historyStatus:'unavailable',samples:0,knownIoIntervals:0,readBytes:null,writeBytes:null,databaseCacheAvailable:false,processIoAvailable:false};
    if(!history){resourceObservations.push(unavailable);continue;}
    if(history.sampleMinutes!==5||history.retentionDays!==30||!Array.isArray(history.buckets)||history.buckets.length>32)throw new Error('Histórico de recursos OAM inválido.');
    const seenBuckets=new Set();let samples=0,knownIoIntervals=0,readBytes=null,writeBytes=null;
    for(const row of history.buckets){
      if(!row||!Number.isFinite(Date.parse(row.bucket))||seenBuckets.has(row.bucket)||!validCount(row.samples)||row.samples===0||!validCount(row.averageRssBytes)||!validCount(row.knownCpuIntervals)||row.knownCpuIntervals>row.samples||!validCount(row.knownIoIntervals)||row.knownIoIntervals>row.samples||(row.knownCpuIntervals===0?row.cpuMicros!==null:!validCount(row.cpuMicros))||(row.knownIoIntervals===0?row.readBytes!==null||row.writeBytes!==null:!validCount(row.readBytes)||!validCount(row.writeBytes)))throw new Error('Amostra de recursos OAM inválida.');
      seenBuckets.add(row.bucket);samples+=row.samples;knownIoIntervals+=row.knownIoIntervals;
      if(row.readBytes!==null){readBytes=(readBytes??0)+row.readBytes;writeBytes=(writeBytes??0)+row.writeBytes;}
    }
    const cache=history.databaseCache,io=sample?.io;
    if(cache&&(cache.source!=='pg_stat_database'||!validCount(cache.blocksRead)||!validCount(cache.blocksHit)||!Number.isFinite(Date.parse(cache.observedAt))||cache.statsReset!==null&&!Number.isFinite(Date.parse(cache.statsReset))))throw new Error('Métrica de cache OAM inválida.');
    if(io&&(io.source!=='linux-proc-self-io'||!['readBytes','writeBytes','logicalReadBytes','logicalWriteBytes'].every(key=>validCount(io[key]))))throw new Error('Métrica de I/O OAM inválida.');
    resourceObservations.push({product,historyStatus:samples?'available':'empty',samples,knownIoIntervals,readBytes,writeBytes,databaseCacheAvailable:Boolean(cache),processIoAvailable:Boolean(io)});
  }
  const resourceHistoryComplete=resourceObservations.every(row=>row.historyStatus==='available'&&row.databaseCacheAvailable&&row.processIoAvailable);
  const connectionsVerifiable=Array.isArray(value.connections)&&coverage.length>0&&Object.values(connectionSourceStatus).every(status=>status==='available');
  const sourceReadObservations={};
  for(const product of allowedProducts){
    const row=normalizeSourceReadObservation(value.sourceReadObservations?.[product]);
    if(row)sourceReadObservations[product]=row;
  }
  const ok=value.status==='available'&&Object.values(sourceStatus).every(status=>status==='available')&&Object.values(metricSourceStatus).every(status=>status==='available')&&connectionsVerifiable;
  return {ok,operation:'observability-verify',verifiedAt:new Date().toISOString(),hours,status:value.status,
    sourceStatus,metricSourceStatus,sourceReadObservations,sampleEvents:value.events.length,sampleLimit:value.sampleLimit,
    metricBuckets:value.metrics.length,metricEvents,connectionSourceStatus,instrumentedConnections:coverage.length,observedConnections:new Set(connections.map(row=>row.edge)).size,connectionBuckets:connections.length,connectionCoverage:coverage,connections:[...summaries.values()],componentObservations,resourceObservations,resourceHistoryComplete,countsAre:'events-in-window-not-unique-operations'};
}

export async function execute(_command,args,{root}){
  const options=parse(args);
  const workspaceApi=resolve(root,'workspace/app/apps/api');
  const require=createRequire(resolve(workspaceApi,'package.json'));
  const env=require('dotenv').parse(readFileSync(resolve(workspaceApi,'.env')));
  const actorEmail=options.actorBootstrap?env.ORBIT_BOOTSTRAP_ROOT_EMAIL:options.actorEmail;
  if(typeof actorEmail!=='string'||actorEmail.length>320||!/^\S+@\S+\.\S+$/.test(actorEmail))throw new Error('Ator inválido.');
  const origin=env.ORBIT_FORGE_CODEX_ORIGIN||process.env.ORBIT_FORGE_CODEX_ORIGIN||'';
  const secret=env.ORBIT_FORGE_CODEX_SECRET||process.env.ORBIT_FORGE_CODEX_SECRET||'';
  const allowLoopback=env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP==='1';
  let response;
  try{response=await fetch(signedRequest(origin,secret,{operation:'observability_snapshot',actorEmail,hours:options.hours},allowLoopback));}
  catch{return {ok:false,operation:'observability-verify',hours:options.hours,error:'gateway-unreachable'}}
  if(!response.ok){await response.body?.cancel().catch(()=>{});return {ok:false,operation:'observability-verify',hours:options.hours,error:`gateway-http-${response.status}`}}
  let value;
  try{value=await response.json()}catch{return {ok:false,operation:'observability-verify',hours:options.hours,error:'invalid-json'}}
  const registry=JSON.parse(readFileSync(resolve(root,architectureProjection),'utf8'));
  const registeredEdges=new Set(registry.relations.map(relation=>relation.id));
  const summary=summarize(value,options.hours,registeredEdges);
  const observedComponents=new Set(summary.componentObservations.filter(row=>row.events>0).map(row=>row.component));
  const mapped=registry.nodes.filter(node=>node.instrumentation.components.length>0);
  return {...summary,registryCoverage:{nodes:registry.nodes.length,nodesWithDeclaredEventBindings:mapped.length,
    nodesWithObservedBoundEvents:mapped.filter(node=>node.instrumentation.components.some(component=>observedComponents.has(component))).length,
    relations:registeredEdges.size,relationsWithInstrumentedReceipts:summary.instrumentedConnections,relationsWithObservedReceipts:summary.observedConnections}};
}
