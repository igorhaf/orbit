import assert from 'node:assert/strict';
import test from 'node:test';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {mkdtemp,writeFile,rm,symlink} from 'node:fs/promises';
import {Readable} from 'node:stream';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {connectivityManager} from './acm.mjs';
import {apiProviderAdapter,cliProviderAdapter} from './acm-adapters.mjs';
import {serviceCredentialVault} from './acm-credentials.mjs';
import {acmConnectionStore} from './acm-store.mjs';
import {candidate} from './control-candidate.mjs';

const scope={runtimeId:'forge-dev',productId:'orbit',projectId:'fixture',workspaceId:'group',actorId:'actor'};
const secret='fixture-only-marker';
const observer='observer';
const operator='operator';
const rules=({operation,principal})=>principal===operator||principal===observer&&['inspect','control-observation'].includes(operation);
const absent=signal=>new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error(secret)),{once:true}));
const cfg=(transport,id='account')=>({id,reference:id+'-credential',transport,scope,expectedVersion:0,
  purposes:['draft'],dataClasses:['internal'],models:['synthetic-model'],efforts:['high']});
const req=(provider,billing,id='account')=>({connectionId:id,scope,provider,billing,model:'synthetic-model',
  purpose:'draft',dataClass:'internal',text:'Synthetic message',maxOutputTokens:50,paid:billing==='usage'});
const sse=events=>new Response(events.map(item=>'data: '+JSON.stringify(item)+'\n\n').join(''),{
  headers:{'content-type':'text/event-stream'}
});

test('T28 API access and fallback are constrained before credential read or network dispatch',async t=>{
  const accesses=[],calls=[],observations=[];
  const now={value:Date.now()};
  let fault=null,probeExpected='/v1/models/synthetic-model';
  const adapter=apiProviderAdapter('openai',{simulated:true,transport:async(url,options)=>{
    assert.equal(options.redirect,'error');
    assert.equal(options.headers.authorization,'Bearer '+secret);
    const dest=new URL(url);
    calls.push([dest.hostname,dest.pathname,options.method]);
    if(fault==='limit')return new Response('private error '+secret,{status:429,headers:{'retry-after':'2'}});
    if(fault==='timeout')return await absent(options.signal);
    if(fault==='canceled')return await absent(options.signal);
    if(options.method==='GET'){
      assert.equal(dest.pathname,probeExpected);
      return Response.json({id:'synthetic-model',private:secret});
    }
    assert.deepEqual(JSON.parse(options.body),{model:'synthetic-model',input:'Synthetic message',max_output_tokens:50,
      stream:true,store:false,reasoning:{effort:'high'}});
    return sse([{type:'response.reasoning_summary_text.delta',delta:secret},{type:'response.output_text.delta',delta:'fixture'},
      {type:'response.completed',response:{status:'completed',usage:{input_tokens:12,output_tokens:4,input_tokens_details:{cached_tokens:3}}}}]);
  }});
  const settings={adapters:[adapter],vault:{async resolve(spec){accesses.push(spec);return {secret,billing:'usage',simulated:true};}},
    authorize:rules,mode:'laboratory',clock:()=>now.value,timeoutMs:100,observe:row=>observations.push(row)};
  const manager=connectivityManager(settings);
  const preview=connectivityManager({...settings,mode:'homolog'});
  assert.throws(()=>preview.configure(operator,cfg('openai-api')),/read-only-preview/);
  assert.throws(()=>connectivityManager({...settings,mode:'prod',store:{read:()=>null,write(){}}}).configure(operator,cfg('openai-api')),/wrong-adapter-authority/);
  assert.throws(()=>manager.configure(observer,cfg('openai-api')),/denied/);
  const configured=manager.configure(operator,cfg('openai-api'));
  assert.equal(configured.available,'unknown');
  assert.doesNotMatch(JSON.stringify(configured),/credential|fixture-only-marker/);
  const input={...req('openai','usage'),effort:'high'};
  assert.throws(()=>manager.start(operator,{...input,paid:false},()=>{}),/paid-denied/);
  assert.throws(()=>manager.start(operator,{...input,provider:'anthropic'},()=>{}),/scope-denied/);
  assert.throws(()=>manager.start(operator,{...input,billing:'subscription'},()=>{}),/scope-denied/);
  assert.throws(()=>manager.start(operator,{...input,scope:{...scope,productId:'other'}},()=>{}),/scope-denied/);
  assert.throws(()=>manager.start(operator,{...input,dataClass:'restricted'},()=>{}),/policy-denied/);
  assert.throws(()=>manager.start(operator,{...input,purpose:'export'},()=>{}),/policy-denied/);
  assert.throws(()=>manager.start(observer,input,()=>{}),/denied/);
  assert.equal(accesses.length+calls.length,0);
  const facts=await manager.probe(operator,'account','synthetic-model');
  assert.equal(facts.profile[0].access,'observed');
  assert.equal(facts.profile[0].contextWindow,null);
  const seen=[];
  const result=await manager.start(operator,input,text=>seen.push(text));
  assert.deepEqual(seen,['fixture']);
  assert.deepEqual(result.usage,{inputTokens:12,outputTokens:4,cachedInputTokens:3});
  fault='limit';
  await assert.rejects(manager.start(operator,input,()=>{}),{code:'rate-limited',retryAfterMs:2000});
  assert.throws(()=>manager.start(operator,input,()=>{}),/circuit-open/);
  now.value+=2001;
  fault='timeout';
  await assert.rejects(manager.start(operator,input,()=>{}),{code:'timeout'});
  now.value+=15001;
  fault='canceled';
  const canceled=manager.start(operator,input,()=>{});
  assert.equal(manager.cancel(operator,'account'),true);
  await assert.rejects(canceled,{code:'canceled'});
  const revoked=manager.revoke(operator,'account',1);
  assert.equal(revoked.available,'revoked');
  assert.throws(()=>manager.start(operator,input,()=>{}),/revoked/);
  fault=null;
  manager.configure(operator,{...cfg('openai-api'),expectedVersion:2});
  assert.equal((await manager.probe(operator,'account','synthetic-model')).available,'operational');
  assert.equal(calls.filter(([,path,method])=>method==='GET'&&path===probeExpected).length,2);
  assert.ok(calls.every(([host])=>host==='api.openai.com'));
  assert.doesNotMatch(JSON.stringify(observations),/fixture-only-marker|Synthetic message|credential/);

  const control=candidate(t);
  const {controlApi,token}=await import(pathToFileURL(join(control,'api.mjs')));
  const {connectionFacts}=await import(pathToFileURL(join(control,'catalog.mjs')));
  const controlToken=token();
  const host=controlApi({initialize(){},close(){},snapshot(){
    const facts=connectionFacts(manager.controlObservation(observer,'account'),now.value);
    return {matrix:[],environments:[],events:[],connections:[{available:true,...facts}],
      mode:'laboratory',supervisor:{version:'fixture',commit:'a'.repeat(40),branch:'main'}};
  }},'laboratory',{operator:controlToken});
  const endpoint=await host.open(0);
  t.after(()=>host.close());
  assert.equal((await fetch(endpoint+'/v1/status')).status,401);
  const json=await (await fetch(endpoint+'/v1/status',{headers:{authorization:'Bearer '+controlToken}})).json();
  assert.equal(json.connections[0].authentication,'connected');
  const html=await (await fetch(endpoint,{headers:{authorization:'Basic '+Buffer.from('operator:'+controlToken).toString('base64')}})).text();
  assert.match(html,/Autenticação ativa/);
  assert.doesNotMatch(JSON.stringify(json)+html,/fixture-only-marker|account-credential|Synthetic message/);
  t.diagnostic(JSON.stringify({deniedBeforeVault:true,onlyProvider:'openai',usage:result.usage,rateLimitMs:2000,
    timeout:true,canceled:true,revoked:true,rotated:true,biosRedacted:true}));
});

test('T22 local Anthropic HTTP and CLI protocol lanes expose only supported capabilities',async t=>{
  const anth=apiProviderAdapter('anthropic',{simulated:true,transport:async(url,options)=>{
    assert.equal(url,'https://api.anthropic.com/v1/messages');
    assert.equal(options.headers['x-api-key'],secret);
    assert.equal(options.headers['anthropic-version'],'2023-06-01');
    assert.deepEqual(JSON.parse(options.body),{model:'synthetic-model',messages:[{role:'user',content:'Synthetic message'}],
      max_tokens:50,stream:true});
    return sse([{type:'message_start',message:{usage:{input_tokens:17,cache_read_input_tokens:2}}},
      {type:'content_block_delta',delta:{type:'thinking_delta',thinking:secret}},
      {type:'content_block_delta',delta:{type:'text_delta',text:'fixture'}},
      {type:'message_delta',delta:{stop_reason:'end_turn'},usage:{output_tokens:8}},{type:'message_stop'}]);
  }});
  const both=connectivityManager({mode:'laboratory',adapters:[anth,apiProviderAdapter('openai',{simulated:true,
    transport:async()=>assert.fail('No call expected')})],authorize:rules,vault:{}});
  assert.equal(both.configure(operator,cfg('anthropic-api')).provider,'anthropic');
  assert.equal(both.configure(operator,cfg('openai-api','alternate')).provider,'openai');
  const seen=[];
  const anthResult=await anth.start({request:req('anthropic','usage'),secret,signal:new AbortController().signal,onText:text=>seen.push(text)});
  assert.deepEqual(seen,['fixture']);
  assert.deepEqual(anthResult.usage,{inputTokens:17,outputTokens:8,cachedInputTokens:2});
  for(const provider of ['codex','claude']){
    const codex=provider==='codex';
    const outcomes=codex?[
      {type:'thread.started',thread_id:secret},{type:'item.completed',item:{type:'reasoning',text:secret}},
      {type:'item.completed',item:{type:'agent_message',text:'local-fixture'}},
      {type:'turn.completed',usage:{input_tokens:2,output_tokens:1}},
    ]:[{type:'system',session_id:secret},{type:'result',subtype:'success',is_error:false,result:'local-fixture'}];
    const connector=cliProviderAdapter(provider,{version:'1.0.0',simulated:true,runProfile:async spec=>{
      assert.equal(spec.profile,'synthetic-profile');
      if(spec.operation==='probe'){
        assert.deepEqual(spec.args,codex?['login','status']:['auth','status']);
        return {exitCode:0,billing:'subscription'};
      }
      assert.equal(spec.input,'Synthetic message');
      assert.ok(spec.args.includes(codex?'--ephemeral':'--no-session-persistence'));
      assert.ok(!spec.args.includes(spec.input));
      const child=spawn(process.execPath,['-e','for (const event of '+JSON.stringify(outcomes)+') console.log(JSON.stringify(event))'],
        {env:{LANG:'C.UTF-8'},stdio:['ignore','pipe','ignore'],signal:spec.signal});
      const exit=once(child,'close').then(([code])=>code);
      return {body:Readable.toWeb(child.stdout),exitCode:exit,billing:'subscription'};
    }});
    const manager=connectivityManager({mode:'laboratory',adapters:[connector],authorize:rules,
      vault:{resolve:async()=>({profile:'synthetic-profile',billing:'subscription',simulated:true})}});
    manager.configure(operator,cfg(connector.transport));
    const state=await manager.probe(operator,'account','synthetic-model');
    assert.equal(state.profile[0].access,'unknown');
    assert.equal(state.profile[0].capabilities.checkpoint,'unsupported');
    const input=req(provider,'subscription');
    assert.throws(()=>manager.start(operator,input,()=>{}),/unsupported/);
    const output=[];
    const result=await manager.start(operator,{...input,allowNativeOutputLimit:true},text=>output.push(text));
    assert.equal(result.status,'completed');
    assert.deepEqual(output,['local-fixture']);
    assert.equal(result.usage.inputTokens,codex?2:null);
  }
  t.diagnostic(JSON.stringify({adapters:['codex-cli','claude-code','anthropic-api'],synthetic:true,
    privateEventsExcluded:true,cliModelAccess:'unknown',nativeCheckpoint:'unsupported'}));
});

test('credential files are read only for the bound account, environment, and generation',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'orbit-acm-vault-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  await writeFile(join(directory,'account'),secret+'\n',{mode:0o400});
  await symlink(join(directory,'account'),join(directory,'link'));
  const base={reference:'account',scope,provider:'openai',billing:'usage',version:2};
  const vault=serviceCredentialVault({directory,authorize:()=>true,bindings:[base,{...base,reference:'link'}]});
  const request={...base,mode:'prod',signal:new AbortController().signal};
  assert.equal((await vault.resolve(request)).secret,secret);
  await assert.rejects(vault.resolve({...request,scope:{...scope,actorId:'other'}}),{code:'denied'});
  await assert.rejects(vault.resolve({...request,version:1}),{code:'denied'});
  await assert.rejects(vault.resolve({...request,mode:'homolog'}),{code:'denied'});
  await assert.rejects(vault.resolve({...request,reference:'link'}),{code:'authentication-required'});
  await assert.rejects(vault.resolve({...request,billing:'subscription'}),{code:'denied'});
});

test('connection generations persist and revocation fences stale managers',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'orbit-acm-state-'));
  const file=join(directory,'connections.sqlite');
  await writeFile(file,'',{mode:0o600});
  const store=acmConnectionStore(directory);
  t.after(()=>{store.close();return rm(directory,{recursive:true,force:true});});
  const adapter=apiProviderAdapter('openai',{transport:async()=>assert.fail('No transport expected')});
  const options={mode:'prod',adapters:[adapter],authorize:rules,store,
    vault:{resolve:async()=>assert.fail('No credential expected')}};
  const first=connectivityManager(options),second=connectivityManager(options);
  first.configure(operator,cfg('openai-api'));
  assert.equal(second.profile(observer,'account').connectionVersion,1);
  first.revoke(operator,'account',1);
  assert.equal(second.profile(observer,'account').available,'revoked');
  assert.throws(()=>second.configure(operator,{...cfg('openai-api'),expectedVersion:1}),/stale-connection/);
  assert.throws(()=>second.start(operator,req('openai','usage'),()=>{}),/revoked/);
});

test('T22 verification entry point uses only a scoped GET and emits sanitized evidence',async t=>{
  const {verifyConnection}=await import('./acm-verify.mjs');
  const directory=await mkdtemp(join(tmpdir(),'orbit-acm-probe-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const file=join(directory,'grant.json');
  const grant={provider:'openai',model:'synthetic-model',reference:'test-account',credentialDirectory:directory,
    releaseOfAuthorization:'b'.repeat(64),workspaceId:'group',actorId:'actor',
    expiresAt:new Date(Date.now()+60000).toISOString()};
  await writeFile(join(directory,'test-account'),secret,{mode:0o400});
  await writeFile(file,JSON.stringify(grant),{mode:0o600});
  let calls=0;
  const transport=async(url,input)=>{
    calls++;
    assert.equal(url,'https://api.openai.com/v1/models/synthetic-model');
    assert.equal(input.method,'GET');
    assert.equal(input.redirect,'error');
    assert.equal(input.headers.authorization,'Bearer '+secret);
    return Response.json({id:'synthetic-model',irrelevant:secret});
  };
  const result=await verifyConnection(file,{transport});
  assert.equal(calls,1);
  assert.equal(result.accountAccess,'observed');
  assert.doesNotMatch(JSON.stringify(result),/fixture-only-marker|test-account|credentialDirectory|actor/);
  await writeFile(file,JSON.stringify({...grant,expiresAt:'2025-01-01T00:00:00Z'}));
  await assert.rejects(verifyConnection(file,{transport}),/invalid-verification-grant/);
  assert.equal(calls,1);
});

test('T22 provision uses an existing private test key and preserves prior grant files',async t=>{
  const {provisionVerification}=await import('./acm-provision.mjs');
  const {verifyConnection}=await import('./acm-verify.mjs');
  const directory=await mkdtemp(join(tmpdir(),'orbit-acm-provision-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const authorizationFile=join(directory,'receipt');
  await writeFile(authorizationFile,'fixture approval for one read-only request',{mode:0o600});
  const data={directory,provider:'openai',model:'synthetic-model',reference:'test-account',
    workspaceId:'group',actorId:'actor',authorizationFile};
  await assert.rejects(provisionVerification(data),{code:'ENOENT'});
  await writeFile(join(directory,'test-account'),secret,{mode:0o400});
  await assert.rejects(provisionVerification({...data,authorizationFile:join(directory,'test-account')}),
    /private-authorization-receipt-required/);
  const path=await provisionVerification(data);
  assert.equal(path,join(directory,'t22-grant.json'));
  await assert.rejects(provisionVerification(data),{code:'EEXIST'});
  const result=await verifyConnection(path,{transport:async(url,request)=>{
    assert.equal(request.method,'GET');
    assert.equal(url,'https://api.openai.com/v1/models/synthetic-model');
    return Response.json({id:'synthetic-model'});
  }});
  assert.equal(result.accountAccess,'observed');
  assert.doesNotMatch(JSON.stringify(result),/fixture-only-marker|test-account/);
});

test('T22/T28 signed CONTROL forms manage only preapproved laboratory bindings',async t=>{
  const {controlConnections}=await import('./acm-control.mjs');
  const root=candidate(t);
  const {launch}=await import(pathToFileURL(join(root,'service.mjs')));
  let probes=0;
  const adapter=apiProviderAdapter('openai',{simulated:true,transport:async(url,options)=>{
    assert.equal(options.method,'GET');
    probes++;
    return Response.json({id:'synthetic-model',private:secret});
  }});
  const manager=connectivityManager({adapters:[adapter],mode:'laboratory',authorize:rules,
    vault:{resolve:async()=>({secret,billing:'usage',simulated:true})}});
  const connections=controlConnections(manager,[cfg('openai-api')]);
  const host=await launch({stage:'laboratory',connections});
  t.after(()=>host.close());
  const auth=role=>({authorization:'Basic '+Buffer.from(role+':'+host.credentials[role]).toString('base64')});
  const page=async role=>{
    const reply=await fetch(host.endpoint,{headers:auth(role)});
    assert.equal(reply.status,200);
    const html=await reply.text();
    assert.doesNotMatch(html,/account-credential|fixture-only-marker|Synthetic message/);
    return html;
  };
  const post=async(body,role=operator)=>fetch(host.endpoint+'/operation',{method:'POST',redirect:'manual',
    headers:{...auth(role),origin:host.endpoint,'content-type':'application/x-www-form-urlencoded'},body});
  function select(html,action){
    const form=html.match(/<form [^>]*>[\s\S]*?<\/form>/g).find(value=>value.includes('value="acm-'+action+'"'));
    assert.ok(form,action);
    return new URLSearchParams([...form.matchAll(/name="([^"]+)" value="([^"]+)"/g)].map(m=>[m[1],m[2]]));
  }
  assert.doesNotMatch(await page(observer),/acm-register/);
  const register=select(await page(operator),'register');
  assert.equal((await post(register,observer)).status,403);
  const tampered=new URLSearchParams(register);
  tampered.set('target','another-account');
  assert.equal((await post(tampered)).status,403);
  assert.equal((await post(register)).status,303);
  assert.equal((await post(register)).status,409);
  const connected=await page(operator);
  assert.equal((await post(select(connected,'connect'))).status,303);
  const healthy=await page(operator);
  assert.match(healthy,/Disponível/);
  assert.match(healthy,/synthetic-model/);
  assert.equal((await post(select(healthy,'check'))).status,303);
  assert.equal(probes,2);
  assert.equal((await post(select(healthy,'revoke'))).status,303);
  assert.equal((await post(select(healthy,'reconnect'))).status,409);
  const revoked=await page(operator);
  assert.match(revoked,/Revogada/);
  assert.doesNotMatch(revoked,/acm-check/);
  assert.equal((await post(select(revoked,'reconnect'))).status,303);
  assert.equal(manager.profile(observer,'account').connectionVersion,3);
  const preview=await launch({stage:'dev'});
  t.after(()=>preview.close());
  const res=await fetch(preview.endpoint,{headers:{authorization:'Basic '+Buffer.from('operator:'+preview.credentials.operator).toString('base64')}});
  assert.doesNotMatch(await res.text(),/acm-register/);
  t.diagnostic(JSON.stringify({mode:'laboratory',operatorActions:5,metadataReads:probes,observerDenied:true,
    staleRejected:true,previewReadOnly:true,revoked:true,reconnected:true}));
});

test('T22 operator rehearsal entry point serves the assembled panel and cleans up',async t=>{
  const {startLaboratory}=await import('./acm-laboratory.mjs');
  const {readFile,stat}=await import('node:fs/promises');
  const lab=await startLaboratory();
  t.after(()=>lab.close());
  assert.equal((await stat(lab.access)).mode&0o077,0);
  const {operator:key}=JSON.parse(await readFile(lab.access,'utf8'));
  const response=await fetch(lab.endpoint,{headers:{authorization:'Basic '+Buffer.from('operator:'+key).toString('base64')}});
  assert.equal(response.status,200);
  const html=await response.text();
  assert.match(html,/acm-register/);
  assert.ok(!html.includes(key));
  await lab.close();
  await assert.rejects(stat(lab.access),{code:'ENOENT'});
});
