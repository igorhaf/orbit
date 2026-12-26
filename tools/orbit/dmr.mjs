import {createHash,randomUUID} from 'node:crypto';
import {modelId,ProviderFault} from './acm-adapters.mjs';
import {requireFact,rateTable,priceUsage,settlement} from './dmr-economics.mjs';

const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const positive=n=>Number.isSafeInteger(n)&&n>0;
const origins={
  'openai-api':'OpenAI Models v1','anthropic-api':'Anthropic Models 2023-06-01',
  'codex-cli':'Codex model/list','claude-code':'Claude Code session'
};
function reviewOf(value){
  const {efforts=null,window=null,snapshot=null,capabilities={},lifecycle='listed'}=value;
  requireFact(['listed','deprecated','retired'].includes(lifecycle)&&
    (snapshot===null||modelId(snapshot))&&(window===null||positive(window))&&
    (efforts===null||Array.isArray(efforts)&&efforts.length<=24&&efforts.every(modelId)));
  for(const [key,status] of Object.entries(capabilities)){
    requireFact(['text','tools','streaming','checkpoint','cache','effort'].includes(key)&&
      ['supported','unsupported','unknown'].includes(status));
  }
  return {efforts,window,snapshot,capabilities,lifecycle};
}

function eligibility(entry,request,authorize){
  if(entry.lifecycle==='retired'||entry.lifecycle==='hidden')return 'retired';
  if(entry.stale)return 'stale';
  if(!entry.profile)return 'detected';
  const {profile,capabilities}=entry;
  if(entry.generation>1&&Date.parse(profile.observedAt)<=entry.since)return 'access-unconfirmed';
  if(profile.health!=='operational'||profile.access!=='observed')return 'access-unconfirmed';
  if(!Number.isSafeInteger(request.maxOutputTokens)||request.maxOutputTokens<1||request.maxOutputTokens>16384||
    !Number.isSafeInteger(request.inputTokens)||request.inputTokens<0)return 'invalid-limits';
  if(entry.maxOutput&&request.maxOutputTokens>entry.maxOutput)return 'output-limit';
  if(!entry.window&&request.requireWindow===true)return 'window-unknown';
  if(entry.window&&(entry.transport==='anthropic-api'?request.inputTokens:request.inputTokens+request.maxOutputTokens)>entry.window)return 'context-limit';
  if(request.effort!=null&&(!entry.efforts?.includes(request.effort)||capabilities.effort!=='supported'))
    return 'effort-unavailable';
  if(capabilities.text!=='supported'||!Array.isArray(request.requires)||!request.requires.every(feature=>Object.hasOwn(capabilities,feature)&&
      capabilities[feature]==='supported'))return 'capability-unavailable';
  if(request.requirePrice===true&&entry.estimate.amount===null)return 'unknown-cost';
  try{authorize();}
  catch(error){
    if(error instanceof ProviderFault)return error.code;
    throw error;
  }
  return 'eligible';
}

// One instance per trusted host. The caller owns the private SQLite handle and
// schedules sync(principal,id,'periodic') on its existing maintenance loop. No background CLI polling.
export function modelRegistry({manager,db,authorize,clock=Date.now,ttlMs=3600000}){
  requireFact(typeof authorize==='function'&&positive(ttlMs)&&ttlMs>=1000&&ttlMs<=604800000);
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS dmr_events ('+
    'seq INTEGER PRIMARY KEY, binding TEXT NOT NULL, kind TEXT NOT NULL, model TEXT NOT NULL,'+
    'at INTEGER NOT NULL, effective INTEGER NOT NULL, body TEXT NOT NULL) STRICT;'+
    'CREATE INDEX IF NOT EXISTS dmr_latest ON dmr_events(binding,kind,model,effective DESC,seq DESC)');
  const insert=db.prepare('INSERT INTO dmr_events(binding,kind,model,at,effective,body) VALUES(?,?,?,?,?,?)');
  const latest=db.prepare('SELECT seq,at,effective,body FROM dmr_events WHERE binding=? AND kind=? AND model=? AND effective<=? ORDER BY effective DESC,seq DESC LIMIT 1');
  function context(principal,id,operation){
    const state=manager.profile(principal,id);
    if(state.available==='revoked'||!['laboratory','prod'].includes(manager.authorityMode)||
      authorize({principal,operation,connection:structuredClone(state)})!==true)throw new ProviderFault('denied');
    const {scope,transport,connectionVersion}=state;
    const key=hash([manager.authorityMode,id,transport,connectionVersion,scope]);
    return {state,key,id,principal};
  }
  function last(ctx,kind,model='',at=clock()){
    const row=latest.get(ctx.key,kind,model,at);
    return row?{...JSON.parse(row.body),revision:row.seq,recordedAt:row.at,effectiveAt:row.effective}:null;
  }
  function write(ctx,kind,model,body,effective=clock()){
    return insert.run(ctx.key,kind,model,clock(),effective,JSON.stringify(body)).lastInsertRowid;
  }
  function status(ctx){
    const catalog=last(ctx,'catalog');
    const failure=last(ctx,'failure');
    const error=failure&&failure.revision>(catalog?.revision??0)?failure.code:null;
    const stale=!!error||!catalog||clock()>=catalog.recordedAt+ttlMs;
    return {catalog,error,stale};
  }
  async function sync(principal,id,trigger='manual'){
    const ctx=context(principal,id,'sync');
    requireFact(['connection','configuration','periodic','manual','change','event'].includes(trigger));
    if(trigger==='periodic'&&ctx.state.billing==='subscription')
      return {skipped:'session-events-only'};
    const before=status(ctx);
    if(trigger==='periodic'&&!before.stale)return {cached:true,revision:before.catalog.revision};
    const version=ctx.state.connectionVersion;
    let rows;
    try{
      rows=await manager.catalog(principal,id,version);
    }catch(error){
      if(error instanceof ProviderFault&&error.code==='connection-busy')
        return {busy:true,revision:before.catalog?.revision??null};
      const code=error instanceof ProviderFault?error.code:'unavailable';
      write(ctx,'failure','',{trigger,code});
      return {stale:true,error:code,revision:before.catalog?.revision??null};
    }
    const live=context(principal,id,'sync');
    if(live.key!==ctx.key)throw new ProviderFault('stale-connection');
    const previous=last(ctx,'catalog');
    const models=new Map(rows.map(item=>[item.id,item]));
    for(const item of previous?.models??[]){
      if(!models.has(item.id)){
        const {fingerprint,since,generation,...metadata}=item;
        models.set(item.id,{...metadata,lifecycle:'retired'});
      }
    }
    const source=origins[ctx.state.transport];
    requireFact(typeof source==='string');
    const known=new Map(previous?.models.map(item=>[item.id,item]));
    const observedAt=clock();
    let changed=0;
    const entries=[...models.values()].map(item=>{
      const old=known.get(item.id);
      const fingerprint=hash(item);
      if(old?.fingerprint===fingerprint)return old;
      changed++;
      // A reappearing alias may represent a new snapshot. A prior model probe,
      // price schedule or capability attestation cannot certify its new identity.
      const generation=(old?.generation??0)+1;
      return {...item,fingerprint,since:observedAt,generation};
    });
    const revision=write(ctx,'catalog','',{source,trigger,models:entries});
    return {revision,stale:false,changed};
  }

  // Only the trusted contract importer can publish facts. Audit fields, not
  // documents, credentials or client-provided URLs, cross this boundary.
  function publish(principal,id,model,{source,reference,effective,expires=null,table,review}){
    const ctx=context(principal,id,'publish');
    const entry=last(ctx,'catalog')?.models.find(item=>item.id===model);
    requireFact(entry&&modelId(principal)&&modelId(reference)&&['official','contract','client'].includes(source)&&
      Number.isSafeInteger(effective)&&effective>=0&&effective<=8640000000000000&&
      (expires===null||positive(expires)&&expires>effective&&expires<=8640000000000000)&&
      (!!table!==!!review));
    const audit={source,reference,principal,expires,generation:entry.generation};
    if(table){
      requireFact(source!=='client'&&ctx.state.billing==='usage');
      return write(ctx,'rates',model,{...audit,...rateTable(table)},effective);
    }
    return write(ctx,'review',model,{...audit,fingerprint:entry.fingerprint,...reviewOf(review)},effective);
  }

  function inspect(ctx,request){
    if(request.scope!=null&&hash(ctx.state.scope)!==hash(Object.fromEntries(
      Object.keys(ctx.state.scope).map(key=>[key,request.scope[key]??null]))))throw new ProviderFault('scope-denied');
    const {catalog,error,stale}=status(ctx);
    if(request.model!=null)requireFact(modelId(request.model));
    const {provider,connectionVersion,transport,billing,profile}=ctx.state;
    const profiles=new Map(profile.map(record=>[record.model,record]));
    const inventory=catalog?.models??[];
    const subset=request.model?inventory.filter(item=>item.id===request.model):inventory;
    const models=subset.map(item=>{
      const profileFact=profiles.get(item.id)??null;
      const fact=last(ctx,'review',item.id);
      const review=fact&&fact.generation===item.generation&&fact.fingerprint===item.fingerprint&&(!fact.expires||clock()<fact.expires)?fact:null;
      const prices=last(ctx,'rates',item.id);
      const table=prices?.generation===item.generation&&(!prices.expires||clock()<prices.expires)?prices:null;
      const capabilities={...profileFact?.capabilities};
      // Capability evidence cannot upgrade an adapter limitation or turn a
      // transport-only guarantee into a provider guarantee.
      for(const [name,value] of Object.entries(review?.capabilities??{})){
        if(['supported','unknown','account-dependent'].includes(capabilities[name]))capabilities[name]=value;
      }
      const entry={...item,canonicalId:transport+'/'+item.id,connection:ctx.id,connectionVersion,
        provider,transport,billing,profile:profileFact,capabilities,review,stale,source:catalog.source,
        syncedAt:catalog.recordedAt,validUntil:catalog.recordedAt+ttlMs,
        snapshot:review?.snapshot??item.snapshot,window:review?.window??item.window,
        efforts:review?.efforts&&item.efforts?review.efforts.filter(level=>item.efforts.includes(level)):review?.efforts??item.efforts,
        lifecycle:item.lifecycle==='listed'?review?.lifecycle??item.lifecycle:item.lifecycle,
        table,estimate:priceUsage(table,request.usage,'estimate')};
      entry.reason=eligibility(entry,request,()=>manager.evaluate(ctx.principal,ctx.id,connectionVersion,{
        provider,billing,scope:ctx.state.scope,model:item.id,purpose:request.purpose,dataClass:request.dataClass,
        effort:request.effort,paid:request.paid,maxOutputTokens:request.maxOutputTokens,
        allowNativeOutputLimit:request.allowNativeOutputLimit
      }));
      return entry;
    });
    return {connection:ctx.id,connectionVersion,revision:catalog?.revision??null,stale,error,models};
  }
  const registry={
    authorityMode:manager.authorityMode,
    sync,publish,
    list(principal,id,request){return inspect(context(principal,id,'read'),request);},
    decide(principal,id,model,request){
      const ctx=context(principal,id,'decide');
      const view=inspect(ctx,{...request,model});
      const snapshot=view.models.find(row=>row.id===model);
      requireFact(snapshot&&(request.effort==null||modelId(request.effort))&&modelId(request.purpose)&&modelId(request.dataClass));
      const decision={id:randomUUID(),revision:view.revision,catalogRevision:view.revision,snapshot,
        at:clock(),principal:hash(principal),scopeHash:ctx.key,
        inputTokens:request.inputTokens,maxOutputTokens:request.maxOutputTokens,
        dataClass:request.dataClass,purpose:request.purpose,paid:request.paid===true,
        selected:snapshot.reason==='eligible'?snapshot.id:null,effort:request.effort??null};
      write(ctx,'decision',decision.id,decision);
      return decision;
    },
    // Re-evaluate the live binding immediately before dispatch. A catalog
    // decision is a receipt, never a bearer token or permission to execute.
    async execute(principal,id,model,request,onText,onDecision){
      const decision=registry.decide(principal,id,model,request);
      if(!decision.selected)return {decision,execution:null};
      if(onDecision)requireFact(onDecision(structuredClone(decision))===true);
      const {provider,billing,connectionVersion}=decision.snapshot;
      const live=context(principal,id,'execute');
      if(live.state.connectionVersion!==connectionVersion)throw new ProviderFault('stale-connection');
      let execution;
      try{
        execution=await manager.start(principal,{...request,scope:live.state.scope,connectionId:id,
          provider,billing,model},onText);
      }catch(error){
        write(live,'execution',decision.id,{status:'failed',code:error instanceof ProviderFault?error.code:'unavailable'});
        throw error;
      }
      const {inputTokens,outputTokens,cachedInputTokens}=execution.usage;
      // Normalize only measured, non-overlapping bins. Omitted cache accounting
      // must not silently turn into a full-price input count.
      const measured=provider==='openai'&&[inputTokens,outputTokens,cachedInputTokens].every(Number.isSafeInteger)&&
        cachedInputTokens<=inputTokens?[
          {name:'input',unit:'token',quantity:inputTokens-cachedInputTokens},
          {name:'output',unit:'token',quantity:outputTokens},
          ...(cachedInputTokens?[{name:'cacheRead',unit:'token',quantity:cachedInputTokens}]:[])
        ]:null;
      const calculated=priceUsage(decision.snapshot.table,measured,'calculated');
      const record={status:execution.status,usage:execution.usage,calculated};
      write(live,'execution',decision.id,record);
      return {decision,execution:record};
    },
    history(principal,id,version,decisionId){
      const ctx=context(principal,id,'history');
      requireFact(positive(version)&&version<=ctx.state.connectionVersion&&modelId(decisionId));
      ctx.key=hash([manager.authorityMode,id,ctx.state.transport,version,ctx.state.scope]);
      return {decision:last(ctx,'decision',decisionId),execution:last(ctx,'execution',decisionId),receipt:last(ctx,'receipt',decisionId)};
    },
    settle(principal,id,decisionId,observation){
      const ctx=context(principal,id,'settle');
      requireFact(modelId(decisionId));
      const decision=last(ctx,'decision',decisionId);
      requireFact(decision?.selected&&!last(ctx,'receipt',decisionId));
      const result=settlement(decision.snapshot,observation);
      write(ctx,'receipt',decisionId,result);
      return result;
    }
  };
  return Object.freeze(registry);
}
