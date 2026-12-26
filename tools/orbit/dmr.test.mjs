import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {apiProviderAdapter,cliProviderAdapter} from './acm-adapters.mjs';
import {connectivityManager} from './acm.mjs';
import {modelRegistry} from './dmr.mjs';

const principal='operator';
const scope={runtimeId:'forge-dev',productId:'orbit',projectId:'fixture',workspaceId:'group',actorId:'actor'};
const query={purpose:'draft',dataClass:'internal',paid:true,inputTokens:90,maxOutputTokens:10,requires:['text'],
  usage:[{name:'input',unit:'token',quantity:90},{name:'output',unit:'token',quantity:10}]};
const price=amount=>({currency:'USD',lines:[{type:'input',unit:'token',per:100,amount},
  {type:'output',unit:'token',per:100,amount:2},{type:'cacheRead',unit:'token',per:100,amount:0.1},
  {type:'tool',unit:'call',per:1,amount:1},{type:'batchOutput',unit:'token',per:100,amount:1}]});
const model=id=>({id,object:'model',owned_by:'ignored-marker'});
function laboratory(t,{provider='openai',port,authorize=()=>true,store,db=new DatabaseSync(':memory:')}={}){
  const state={now:100000,calls:0,reads:0,response:{object:'list',data:[model('alias'),model('fresh')]}};
  const clock=()=>state.now;
  const adapter=port??apiProviderAdapter(provider,{simulated:true,transport:async(url,options)=>{
    assert.equal(options.method,'GET');
    assert.equal(options.redirect,'error');
    if(url.endsWith('/models/alias'))return Response.json({id:'alias'});
    assert.equal(url,'https://api.openai.com/v1/models');
    state.calls++;
    if(state.response instanceof Error)throw state.response;
    return Response.json(state.response);
  }});
  const manager=connectivityManager({adapters:[adapter],mode:'laboratory',clock,authorize:({principal})=>principal==='operator',
    vault:{resolve:async()=>{
      state.reads++;
      return {secret:'fixture',profile:'fixture',billing:adapter.billing,simulated:true};
    }},store});
  if(!store?.read('dev'))manager.configure(principal,{id:'dev',reference:'fixture',transport:adapter.transport,scope,
    models:['alias'],purposes:['draft'],dataClasses:['internal'],efforts:['high'],expectedVersion:0});
  t.after(()=>db.close());
  const registry=modelRegistry({manager,db,clock,authorize,ttlMs:2000});
  const list=(request=query)=>registry.list(principal,'dev',request);
  const sync=(trigger='manual')=>registry.sync(principal,'dev',trigger);
  const publish=(change,reference='fixture-v1')=>registry.publish(principal,'dev','alias',{
    source:'contract',reference,effective:clock(),...change});
  return {state,manager,registry,list,sync,publish,db};
}

test('T24 - discovery, ACM access, effective tariffs, removal and immutable history',async t=>{
  const {manager,registry,state,list,sync,publish}=laboratory(t);
  assert.equal((await sync('connection')).stale,false);
  assert.deepEqual(list().models.map(row=>row.reason),['access-unconfirmed','detected']);
  assert.equal(list().models[0].snapshot,null);
  assert.equal((await sync('periodic')).cached,true);
  assert.equal(state.calls,1);
  await manager.probe(principal,'dev','alias');
  publish({review:{window:2048,efforts:['high'],capabilities:{effort:'supported'}}});
  const revision=publish({table:price(1)});
  const first=registry.decide(principal,'dev','alias',{...query,effort:'high'});
  assert.equal(first.selected,'alias');
  assert.equal(first.snapshot.table.revision,revision);
  assert.equal(first.snapshot.estimate.amount,1.1);
  assert.equal(first.snapshot.profile.access,'observed');
  publish({table:price(3),effective:state.now+1000},'fixture-v2');
  assert.equal(list().models[0].table.revision,revision);
  state.now+=1000;
  assert.ok(Math.abs(list().models[0].estimate.amount-2.9)<1e-12);
  publish({review:{window:64,efforts:['low']}},'fixture-v2');
  assert.equal(list().models[0].reason,'context-limit');
  const receipt=registry.settle(principal,'dev',first.id,{usage:query.usage,actual:{currency:'USD',amount:1.2,receipt:'invoice'}});
  assert.equal(receipt.actual.amount,1.2);
  assert.equal(receipt.calculated.amount,1.1);
  assert.throws(()=>registry.settle(principal,'dev',first.id,{}));
  state.response={object:'list',data:[model('new')]};
  await sync('change');
  const removed=list().models.find(row=>row.id==='alias');
  assert.equal(removed.reason,'retired');
  assert.equal(list().models.find(row=>row.id==='new').reason,'detected');
  assert.equal(registry.decide(principal,'dev','alias',query).selected,null);
  const old=registry.history(principal,'dev',1,first.id);
  assert.equal(old.decision.snapshot.window,2048);
  assert.equal(old.decision.snapshot.table.revision,revision);
  assert.equal(old.receipt.actual.amount,1.2);
  assert.doesNotMatch(JSON.stringify(old),/ignored-marker/);
  t.diagnostic(JSON.stringify({prior:first.snapshot.estimate,observed:receipt.actual,withdrawn:removed.reason}));
});

test('T25 - unsupported effort, capability, policy and unknown price',async t=>{
  const {manager,registry,sync,publish,list}=laboratory(t);
  await sync();
  await manager.probe(principal,'dev','alias');
  assert.equal(list().models[0].estimate.amount,null);
  const decide=extra=>registry.decide(principal,'dev','alias',{...query,...extra});
  for(const [change,reason] of [[{effort:'high'},'effort-unavailable'],[{requires:['tools']},'capability-unavailable'],
    [{requirePrice:true},'unknown-cost'],[{purpose:'unauthorized'},'policy-denied'],[{paid:false},'paid-denied']]){
    const decision=decide(change);
    assert.equal(decision.selected,null);
    assert.equal(decision.snapshot.reason,reason);
  }
  publish({review:{efforts:['low'],capabilities:{tools:'supported'}}});
  assert.equal(decide({effort:'high'}).selected,null);
  assert.equal(decide({requires:['tools']}).selected,null);
  publish({table:price(0)});
  assert.equal(decide({usage:[{name:'input',unit:'token',quantity:3}]}).snapshot.estimate.amount,0);
  assert.equal(decide({usage:[{name:'other',unit:'token',quantity:1}]}).snapshot.estimate.amount,null);
  assert.throws(()=>publish({table:price(null)}));
  assert.throws(()=>publish({table:price(-1)}));
  assert.throws(()=>publish({table:price(1),reference:'invalid ref'}));
  assert.throws(()=>registry.list('other','dev',query),/denied/);
});

test('T24 - failed or partial updates retain last good data and TTL fails closed',async t=>{
  const {sync,state,list,manager,registry}=laboratory(t);
  const original=await sync();
  assert.equal((await sync('event')).changed,0);
  state.now+=2000;
  assert.equal(list().stale,true);
  const latest=list().revision;
  for(const response of [{object:'list',data:[model('partial')],has_more:true},
    {object:'list',data:[]},{object:'list',data:[model('a'),model('a')]},new Error('fixture-only-marker')]){
    state.response=response;
    const error=await sync('periodic');
    assert.equal(error.revision,latest);
    assert.equal(list().models.length,2);
    assert.equal(list().models[0].reason,'stale');
    assert.doesNotMatch(JSON.stringify(list()),/fixture-only-marker/);
  }
  state.now+=20000;
  state.response={object:'list',data:[model('alias')]};
  assert.equal((await sync('periodic')).stale,false);
  assert.ok(list().revision>original.revision);
  await manager.probe(principal,'dev','alias');
  const receipt=registry.decide(principal,'dev','alias',query);
  manager.revoke(principal,'dev',1);
  assert.throws(()=>list(),/denied/);
  assert.throws(()=>registry.decide(principal,'dev','alias',query),/denied/);
  manager.configure(principal,{id:'dev',reference:'fixture',transport:'openai-api',scope,models:['alias'],
    purposes:['draft'],dataClasses:['internal'],efforts:[],expectedVersion:2});
  assert.deepEqual(list().models,[]);
  assert.equal(registry.history(principal,'dev',1,receipt.id).decision.selected,'alias');
  assert.equal(registry.history(principal,'dev',3,receipt.id).decision,null);
});

test('T24 - Anthropic pagination, invalid fragments and lifecycle',async t=>{
  const calls=[];
  let cycle=false;
  const port=apiProviderAdapter('anthropic',{simulated:true,transport:async(url,options)=>{
    calls.push(url);
    assert.equal(options.headers['anthropic-version'],'2023-06-01');
    if(!url.includes('after_id')||cycle)return Response.json({
      data:[{id:'alias',display_name:'Model A',type:'model',max_input_tokens:10000,max_tokens:2000}],
      last_id:'alias',has_more:true});
    return Response.json({data:[{id:'older',type:'model',lifecycle:'retired'}],has_more:false,last_id:'older'});
  }});
  const {sync,list}=laboratory(t,{port});
  assert.equal((await sync()).stale,false);
  assert.equal(calls[1],'https://api.anthropic.com/v1/models?limit=100&after_id=alias');
  assert.equal(list().models[0].alias,'Model A');
  assert.equal(list().models[0].maxOutput,2000);
  assert.equal(list().models[1].reason,'retired');
  cycle=true;
  assert.equal((await sync('event')).stale,true);
  assert.equal(list().models.length,2);
});

test('T24/T25 - client metadata, unknown subscription access and independent quota',async t=>{
  for(const provider of ['codex','claude']){
    const codex=provider==='codex';
    const port=cliProviderAdapter(provider,{version:'1.2.3',simulated:true,runProfile:async request=>{
      if(request.operation==='probe')return {billing:'subscription',exitCode:0};
      if(request.operation==='start'){
        const events=codex?[{type:'item.completed',item:{type:'agent_message',text:'fixture'}},
          {type:'turn.completed',usage:{input_tokens:1,output_tokens:1}}]:
          [{type:'result',subtype:'success',is_error:false,result:'fixture'}];
        return {billing:'subscription',exitCode:0,body:new Response(events.map(row=>JSON.stringify(row)).join('\n')+'\n').body};
      }
      assert.equal(request.operation,'catalog');
      assert.equal(request.args,undefined);
      if(provider==='codex')assert.equal(request.request.method,'model/list');
      const record=provider==='codex'?{model:'alias',hidden:false,supportedReasoningEfforts:[{reasoningEffort:'high'}]}:
        {id:'alias',efforts:['high']};
      return {billing:'subscription',page:{data:[record],nextCursor:null}};
    }});
    const {manager,registry,sync,list,publish}=laboratory(t,{port});
    assert.equal((await sync()).stale,false);
    assert.equal(list().models[0].snapshot,null);
    assert.deepEqual(list().models[0].efforts,['high']);
    assert.equal((await sync('periodic')).skipped,'session-events-only');
    assert.equal(list().models[0].reason,'access-unconfirmed');
    assert.throws(()=>publish({table:price(1)}));

    await manager.probe(principal,'dev','alias');
    assert.equal(list().models[0].reason,'access-unconfirmed');
    const native={...query,allowNativeOutputLimit:true};
    await manager.start(principal,{...native,connectionId:'dev',model:'alias',provider,scope,
      billing:'subscription',text:'laboratory'},()=>{});
    assert.equal(registry.decide(principal,'dev','alias',{...native,effort:'high'}).selected,null);
    const choice=registry.decide(principal,'dev','alias',native);
    assert.equal(choice.selected,'alias');
    const result=registry.settle(principal,'dev',choice.id,{quota:{used:1,unit:'message',receipt:'session'}});
    assert.equal(result.calculated.amount,null);
    assert.equal(result.actual,null);
    assert.equal(result.quota.used,1);
  }
});

test('T24 - CONTROL signed operator view shows effective prices, access and removal',async t=>{
  const {startLaboratory}=await import('./acm-laboratory.mjs');
  const {readFile}=await import('node:fs/promises');
  const lab=await startLaboratory();
  t.after(()=>lab.close());
  const {operator}=JSON.parse(await readFile(lab.access,'utf8'));
  const authorization='Basic '+Buffer.from('operator:'+operator).toString('base64');
  const page=async()=>await (await fetch(lab.endpoint,{headers:{authorization}})).text();
  async function submit(action){
    const html=await page();
    const form=html.match(/<form [^>]*>[\s\S]*?<\/form>/g).find(f=>f.includes('value="acm-'+action+'"'));
    const body=new URLSearchParams([...form.matchAll(/name="([^"]+)" value="([^"]+)"/g)].map(m=>[m[1],m[2]]));
    const result=await fetch(lab.endpoint+'/operation',{method:'POST',headers:{authorization,origin:lab.endpoint,'content-type':'application/x-www-form-urlencoded'},
      body,redirect:'manual'});
    assert.equal(result.status,303);
    return page();
  }
  const initial=await submit('register');
  assert.match(initial,/Catálogo de modelos/);
  assert.match(initial,/fixture-1/);
  assert.match(initial,/vigente desde/);
  assert.match(initial,/OpenAI Models v1/);
  const available=await submit('connect');
  assert.match(available,/synthetic-new/);
  assert.match(available,/Custo desconhecido/);
  assert.match(available,/Esforço indisponível/);
  assert.match(available,/Elegível/);
  const removed=await submit('check');
  assert.match(removed,/Retirado/);
  assert.match(removed,/fixture-3/);
  assert.doesNotMatch(removed,/fixture-1/);
  assert.doesNotMatch(await submit('revoke'),/Catálogo de modelos/);
  t.diagnostic('loopback operator: fixture-1 → synthetic-new → fixture-3, retired → revoked');
});

test('T24 - persistent ledger, manual audit, expiration and authorization before provider read',async t=>{
  const {mkdtemp,rm}=await import('node:fs/promises');
  const {join}=await import('node:path');
  const {tmpdir}=await import('node:os');
  const directory=await mkdtemp(join(tmpdir(),'orbit-dmr-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const file=join(directory,'dmr.sqlite');
  let allowed=false;
  const {registry,manager,state,publish,list,sync}=laboratory(t,{db:new DatabaseSync(file),
    authorize:({operation})=>operation!=='sync'||allowed});
  await assert.rejects(sync(),/denied/);
  assert.equal(state.reads,0);
  allowed=true;
  await sync('configuration');
  await manager.probe(principal,'dev','alias');
  publish({review:{snapshot:'exact-42',window:4096},expires:state.now+500});
  publish({table:price(1),expires:state.now+500});
  const entry=list().models[0];
  assert.equal(entry.review.principal,principal);
  assert.equal(entry.snapshot,'exact-42');
  assert.equal(entry.table.source,'contract');
  const choice=registry.decide(principal,'dev','alias',query);
  const reader=new DatabaseSync(file,{readOnly:true});
  t.after(()=>reader.close());
  const second=modelRegistry({manager,db:reader,clock:()=>state.now,authorize:({operation})=>operation==='history'});
  const previous=()=>second.history(principal,'dev',1,choice.id).decision.snapshot;
  assert.equal(previous().table.revision,entry.table.revision);
  assert.throws(()=>second.list(principal,'dev',query),/denied/);
  state.now+=500;
  assert.equal(list().models[0].snapshot,null);
  assert.equal(list().models[0].estimate.amount,null);
  assert.equal(previous().snapshot,'exact-42');
  assert.equal(previous().profile.access,'observed');
  assert.equal(state.calls,1);
});

test('T25 - cost of measured cache, tools and batch differs from an estimate or missing evidence',async t=>{
  const {manager,registry,publish,sync,state,list}=laboratory(t);
  await sync();
  await manager.probe(principal,'dev','alias');
  publish({table:price(1)});
  const decision=registry.decide(principal,'dev','alias',query);
  const usage=[{name:'cacheRead',unit:'token',quantity:100},{name:'tool',unit:'call',quantity:1},
    {name:'batchOutput',unit:'token',quantity:100}];
  assert.throws(()=>registry.settle(principal,'dev',decision.id,{quota:{used:5,unit:'request',receipt:'fake'}}));
  const bill=registry.settle(principal,'dev',decision.id,{usage});
  assert.equal(bill.calculated.kind,'calculated');
  assert.equal(bill.calculated.amount,2.1);
  assert.equal(bill.actual,null);
  assert.equal(list({...query,usage:[usage[0],usage[0]]}).models[0].estimate.amount,null);
  assert.equal(list({...query,usage:[{name:'input',unit:'request',quantity:1}]}).models[0].estimate.amount,null);
  assert.equal(list({...query,requireWindow:true}).models[0].reason,'window-unknown');
  publish({review:{window:2048,capabilities:{effort:'supported'},efforts:['high']}});
  assert.equal(list({...query,effort:'high'}).models[0].reason,'eligible');
  state.now+=60000;
  await sync();
  assert.equal(list().models[0].reason,'access-unconfirmed');
});

test('T24/T25 - execution captures the authorized decision before a mid-stream price change',async t=>{
  let submissions=0;
  let update;
  const port=apiProviderAdapter('openai',{simulated:true,transport:async(url,options)=>{
    if(url.endsWith('/models'))return Response.json({object:'list',data:[model('alias')]});
    if(url.endsWith('/models/alias'))return Response.json({id:'alias'});
    assert.equal(options.method,'POST');
    submissions++;
    update();
    const events=[{type:'response.output_text.delta',delta:'local'},
      {type:'response.completed',response:{status:'completed',usage:{
        input_tokens:100,output_tokens:10,input_tokens_details:{cached_tokens:10}}}}];
    return new Response(events.map(event=>'data: '+JSON.stringify(event)+'\n\n').join(''));
  }});
  const {manager,registry,sync,publish,list}=laboratory(t,{port});
  await sync();
  await manager.probe(principal,'dev','alias');
  const revision=publish({table:price(1)});
  update=()=>publish({table:price(4)},'fixture-v2');
  const execute=extra=>registry.execute(principal,'dev','alias',{...query,text:'fixture-only-marker',...extra},()=>{});
  const blocked=await execute({effort:'high'});
  assert.equal(blocked.execution,null);
  assert.equal(submissions,0);
  const {decision,execution}=await execute({});
  assert.equal(submissions,1);
  assert.equal(execution.status,'completed');
  assert.ok(Math.abs(execution.calculated.amount-1.11)<1e-10);
  assert.equal(decision.snapshot.table.revision,revision);
  assert.notEqual(list().models[0].table.revision,revision);
  const record=registry.history(principal,'dev',1,decision.id);
  assert.equal(record.execution.calculated.amount,execution.calculated.amount);
  assert.doesNotMatch(JSON.stringify(record),/fixture-only-marker/);
});

test('T24 - reappearing mutable identifiers require new access, capability and tariff evidence',async t=>{
  const {state,manager,registry,list,sync,publish}=laboratory(t);
  await sync();
  await manager.probe(principal,'dev','alias');
  publish({review:{snapshot:'old-confirmed',window:2048}});
  publish({table:price(1)});
  state.now+=10;
  state.response={object:'list',data:[model('fresh')]};
  await sync('change');
  state.now+=10;
  state.response={object:'list',data:[model('alias')]};
  await sync('event');
  assert.equal((await sync('event')).changed,0);
  const again=list().models[0];
  assert.equal(again.snapshot,null);
  assert.equal(again.estimate.amount,null);
  assert.equal(again.reason,'access-unconfirmed');
  state.now+=1;
  await manager.probe(principal,'dev','alias');
  assert.equal(registry.decide(principal,'dev','alias',{...query,requirePrice:true}).selected,null);
  assert.equal(list().models[0].reason,'eligible');
});
