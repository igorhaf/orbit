import {discoverModels} from './dmr-sources.mjs';
import {ProviderFault,modelId} from './acm-adapters.mjs';

const id=/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,95}$/;
const classes=new Set(['public','internal','restricted']);
const observable=new Set(['authentication-required','denied','not-authorized','rate-limited','unavailable',
  'invalid-request','provider-error','unsupported','incomplete','invalid-provider-response','response-limit','billing-unverified','canceled','stale-connection','connection-revoked']);
const rate=(code,ms)=>['rate-limited','unavailable','timeout'].includes(code)?ms??15000:0;
const iso=at=>new Date(at).toISOString();
const deny=code=>{throw new ProviderFault(code);};

function fieldList(value,valid,max=96){
  return Array.isArray(value)&&value.length>0&&value.length<=max&&value.every(valid)&&new Set(value).size===value.length;
}
function identified(value){return typeof value==='string'&&id.test(value);}
function scopeOf(value){
  const fields=['runtimeId','productId','projectId','workspaceId','actorId'];
  if(fields.some(field=>!identified(value?.[field])))deny('scope-denied');
  return Object.fromEntries(fields.map(field=>[field,value[field]]));
}
const sameScope=(left,right)=>Object.keys(left).every(key=>left[key]===right[key]);

// CONTROL supplies the trusted policy and already-scoped credential port.
// Preview clients must supply fixture adapters and fixture credentials.
export function connectivityManager({mode,adapters,vault,authorize,clock=Date.now,timeoutMs=10000,ttlMs=60000,observe,store}){
  if(!['dev','homolog','prod','laboratory'].includes(mode)||typeof authorize!=='function'||
    !Number.isInteger(timeoutMs)||timeoutMs<10||timeoutMs>600000||
    !Number.isInteger(ttlMs)||ttlMs<1000||ttlMs>600000||
    (mode==='prod'&&(!store||typeof store.read!=='function'||typeof store.write!=='function')))
    throw new Error('Invalid ACM host policy');
  const ports=new Map();
  for(const adapter of adapters){
    if(!identified(adapter.transport)||ports.has(adapter.transport))throw new Error('Invalid ACM adapter catalog');
    ports.set(adapter.transport,Object.freeze({...adapter,capabilities:Object.freeze({...adapter.capabilities})}));
  }
  const rows=new Map(),inFlight=new Map();

  function authorized(operation,principal,row,extra={}){
    if(authorize({mode,operation,principal,connection:row?view(row):null,...extra})!==true)deny('denied');
  }
  function mutable(operation,principal,row,extra={}){
    if(!['prod','laboratory'].includes(mode))deny('read-only-preview');
    authorized(operation,principal,row,extra);
  }
  function view(row){
    const now=clock(),fact=row.observation;
    return {id:row.id,provider:row.adapter.provider,connectionVersion:row.version,transport:row.adapter.transport,
      auth:row.adapter.auth,billing:row.adapter.billing,scope:{...row.scope},
      available:row.revoked?'revoked':row.openUntil>now?'circuit-open':fact&&fact.expires>now?fact.status:'unknown',
      profile:row.models.map(model=>{
        const modelFact=row.modelFacts.get(model);
        const fresh=!row.revoked&&modelFact&&modelFact.expires>now;
        return {model,access:fresh?modelFact.access:'unknown',confidence:fresh?'observed':'unknown',
          observedAt:modelFact?iso(modelFact.at):null,expiresAt:modelFact?iso(modelFact.expires):null,
          origin:row.adapter.version,capabilities:{...row.adapter.capabilities},dataPolicy:[...row.dataClasses],
          health:fresh?modelFact.status:'unknown',latencyMs:fresh?modelFact.durationMs:null,
          contextWindow:null,modalities:['text'],limits:fresh&&modelFact.retryAfterMs!==null?
            {retryAfterMs:modelFact.retryAfterMs}:null};
      })};
  }
  function get(connectionId){
    const resident=rows.get(connectionId);
    if(!store)return resident;
    const saved=store.read(connectionId);
    if(!saved)return undefined;
    if(resident?.version===saved.version)return resident;
    const adapter=ports.get(saved.transport);
    if(!adapter||mode==='prod'&&adapter.simulated)deny('connection-unavailable');
    const row={...saved,adapter,observation:null,modelFacts:new Map(),openUntil:0};
    rows.set(connectionId,row);
    return row;
  }
  function lookup(connectionId){
    const row=get(connectionId);
    if(!row)deny('unknown-connection');
    return row;
  }
  function persist(row,previous){
    const {id,scope,reference,version,models,purposes,dataClasses,efforts,revoked}=row;
    store?.write({id,scope,reference,version,models,purposes,dataClasses,efforts,revoked,
      transport:row.adapter.transport},previous);
    rows.set(id,row);
  }
  function admitted(principal,row,request,operation='execute'){
    const live=get(row.id);
    if(live?.revoked)deny('connection-revoked');
    if(!live||row.version!==live.version)deny('stale-connection');
    if(row.openUntil>clock())deny('circuit-open');
    if(request.provider!==row.adapter.provider||request.billing!==row.adapter.billing||!sameScope(row.scope,scopeOf(request.scope)))
      deny('scope-denied');
    if(!row.models.includes(request.model)||!row.purposes.includes(request.purpose)||
      !row.dataClasses.includes(request.dataClass))deny('policy-denied');
    if(request.effort&&!row.efforts.includes(request.effort))deny('unsupported');
    if(row.adapter.billing==='usage'&&request.paid!==true)deny('paid-denied');
    if(row.adapter.capabilities.outputLimit!=='supported'&&request.allowNativeOutputLimit!==true)deny('unsupported');
    mutable(operation,principal,row,{request:{model:request.model,purpose:request.purpose,effort:request.effort,
      dataClass:request.dataClass,paid:request.paid===true,maxOutputTokens:request.maxOutputTokens,
      allowNativeOutputLimit:request.allowNativeOutputLimit===true}});
  }
  function note(row,model,status,access,retryAfterMs,durationMs){
    const at=clock();
    row.observation={at,expires:at+ttlMs,model,status,access,retryAfterMs,durationMs:Math.max(0,durationMs)};
    row.modelFacts.set(model,row.observation);
    if(observe){
      const event={connectionId:row.id,transport:row.adapter.transport,model,status,durationMs,at:iso(at)};
      try{Promise.resolve(observe(event)).catch(()=>{});}catch{/* Observability has no provider authority. */}
    }
  }
  async function run(principal,row,operation,request,onText){
    if(inFlight.has(row.id))deny('connection-busy');
    const controller=new AbortController(),started=clock();
    let deadline=false;
    const deadlineMs=request.timeoutMs==null?timeoutMs:Math.min(request.timeoutMs,timeoutMs);
    const timeout=setTimeout(()=>{deadline=true;controller.abort();},deadlineMs);
    const token={controller,principal,operation};
    inFlight.set(row.id,token);
    const signal=controller.signal;
    const abort=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new ProviderFault(deadline?'timeout':'canceled')),{once:true}));
    async function invoke(){
      const binding={reference:row.reference,scope:{...row.scope},provider:row.adapter.provider,
        billing:row.adapter.billing,version:row.version,mode,operation,signal};
      // The port must bind the secret/profile to this exact scope and billing.
      const credential=await vault.resolve(binding);
      if(signal.aborted)deny('canceled');
      if(!credential||credential.billing!==row.adapter.billing||credential.simulated!==row.adapter.simulated)
        deny('billing-unverified');
      const secrets=row.adapter.auth==='api-key'?{secret:credential.secret}:{profile:credential.profile};
      if(row.adapter.auth==='api-key'&&(typeof secrets.secret!=='string'||!secrets.secret||
        secrets.secret.length>8192||/[\u0000-\u0020\u007f]/.test(secrets.secret)))deny('authentication-required');
      if(row.adapter.auth!=='api-key'&&!secrets.profile)deny('authentication-required');
      if(operation==='catalog'){
        if(get(row.id)?.version!==row.version)deny('stale-connection');
        mutable('catalog',principal,row);
        return discoverModels(row.adapter.provider,cursor=>row.adapter.catalogPage({...secrets,signal,cursor}),signal);
      }
      if(operation==='probe'){
        if(get(row.id)?.version!==row.version)deny('stale-connection');
        mutable('probe',principal,row,{model:request.model});
        return row.adapter.probe({...secrets,model:request.model,signal});
      }
      admitted(principal,row,request);
      return row.adapter.start({...secrets,request,signal,onText:async chunk=>{
        if(signal.aborted)deny('canceled');
        admitted(principal,row,request);
        if(typeof chunk!=='string'||chunk.length>65536)deny('invalid-provider-response');
        await onText(chunk);
      }});
    }
    try{
      const result=await Promise.race([invoke(),abort]);
      if(get(row.id)?.version!==row.version)deny('stale-connection');
      if(operation==='catalog'){
        mutable('catalog',principal,row);
        return result;
      }
      note(row,request.model,'operational',operation==='probe'&&result.accountAccess!=='observed'?'unknown':'observed',
        null,clock()-started);
      const usage=result?.usage;
      return operation==='probe'?view(row):{status:'completed',connectionId:row.id,model:request.model,
        usage:Object.fromEntries(['inputTokens','outputTokens','cachedInputTokens'].map(field=>{
          const value=usage?.[field];return [field,Number.isSafeInteger(value)&&value>=0?value:null];
        }))};
    }catch(error){
      const code=deadline?'timeout':signal.aborted?'canceled':error instanceof ProviderFault&&observable.has(error.code)?error.code:'unavailable';
      const delay=error instanceof ProviderFault&&Number.isSafeInteger(error.retryAfterMs)&&error.retryAfterMs>=0?
        Math.min(error.retryAfterMs,3600000):null;
      row.openUntil=clock()+rate(code,delay);
      if(!row.revoked&&operation!=='catalog')note(row,request.model,code,code==='not-authorized'?'denied':'unknown',delay,clock()-started);
      throw new ProviderFault(code,{retryAfterMs:delay});
    }finally{
      clearTimeout(timeout);
      if(inFlight.get(row.id)===token)inFlight.delete(row.id);
      controller.abort();
    }
  }

  return {
    authorityMode:mode,
    configure(principal,input){
      const adapter=ports.get(input.transport);
      if(!identified(input.id)||!adapter||!identified(input.reference)||
        !fieldList(input.models,modelId)||!fieldList(input.purposes,identified)||
        !fieldList(input.dataClasses,value=>classes.has(value))||
        !Array.isArray(input.efforts)||input.efforts.length>12||!input.efforts.every(identified))
        deny('invalid-connection');
      if(mode==='laboratory'&&!adapter.simulated||mode==='prod'&&adapter.simulated)deny('wrong-adapter-authority');
      const old=get(input.id);
      const scope=scopeOf(input.scope);
      if(old&&(old.adapter!==adapter||!sameScope(old.scope,scope)))deny('identity-conflict');
      if(inFlight.has(input.id))deny('connection-busy');
      if((old?.version??0)!==input.expectedVersion)deny('stale-connection');
      const row={id:input.id,adapter,scope,reference:input.reference,version:input.expectedVersion+1,
        models:[...input.models],purposes:[...input.purposes],dataClasses:[...input.dataClasses],efforts:[...input.efforts],
        revoked:false,observation:null,modelFacts:new Map(),openUntil:0};
      mutable('configure',principal,row,{credentialReference:row.reference,previousVersion:old?.version??0});
      persist(row,input.expectedVersion);
      return view(row);
    },
    profile(principal,connectionId){
      const row=lookup(connectionId);
      authorized('inspect',principal,row);
      return view(row);
    },
    catalog(principal,connectionId,expectedVersion){
      const row=lookup(connectionId);
      mutable('catalog',principal,row);
      if(row.version!==expectedVersion)deny('stale-connection');
      if(row.revoked)deny('connection-revoked');
      if(row.openUntil>clock())deny('circuit-open');
      if(!row.adapter.catalogPage)deny('unsupported');
      return run(principal,row,'catalog',{},()=>{});
    },
    evaluate(principal,connectionId,expectedVersion,request){
      if(!Number.isSafeInteger(request?.maxOutputTokens)||request.maxOutputTokens<1||request.maxOutputTokens>16384)
        deny('invalid-request');
      const row=lookup(connectionId);
      if(row.version!==expectedVersion)deny('stale-connection');
      admitted(principal,row,request,'evaluate');
      return view(row);
    },
    probe(principal,connectionId,model){
      const row=lookup(connectionId);
      if(row.revoked||!row.models.includes(model))deny('probe-not-allowed');
      if(row.openUntil>clock())deny('circuit-open');
      mutable('probe',principal,row,{model});
      return run(principal,row,'probe',{model},()=>{});
    },
    start(principal,input,onText){
      const row=lookup(input.connectionId);
      if(typeof onText!=='function'||typeof input.text!=='string'||!input.text||
        Buffer.byteLength(input.text)>256000||!Number.isInteger(input.maxOutputTokens)||
        input.maxOutputTokens<1||input.maxOutputTokens>16384)deny('invalid-request');
      const request={connectionId:input.connectionId,scope:scopeOf(input.scope),provider:input.provider,
        billing:input.billing,model:input.model,purpose:input.purpose,dataClass:input.dataClass,text:input.text,
        timeoutMs:input.timeoutMs,effort:input.effort,maxOutputTokens:input.maxOutputTokens,paid:input.paid,allowNativeOutputLimit:input.allowNativeOutputLimit};
      if(request.timeoutMs!=null&&(!Number.isSafeInteger(request.timeoutMs)||request.timeoutMs<10))
        deny('invalid-request');
      admitted(principal,row,request);
      return run(principal,row,'execute',request,onText);
    },
    cancel(principal,connectionId){
      const row=lookup(connectionId);
      mutable('cancel',principal,row);
      const task=inFlight.get(connectionId);
      if(task?.principal!==principal)return false;
      task.controller.abort();
      return true;
    },
    revoke(principal,connectionId,expectedVersion){
      const row=lookup(connectionId);
      mutable('revoke',principal,row);
      if(row.version!==expectedVersion)deny('stale-connection');
      const revoked={...row,version:row.version+1,revoked:true,observation:null,modelFacts:new Map(),openUntil:0};
      persist(revoked,expectedVersion);
      inFlight.get(connectionId)?.controller.abort();
      return view(revoked);
    },
    controlObservation(principal,connectionId){
      const row=lookup(connectionId);
      authorized('control-observation',principal,row);
      const fact=row.observation;
      const fresh=fact&&fact.expires>clock();
      return {at:iso(fresh?fact.at:clock()),authentication:row.revoked?'disconnected':
        !fresh?'unknown':({operational:'connected','authentication-required':'expired',denied:'denied'}[fact.status]??'unknown'),
      capabilities:fresh&&fact.status==='operational'?['text','streaming','session-status']:[],limits:null};
    }
  };
}
