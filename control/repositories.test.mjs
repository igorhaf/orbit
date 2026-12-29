import {forgeApi} from '../tools/orbit/host-sources.mjs';
import test from 'node:test';
import {createServer} from 'node:http';
import {once,EventEmitter} from 'node:events';
import {inspectEndpoint} from './native-traffic.mjs';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chmodSync,mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {createVersionManifest,fingerprint,git,head} from '../tools/orbit/generation-baseline.mjs';
import {laboratoryAuthority} from '../tools/orbit/evolution-laboratory.mjs';
import {nativeComponents,loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {requireNativeStages} from './board-promotions.mjs';
import {bios} from './bios.mjs';
import {repositoryMatrix,productPromotions} from './repositories.mjs';
import {withFixtureDatabases} from './fixture-postgres.mjs';
import {checkBiosAccess} from './verify-bios.mjs';
import {nativeSettings} from './native-promotions.mjs';
import {createRequire} from 'node:module';
const {withWorkspaceWriteLease}=createRequire(forgeApi)('./dist/execution/workspace-coordinator.js');

function laboratory(t,nativeOnly=false){
  const base=mkdtempSync(join(tmpdir(),'orbit-repository-control-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const root=join(base,'orbit'),storage=join(base,'orbit-repositories');
  const composition=loadComposition(join(import.meta.dirname,'..'));
  mkdirSync(storage,{mode:0o700});
  mkdirSync(root);
  git(root,'init','-b','main');
  writeFileSync(join(root,'orbit.composition.json'),JSON.stringify(composition));
  git(root,'add','orbit.composition.json');
  git(root,'commit','-m','fixture');
  for(const c of composition.components){
    const repo=join(storage,c.id+'.git'),dev=join(root,c.devCheckout);
    git(root,'init','--bare','-b',c.branches.dev,repo);
    git(repo,'worktree','add','--orphan','-b',c.branches.dev,dev);
    git(dev,'commit','--allow-empty','-m','origin');
    git(dev,'branch',c.branches.prod);
    git(dev,'worktree','add','-b',c.branches.hom,join(root,c.homCheckout));
  }
  if(nativeOnly)return {root,composition};
  const dev=join(root,'products/dev/fixture');
  writeFileSync(join(dev,'source'),'next');
  git(dev,'add','source');
  git(dev,'commit','-m','next');
  return {root,dev,composition};
}

function candidate(root,dev,keys,repositoryId='fixture',now=Date.now(),native=false){
  const commit=head(dev),tree=git(dev,'rev-parse','HEAD^{tree}'),artifact=fingerprint(tree);
  const payload={operation:'candidate-only',environment:'laboratory',repositoryId,origin:fingerprint('baseline'),
    commit,version:'2.0.0',tag:'fixture/2.0.0',artifact,configuration:fingerprint('settings'),files:['source'],
    composition:{tree,hash:fingerprint('image')},gate:fingerprint('integration-gate')};
  const matrix=repositoryMatrix(root).filter(row=>row.stage===(native&&!nativeComponents.includes(row.component)?'hom':'dev')).map(row=>{
    const key=fingerprint(row),tests=[{id:'fixture',status:'passed',evidenceHash:key}];
    return {id:row.component,version:'2.0.0',contract:key,dependencies:[],key,release:{commit:row.commit,artifact:fingerprint(row.tree)},
      proof:{status:'passed',key,tests,evidence:fingerprint({key,tests}),testedAt:now,expires:now+60000}};
  });
  const gate={previousSource:fingerprint('before'),schema:'orbit.global-reconciliation/1',issuer:'forge',authority:'control',stage:'laboratory',
    decision:'approved',origin:payload.origin,parent:head(root),sequence:2,revision:commit,tree,source:payload.composition.hash,
    diff:fingerprint(payload.files),version:payload.version,tag:payload.tag,artifact,settings:payload.configuration,gate:payload.gate,
    policy:fingerprint('policy'),desired:fingerprint('desired'),observed:fingerprint('observed'),
    contract:fingerprint('inventory'),analysis:{revision:fingerprint('impact')},scope:matrix.map(item=>item.id),
    matrix,matrixHash:fingerprint(matrix),observedAt:now,expires:now+60000};
  const body=createVersionManifest(gate);
  const manifest=createVersionManifest({...payload,reconciliation:{body,...keys.approve(body)}});
  const observed={status:'resolved',healthy:true,checkedAt:now,hash:gate.previousSource,evidence:gate.observed,
    sequence:1,manifest:payload.origin,baseline:gate.parent,live:gate.observed,policy:gate.policy,
    desired:gate.desired,contract:gate.contract,impact:gate.analysis.revision};
  return {manifest,observed};
}

test('Control restricts both Git hops to approved commits with current GRG, integration and HOM evidence',async t=>withFixtureDatabases(async (coordinationPool,forgePool)=>{
  const {root,dev}=laboratory(t),keys={...laboratoryAuthority(),stage:'laboratory'};
  const {manifest,observed}=candidate(root,dev,keys);
  let homolog;
  const manager=productPromotions({root,keys,coordinationPool,observe:()=>({observed,integrationGate:manifest.payload.gate,homolog})});
  const request=to=>{
    const intent={plan:manager.plan('fixture',to),stage:keys.stage,release:manifest.manifestSha256,
      homolog:homolog?fingerprint(homolog):null,expires:Date.now()+30000};
    return {intent,manifest,...keys.approve(intent)};
  };
  const original=head(root);
  assert.throws(()=>productPromotions({root,keys,observe:()=>({})}),/missing-control-dependencies/);
  assert.throws(()=>productPromotions({root,keys:{...keys,stage:'prod'}}),/unauthorized-supervisor/);
  const rows=repositoryMatrix(root);
  assert.equal(rows.length,16);
  const html=bios(root);
  for(const row of rows){
    assert.ok(html.includes('>'+row.branch+'</code>'));
    assert.ok(html.includes(row.commit));
  }
  assert.ok(html.includes('Há diferenças'));
  assert.ok(html.indexOf('Promoções por produto')<html.indexOf('Referências Git e bancos'));
  assert.equal(html.match(/class="status ok"/g)?.length,9);
  assert.equal(html.match(/Aguarda proposta/g)?.length,1);
  assert.doesNotMatch(html,/<form|<script/);
  assert.ok(!html.includes(root));

  assert.throws(()=>manager.plan('fixture','dev'),/transition/);
  const hom=request('hom');
  await assert.rejects(manager.apply({...hom,control:hom.approval}),/unapproved/);
  const forge=join(root,'products/dev/forge');
  git(forge,'commit','--allow-empty','-m','changed after approval');
  await assert.rejects(manager.apply(hom),/plan-expired/);
  const stale=candidate(root,dev,keys);
  const staleIntent={...request('hom').intent,release:stale.manifest.manifestSha256};
  await assert.rejects(manager.apply({intent:staleIntent,manifest:stale.manifest,...keys.approve(staleIntent)}),/unbound-candidate/);
  const blocked=request('hom');
  await assert.rejects(manager.review(blocked),/native-promotion-required-hom-forge/);
  await assert.rejects(manager.apply(blocked),/native-promotion-required-hom-forge/);
  assert.match(bios(root),/homologação travada. Aguarda Forge/);
  // Return the temporary fixture to its original matrix for the remaining checks.
  git(forge,'switch','-C','forge-dev',rows.find(r=>r.component==='forge'&&r.stage==='dev').commit);
  observed.healthy=false;
  await assert.rejects(manager.apply(request('hom')),/observation/);
  observed.healthy=true;
  const updated=request('hom');
  const before=head(join(root,'products/hom/fixture'));
  await withWorkspaceWriteLease({pool:forgePool},{queue:'workspace_remote_runs',runId:'fixture',cardId:null,
    projectId:'fixture',projectRoot:dev},async lease=>{
    await lease.assertActive();
    await assert.rejects(manager.apply(updated,{signal:AbortSignal.timeout(450)}),/cancelada|autorização/);
    assert.equal(head(join(root,'products/hom/fixture')),before);
  });
  const [receipt,duplicate]=await Promise.all([manager.apply(updated),manager.apply(updated)]);
  assert.deepEqual(duplicate,receipt);
  assert.deepEqual(await manager.apply(updated),receipt);
  assert.equal(receipt.commit,head(dev));
  await assert.rejects(manager.apply(request('prod')),/homolog-required/);
  homolog={digest:fingerprint(receipt),verification:fingerprint('verified'),type:'healthy',target:'homolog',health:{ok:true},
    artifact:manifest.payload.artifact,configuration:manifest.payload.configuration,manifest:manifest.manifestSha256,commit:receipt.commit};
  const prod=request('prod');
  const result=await manager.apply(prod);
  assert.equal(result.published,false);
  assert.equal(git(dev,'rev-parse','refs/heads/fixture'),head(dev));
  assert.equal(manager.plan('fixture','prod').changed,false);
  assert.equal(head(root),original);
  const repo=join(root,'../orbit-repositories/fixture.git');
  chmodSync(repo,0o700);
  const directory=join(root,'../private');
  mkdirSync(directory,{mode:0o700});
  const pem=key=>key.export({type:'spki',format:'pem'});
  const write=(file,value)=>writeFileSync(join(directory,file),JSON.stringify(value),{mode:0o600});
  write('settings.json',{approver:pem(keys.approver),supervisor:pem(keys.supervisor),port:19876,
    credentials:{operator:'a'.repeat(64),observer:'b'.repeat(64)},
    coordination:{host:'/var/run/postgresql',database:'fixture',user:'fixture',port:5432}});
  async function service(channel,name){
    const server=createServer((request,response)=>{
      if(request.url==='/health'){
        response.setHeader('Content-Type','application/json');
        response.end('{"status":"ok"}');
      }else{
        response.setHeader('Content-Type','text/html');
        response.end('<!doctype html><html>'+name+'-'+channel+'</html>');
      }
    });
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    t.after(()=>server.close());
    return server;
  }
  async function slot(name,commit,artifact){
    const row={commit,artifact,listeners:{}};
    for(const channel of ['web','api']){
      const server=await service(channel,name);
      const port=row[channel]=server.address().port;
      row.listeners[channel]=await inspectEndpoint({port,channel});
    }
    return row;
  }
  const previous=await slot('old',result.previous,fingerprint('previous'));
  const next=await slot('new',result.commit,manifest.payload.artifact);
  const api=await service('api','reserve'),web=await service('web','reserve');
  const front={api:api.address().port,web:web.address().port};
  await Promise.all([api,web].map(server=>new Promise(done=>server.close(done))));
  const plan={schema:'orbit.traffic-switch/1',component:'fixture',front,previous,next};
  const {openTraffic,trafficService}=nativeSettings(root,directory);
  const intent={action:'deploy',plan,stage:keys.stage,release:manifest.manifestSha256,expires:Date.now()+30000,
    promotion:result.operation,receipt:fingerprint(result),homolog:fingerprint(homolog),coexistence:fingerprint('compatible')};
  const operation=fingerprint(intent);
  const body={schema:'orbit.control-observation/1',stage:keys.stage,revision:head(root),operation,
    composition:fingerprint(JSON.parse(readFileSync(join(root,'orbit.composition.json')))),
    component:'fixture',to:'prod',release:intent.release,live:{integrationGate:manifest.payload.gate,homolog,
      coexistence:intent.coexistence,observed:{...observed,control:{stage:keys.stage,authority:true,commit:head(root)},
        acm:{healthy:true}}}};
  const deployment={intent,manifest,...keys.approve(intent),witness:{body,...keys.approve(body)}};
  write('pending.json',[prod]);
  await assert.rejects(openTraffic(operation),/withdrawn-deployment/);
  write('pending.json',[{...deployment,control:deployment.approval}]);
  await assert.rejects(openTraffic(operation),/unapproved-deployment/);
  write('pending.json',[deployment]);
  const router=await openTraffic(operation);
  t.after(()=>router.close());
  assert.deepEqual(router.front,front);
  const read=async()=>Promise.all(['api','web'].map(async key=>
    (await fetch('http://127.0.0.1:'+front[key],{headers:{connection:'close'}})).text()));
  assert.deepEqual(await read(),['api','web'].map(key=>'<!doctype html><html>old-'+key+'</html>'));
  write('pending.json',[prod]);
  await assert.rejects(router.switchTo(next,operation),/withdrawn-deployment/);
  write('pending.json',[deployment]);
  await assert.rejects(router.switchTo({...next,web:next.web===18085?18086:18085},operation),/unapproved-deployment/);
  await assert.rejects(router.switchTo({...next,listeners:previous.listeners},operation),/unapproved-deployment/);
  assert.equal(router.status().active,previous.commit);
  await router.close();
  const signals=new EventEmitter(),events=new EventEmitter();
  const selector='traffic-fixture.json';
  write(selector,{operation,override:true});
  await assert.rejects(trafficService('fixture',signals),/invalid-traffic-selection/);
  await assert.rejects(trafficService('core',signals),/invalid-traffic-product/);
  write('traffic-forge.json',{operation});
  await assert.rejects(trafficService('forge',signals),/wrong-traffic-selection/);
  write(selector,{operation});
  const ready=once(events,'listening');
  const running=trafficService('fixture',signals,event=>events.emit(event.event,event));
  t.after(async()=>{signals.emit('SIGTERM');await running;});
  const wait=async event=>Promise.race([event,running.then(()=>{throw Error('unexpected-stop');})]);
  assert.equal((await wait(ready))[0].active,previous.commit);
  const status=once(events,'status');
  signals.emit('SIGUSR2');
  assert.equal((await wait(status))[0].active,previous.commit);
  write('pending.json',[prod]);
  const rejected=once(events,'review-required');
  signals.emit('SIGHUP');
  assert.equal((await wait(rejected))[0].active,previous.commit);
  assert.deepEqual(await read(),['api','web'].map(key=>'<!doctype html><html>old-'+key+'</html>'));
  write('pending.json',[deployment]);
  const switched=once(events,'switched'),busy=once(events,'busy');
  signals.emit('SIGHUP');
  signals.emit('SIGHUP');
  assert.equal((await wait(busy))[0].active,previous.commit);
  assert.equal((await wait(switched))[0].active,next.commit);
  assert.deepEqual(await read(),['api','web'].map(key=>'<!doctype html><html>new-'+key+'</html>'));
  signals.emit('SIGTERM');
  await running;
  assert.deepEqual(signals.eventNames(),[]);
  await assert.rejects(openTraffic(operation),/deployment-review-required/);
  const deployed=JSON.parse(readFileSync(join(repo,'orbit-traffic-'+operation+'.json')));
  assert.deepEqual(deployed.plan,plan);
  assert.equal(deployed.result.active,next.commit);
  const {deploymentJournal}=await import('./deployment-authorization.mjs');
  assert.throws(()=>deploymentJournal(root)(plan,operation),/already-attempted/);
  const finish=deploymentJournal(root)(plan,fingerprint('isolated-claim'));
  await assert.rejects(manager.apply(prod),/deployment-review-required/);
  finish({status:'rolled-back'});
  writeFileSync(join(repo,'orbit-promotion.pending'),'interrupted');
  await assert.rejects(manager.apply(prod),/promotion-review-required/);
}));

test('read-only native BIOS checks both roles without a manager and revokes access when settings change',async t=>{
  const {promotionApi}=await import('./promotion-api.mjs');
  const {root,composition}=laboratory(t,true),keys=laboratoryAuthority();
  const directory=join(root,'../private');
  mkdirSync(directory,{mode:0o700});
  const file=join(directory,'settings.json');
  const pem=key=>key.export({type:'spki',format:'pem'});
  const credentials={operator:'a'.repeat(64),observer:'b'.repeat(64)};
  const config={approver:pem(keys.approver),supervisor:pem(keys.supervisor),port:19035,credentials,
    coordination:{host:'/var/run/postgresql',database:'fixture',user:'fixture',port:5432}};
  writeFileSync(file,JSON.stringify(config),{mode:0o600});
  const {options}=nativeSettings(root,directory);
  let inboxReads=0;
  const server=promotionApi({...options,readOnly:true,pending:()=>{inboxReads++;throw Error('unexpected-inbox');}});
  const result=await checkBiosAccess(server,credentials,repositoryMatrix(root));
  assert.deepEqual(result,{readOnly:true,authenticatedRoles:2,branches:1+3*composition.components.length,writeRoutesDenied:2});
  assert.equal(inboxReads,0);
  const url=await server.open();
  try{
    writeFileSync(file,JSON.stringify({...config,port:19036}));
    assert.equal((await fetch(url+'/',{headers:{authorization:'Bearer '+credentials.operator}})).status,503);
  }finally{await server.close();}
});

test('native BIOS displays only signed proposals, applies by ID and rejects replays, cross-origin and injected input',async t=>
  withFixtureDatabases(async coordinationPool=>{
    const {promotionApi}=await import('./promotion-api.mjs');
    const {root,dev,composition}=laboratory(t);
    const keys={...laboratoryAuthority(),stage:'laboratory'};
    const {manifest,observed}=candidate(root,dev,keys);
    const trust={root,keys,coordinationPool,observe:()=>({observed,integrationGate:manifest.payload.gate})};
    const manager=productPromotions(trust);
    const intent={plan:manager.plan('fixture','hom'),stage:keys.stage,release:manifest.manifestSha256,homolog:null,expires:Date.now()+30000};
    const request={intent,manifest,...keys.approve(intent)};
    const operation=fingerprint(intent);
    const credentials={operator:'a'.repeat(64),observer:'b'.repeat(64)};
    const directory=join(root,'../private');
    mkdirSync(directory,{mode:0o700});
    const pem=key=>key.export({type:'spki',format:'pem'});
    const settings={credentials,port:19035,approver:pem(keys.approver),supervisor:pem(keys.supervisor),
      coordination:{host:'/var/run/postgresql',database:'fixture',user:'fixture',port:5432}};
    const write=(name,data)=>writeFileSync(join(directory,name+'.json'),JSON.stringify(data),{mode:0o600});
    write('settings',{...settings,supervisor:settings.approver});
    assert.throws(()=>nativeSettings(root,directory),/invalid-control-settings/);
    write('settings',settings);
    const body={schema:'orbit.control-observation/1',stage:keys.stage,revision:head(root),composition:fingerprint(composition),
      operation,component:'fixture',to:'hom',release:intent.release,live:{integrationGate:manifest.payload.gate,observed:{
        ...observed,control:{stage:keys.stage,authority:true,commit:head(root)},acm:{healthy:true}}}};
    const witness={body,...keys.approve(body)};
    const {options}=nativeSettings(root,directory);
    write('pending',[{...request,approval:request.control,witness}]);
    const server=promotionApi({...options,coordinationPool});
    const url=await server.open();
    const viewer={authorization:'Bearer '+credentials.observer};
    const admin={authorization:'Bearer '+credentials.operator};
    const basic={authorization:'Basic '+Buffer.from('operator:'+credentials.operator).toString('base64')};
    const api=(body,headers=admin)=>fetch(url+'/v1/promotions',{method:'POST',headers:{...headers,'x-orbit-control':'1',
      'content-type':'application/json'},body:JSON.stringify(body)});
    const form=(proof,origin=url)=>fetch(url+'/promote',{method:'POST',redirect:'manual',headers:{...basic,origin},
      body:new URLSearchParams({proof,operation,confirm:'yes'})});
    try{
      assert.equal((await fetch(url+'/')).status,401);
      assert.equal((await fetch(url+'/',{headers:{...admin,origin:'http://another.invalid'}})).status,403);
      assert.equal((await fetch(url+'/v1/repositories',{headers:admin})).status,200);
      assert.doesNotMatch(await (await fetch(url+'/',{headers:basic})).text(),/<form/);
      assert.equal((await api({operation,confirm:true})).status,409);
      write('pending',[{...request,manifest:{...manifest,payload:{...manifest.payload,version:'3.0.0'}},witness}]);
      assert.doesNotMatch(await (await fetch(url+'/',{headers:basic})).text(),/<form/);
      write('pending',[{...request,witness:{...witness,approval:witness.control}}]);
      assert.equal((await api({operation,confirm:true})).status,409);
      const expired={...body,live:{...body.live,observed:{...body.live.observed,checkedAt:Date.now()-61000}}};
      write('pending',[{...request,witness:{body:expired,...keys.approve(expired)}}]);
      assert.equal((await api({operation,confirm:true})).status,409);
      assert.doesNotMatch(await (await fetch(url+'/',{headers:basic})).text(),/<form/);
      write('pending',[{...request,witness}]);
      const view=await (await fetch(url+'/v1/repositories',{headers:viewer})).json();
      assert.equal(view.matrix.length,16);
      assert.deepEqual(view.pending,[]);
      const observerPage=await (await fetch(url+'/',{headers:viewer})).text();
      assert.match(observerPage,/Somente leitura/);
      assert.doesNotMatch(observerPage,/<form|Aguarda proposta|name="proof"/);
      assert.ok(!observerPage.includes(operation));
      assert.equal((await api({operation,confirm:true},viewer)).status,403);
      assert.equal((await api({operation,confirm:true,root})).status,400);
      assert.equal((await api({operation,confirm:false})).status,400);
      assert.equal((await api({operation:'0'.repeat(64),confirm:true})).status,404);
      const html=await (await fetch(url+'/',{headers:basic})).text();
      assert.match(html,/DEV → Homologação/);
      assert.match(html,/Revisar ExampleA → HOM/);
      assert.match(html,/Promover para homologação/);
      assert.doesNotMatch(html,/Promover para produção/);
      assert.equal(html.match(/<form /g)?.length,1);
      assert.ok(html.includes(operation));
      assert.ok(!html.includes(root)&&!html.includes(request.approval.signature));
      const proof=html.match(/name="proof" value="([a-f0-9]{64})"/)[1];
      assert.equal((await form(proof,'http://another.invalid')).status,403);
      const refused=await form('c'.repeat(64));
      assert.equal(refused.status,403);
      assert.match(refused.headers.get('content-type'),/^text\/html/);
      const explanation=await refused.text();
      assert.match(explanation,/Voltar às promoções/);
      assert.ok(!explanation.includes(proof)&&!explanation.includes(operation));
      assert.notEqual(head(join(root,'products/hom/fixture')),head(dev));
      assert.equal((await form(proof)).status,303);
      assert.equal(head(join(root,'products/hom/fixture')),head(dev));
      assert.equal((await form(proof)).status,403);
      const receipt=await (await api({operation,confirm:true})).json();
      assert.equal(receipt.commit,head(dev));
      assert.equal(receipt.published,false);
      assert.doesNotMatch(await (await fetch(url+'/',{headers:basic})).text(),/<form/);
    }finally{await server.close();}
  }));

test('mounted production requires a fresh plan and maintenance bound to the exact clean worktree',async t=>
  withFixtureDatabases(async coordinationPool=>{
    const {root,dev}=laboratory(t),keys={...laboratoryAuthority(),stage:'laboratory'};
    writeFileSync(join(root,'.gitignore'),'/products/fixture/\n');
    git(root,'add','.gitignore');
    git(root,'commit','-m','ignore independent production');
    const {manifest,observed}=candidate(root,dev,keys);
    let homolog,maintenance;
    const manager=productPromotions({root,keys,coordinationPool,observe:()=>({observed,homolog,maintenance,integrationGate:manifest.payload.gate})});
    const request=to=>{
      const intent={plan:manager.plan('fixture',to),stage:keys.stage,release:manifest.manifestSha256,
        homolog:homolog?fingerprint(homolog):null,expires:Date.now()+30000};
      return {intent,manifest,...keys.approve(intent)};
    };
    const receipt=await manager.apply(request('hom'));
    homolog={digest:fingerprint(receipt),verification:fingerprint('verified'),type:'healthy',target:'homolog',health:{ok:true},
      artifact:manifest.payload.artifact,configuration:manifest.payload.configuration,manifest:manifest.manifestSha256,commit:receipt.commit};
    const bare=request('prod'),path=join(root,'products/fixture');
    git(dev,'worktree','add',path,'fixture');
    await assert.rejects(manager.apply(bare),/plan-expired/);
    const next=request('prod'),previous=head(path);
    await assert.rejects(manager.apply(next),/production-maintenance-required/);
    maintenance={component:'fixture',checkout:'products/fixture',quiescent:true,previous,next:head(dev),verifiedBackup:fingerprint('backup')};
    for(const patch of [{checkout:'products/dev/fixture'},{quiescent:false},{previous:head(dev)},{verifiedBackup:''}]){
      const saved=maintenance;
      maintenance={...saved,...patch};
      await assert.rejects(manager.review(next),/production-maintenance-required/);
      maintenance=saved;
    }
    writeFileSync(join(path,'local'),'preserve');
    await assert.rejects(manager.apply(next),/checkout-changed/);
    assert.equal(head(path),previous);
    rmSync(join(path,'local'));
    git(dev,'worktree','lock',path);
    await assert.rejects(manager.review(next),/unexpected-production-mount/);
    git(dev,'worktree','unlock',path);
    const proposal=await manager.review(next);
    assert.equal(proposal.mountedProduction,true);
    assert.match(bios(root,[proposal]),/arquivos locais de produção/);
    const result=await manager.apply(next);
    assert.equal(result.maintenance,fingerprint(maintenance));
    assert.equal(result.published,false);
    assert.equal(head(path),head(dev));
    assert.deepEqual(await manager.apply(next),result);
    assert.equal(git(path,'status','--porcelain'),'');
  }));

test('native prerequisites follow the specific destination without blocking one another',()=>{
  const refs=['core','workspace','forge','fixture','example-b'].flatMap(component=>
    ['dev','hom','prod'].map(stage=>({component,stage,commit:'a'.repeat(40)})));
  const set=(component,stage)=>{refs.find(r=>r.component===component&&r.stage===stage).commit='b'.repeat(40)};
  set('workspace','dev');
  set('core','dev');
  set('fixture','dev');
  assert.throws(()=>requireNativeStages(refs,'fixture','hom'),/hom-core-workspace/);
  assert.doesNotThrow(()=>requireNativeStages(refs,'core','hom'));
  assert.doesNotThrow(()=>requireNativeStages(refs,'fixture','prod'));
  set('core','hom');
  set('workspace','hom');
  assert.doesNotThrow(()=>requireNativeStages(refs,'fixture','hom'));
  assert.throws(()=>requireNativeStages(refs,'example-b','prod'),/prod-core-workspace/);
  set('workspace','prod');
  set('core','prod');
  assert.doesNotThrow(()=>requireNativeStages(refs,'example-b','prod'));
  assert.throws(()=>requireNativeStages(refs.slice(1),'fixture','hom'),/missing-stage-core/);
});

function setFixture(t,coordinationPool,native=false){
  const {root,composition}=laboratory(t);
  const keys={...laboratoryAuthority(),stage:'laboratory'},entries=new Map(),live=new Map();
  for(const c of composition.components){
    if(c.id==='fixture')continue;
    const path=join(root,c.devCheckout);
    writeFileSync(join(path,'source'),c.id);
    git(path,'add','source');
    git(path,'commit','-m','next');
  }
  const now=Date.now();
  for(const c of composition.components){
    const {manifest,observed}=candidate(root,join(root,c.devCheckout),keys,c.id,now,native);
    entries.set(c.id,manifest);
    live.set(c.id,{observed,integrationGate:manifest.payload.gate});
  }
  const manager=productPromotions({root,keys,coordinationPool,observe:id=>live.get(id)});
  function propose(to){
    const plan=manager.planSet(to,native?'orbita':undefined);
    const manifests=plan.steps.map(s=>entries.get(s.component));
    const releases=plan.steps.map(({component},index)=>({component,release:manifests[index].manifestSha256,
      homolog:live.get(component).homolog?fingerprint(live.get(component).homolog):null}));
    const intent={stage:keys.stage,plan,releases,expires:Date.now()+50000};
    return {intent,manifests,...keys.approve(intent)};
  }
  return {root,manager,propose,live,keys,entries,composition};
}

test('coordinated changes require the complete signed matrix before the first write and move natives first',async t=>
  withFixtureDatabases(async pool=>{
    const {root,manager,propose,live,keys,entries}=setFixture(t,pool);
    const before=repositoryMatrix(root),request=propose('hom');
    const order=['core','forge','workspace','example-b','fixture'];
    const review=await manager.review(request);
    assert.deepEqual(review.changes.map(change=>change.component),order);
    const html=bios(root,[{...review,proof:'fixture'}]);
    assert.match(html,/Promoção coordenada/);
    assert.equal(html.match(/<form /g)?.length,1);
    assert.equal(html.match(/href="#proposal-0"/g)?.length,5);
    assert.doesNotMatch(html,/Aguarda Orbita/);
    const snapshot=bios(root,[{...review,proof:'private-proof'}],true);
    assert.doesNotMatch(snapshot,/<form|private-proof|Revisar conjunto/);
    assert.equal(snapshot.match(/Aguarda Orbita/g)?.length,2);
    for(const row of review.changes)assert.ok(html.includes(row.source.slice(0,12)));
    await assert.rejects(manager.apply({...request,control:request.approval}),/unapproved-set/);
    const expired={...request.intent,expires:Date.now()-1};
    await assert.rejects(manager.apply({...request,intent:expired,...keys.approve(expired)}),/plan-expired/);
    const incomplete={...request.intent,plan:{...request.intent.plan,steps:request.intent.plan.steps.slice(0,-1)}};
    await assert.rejects(manager.apply({...request,intent:incomplete,...keys.approve(incomplete)}),/plan-expired/);
    live.get('fixture').observed.healthy=false;
    await assert.rejects(manager.apply(request),/expired-transition-observation/);
    live.get('fixture').observed.healthy=true;
    assert.deepEqual(repositoryMatrix(root),before);
    const {approvedHom}=await import('./prepare-stages.mjs');
    const workspaceRepo=join(root,'../orbit-repositories/workspace.git');
    const workspaceStep=request.intent.plan.steps.find(step=>step.component==='workspace');
    const candidate={...workspaceStep.destination,commit:workspaceStep.source.commit,tree:workspaceStep.source.tree};
    assert.equal(approvedHom(workspaceRepo,candidate,null,root),false);
    const hom=await manager.apply(request);
    assert.equal(approvedHom(workspaceRepo,candidate,null,root),true);
    assert.equal(approvedHom(workspaceRepo,{...candidate,tree:workspaceStep.destination.tree},null,root),false);
    assert.deepEqual(hom.results.map(r=>r.component),order);
    assert.equal(hom.published,false);
    await assert.rejects(manager.apply(request),/plan-expired/);
    await assert.rejects(manager.apply(propose('prod')),/homolog-required/);
    for(const receipt of hom.results){
      const {component:id,commit,release}=receipt;
      const {artifact,configuration}=entries.get(id).payload;
      live.get(id).homolog={digest:fingerprint(receipt),verification:fingerprint('verified'),type:'healthy',target:'homolog',
        health:{ok:true},artifact,configuration,manifest:release,commit};
    }
    const production=propose('prod');
    const productionHtml=bios(root,[{...await manager.review(production),proof:'fixture'}]);
    assert.match(productionHtml,/type="checkbox" required name="confirm"/);
    assert.match(productionHtml,/Promover para produção/);
    assert.doesNotMatch(productionHtml,/id="proposal-0" open/);
    const prod=await manager.apply(production);
    assert.deepEqual(prod.results.map(r=>r.component),order);
    for(const id of order){
      const commits=repositoryMatrix(root).filter(row=>row.component===id).map(row=>row.commit);
      assert.equal(new Set(commits).size,1);
    }
  }));

test('a lost observation after a coordinated write leaves the set blocked for manual reconciliation',async t=>
  withFixtureDatabases(async pool=>{
    const {root,manager,propose,live,keys}=setFixture(t,pool);
    const request=propose('hom');
    const review=await manager.review(request);
    const aborting=productPromotions({root,keys,coordinationPool:pool,observe:id=>{
      if(id==='forge'&&!manager.plan('core','hom').changed)throw Error('observation-lost');
      return live.get(id);
    }});
    await assert.rejects(aborting.apply(request),/observation-lost/);
    assert.equal(manager.plan('core','hom').changed,false);
    assert.equal(manager.plan('forge','hom').changed,true);
    assert.match(bios(root),/em andamento ou interrompida/);
    assert.doesNotMatch(bios(root,[{...review,proof:'private-proof'}]),/<form|private-proof/);
    await assert.rejects(manager.review(propose('hom')),/invalid-promotion-set/);
    const plan=manager.plan('forge','hom');
    const manifest=request.manifests[1];
    const intent={plan,stage:keys.stage,release:manifest.manifestSha256,expires:Date.now()+30000};
    await assert.rejects(manager.apply({manifest,intent,...keys.approve(intent)}),/promotion-review-required/);
    assert.equal(manager.plan('forge','hom').changed,true);
  }));

for(const channel of ['api','form','forge'])test('native Control binds each coordinated witness to the signed operation and requires operator confirmation via '+channel,async t=>
  withFixtureDatabases(async coordinationPool=>{
    const {promotionApi}=await import('./promotion-api.mjs');
    const {homRequests}=await import('./hom-request.mjs');
    const {deliverProposal}=await import('../tools/orbit/forge-delivery.mjs');
    const {forgeDelivery}=await import('./forge-delivery.mjs');
    const native=channel==='forge';
    const {root,propose,composition,live,keys}=setFixture(t,coordinationPool,native);
    writeFileSync(join(root,'.git/info/exclude'),'products/dev/\nproducts/hom/\n');
    const request=propose('hom'),operation=fingerprint(request.intent);
    if(native)assert.deepEqual(request.intent.plan.steps.map(s=>s.component),nativeComponents);
    const credentials={operator:'c'.repeat(64),observer:'d'.repeat(64)};
    const directory=join(root,'../private');
    mkdirSync(directory,{mode:0o700});
    const write=(name,data)=>writeFileSync(join(directory,name+'.json'),JSON.stringify(data),{mode:0o600});
    const pem=key=>key.export({type:'spki',format:'pem'});
    write('settings',{credentials,port:19545,approver:pem(keys.approver),supervisor:pem(keys.supervisor),
      coordination:{host:'/var/run/postgresql',database:'fixture',user:'fixture',port:5432}});
    const witnesses={};
    for(const {component,release} of request.intent.releases){
      const state=live.get(component);
      const body={schema:'orbit.control-observation/1',stage:keys.stage,revision:head(root),composition:fingerprint(composition),
        operation,component,to:'hom',release,live:{...state,observed:{...state.observed,control:{stage:keys.stage,authority:true,
          commit:head(root)},acm:{healthy:true}}}};
      witnesses[component]={body,...keys.approve(body)};
    }
    const {options}=nativeSettings(root,directory);
    const outbox=join(root,'../forge-releases');
    const delivery=forgeDelivery(outbox);
    const exchange=homRequests({root,directory,keys,observation:fingerprint('test-host'),checkCurrent:options.checkCurrent,delivery});
    const server=promotionApi({...options,coordinationPool,localOwner:true,homRequests:exchange});
    const url=await server.open();
    const headers={authorization:'Bearer '+credentials.operator};
    const submit=async role=>fetch(url+'/v1/promotions',{method:'POST',
      headers:{authorization:'Bearer '+credentials[role],'x-orbit-control':'1','content-type':'application/json'},
      body:JSON.stringify({operation,confirm:true})});
    try{
      const before=repositoryMatrix(root);
      const deliver=value=>{
        if(!native)return write('pending',[value]);
        assert.equal(deliverProposal(value,root,outbox).operation,operation);
      };
      if(native){
        write('pending',[]);
        mkdirSync(outbox,{mode:0o700});
        const selected=before.filter(row=>row.stage===(nativeComponents.includes(row.component)?'dev':'hom'))
          .map(({component:id,commit,tree})=>({id,commit,tree}));
        const report={scope:'orbita',stage:'dev',target:'hom',verification:'passed',activated:false,selected,
          supervisor:head(root),matrix:fingerprint(before),plan:fingerprint(request.intent.plan)};
        const store=data=>writeFileSync(join(outbox,'compatibility-hom.json'),JSON.stringify(data),{mode:0o600});
        store({...report,matrix:fingerprint('stale')});
        assert.equal(delivery.compatibility(before,'hom'),undefined);
        store({...report,selected:selected.slice(1)});
        assert.throws(()=>delivery.compatibility(before,'hom'),/wrong-forge-composition/);
        store(report);
        assert.deepEqual(options.pending(),[]);
        assert.throws(()=>deliverProposal(request,root,outbox),/incomplete-forge-proposal/);
        assert.match(await (await fetch(url+'/',{headers})).text(),/Forge e Core verificaram/);
      }
      deliver({...request,witnesses:{...witnesses,forge:witnesses.core}});
      assert.equal((await submit('operator')).status,409);
      const rejected=await (await fetch(url+'/',{headers})).text();
      assert.match(rejected,/Preparar homologação/);
      assert.doesNotMatch(rejected,/action="\/promote"/);
      if(native){
        rmSync(join(outbox,'promotion-hom.json'));
        const {assembleRelease}=await import('../tools/orbit/forge-release.mjs');
        const run=()=>assembleRelease({root,directory:outbox,keys,to:'hom'});
        const save=(name,data)=>writeFileSync(join(outbox,name+'-hom.json'),JSON.stringify(data),{mode:0o600});
        const start=await run();
        assert.equal(start.status,'awaiting-reconciled-components');
        const members=request.manifests.map(manifest=>({manifest,live:witnesses[manifest.payload.repositoryId].body.live}));
        const ids=members.map(m=>m.manifest.payload.repositoryId);
        assert.deepEqual(start.missing,ids);
        const parts=members.map(({manifest,live},index)=>{
          const id=ids[index];
          const proof=JSON.parse(readFileSync(join(outbox,'source-'+id+'-hom.json')));
          assert.deepEqual(proof,createVersionManifest(proof.payload));
          assert.equal(proof.payload.request,start.id);
          assert.equal(proof.payload.component,id);
          assert.equal(proof.payload.commit,manifest.payload.commit);
          assert.deepEqual(proof.payload.files,manifest.payload.files);
          return {source:proof.manifestSha256,expires:request.intent.expires,
            reconciliation:manifest.payload.reconciliation,live};
        });
        const candidate={request:start.id,expires:request.intent.expires,members};
        save('candidate',{...candidate,members:members.slice().reverse()});
        await assert.rejects(run(),/wrong-release-component/);
        save('candidate',candidate);
        const legacy=await run();
        rmSync(join(outbox,'candidate-hom.json'));
        const part='reconciliation-'+ids[0];
        for(const [i,id] of ids.entries())save('reconciliation-'+id,parts[i]);
        save(part,{...parts[0],source:parts[1].source});
        assert.deepEqual((await run()).missing,[ids[0]]);
        save(part,{...parts[0],reconciliation:parts[1].reconciliation});
        await assert.rejects(run(),/wrong-component-reconciliation/);
        const valid=parts[0].reconciliation;
        save(part,{...parts[0],reconciliation:{...valid,control:valid.approval}});
        await assert.rejects(run(),/unverified-global-approval/);
        assert.deepEqual(options.pending(),[]);
        save(part,parts[0]);
        const review=await run();
        assert.deepEqual(review,legacy);
        assert.equal(review.status,'awaiting-decisions');
        const challenge=JSON.parse(readFileSync(join(outbox,'review-hom.json')));
        assert.deepEqual(challenge.intent,request.intent);
        assert.equal(review.review,fingerprint(challenge));
        const response=field=>({review:review.review,intent:keys.approve(challenge.intent)[field],
          observations:Object.fromEntries(Object.entries(challenge.observations).map(([id,value])=>[id,keys.approve(value)[field]]))});
        save('approver',response('approval'));
        assert.equal((await run()).status,'awaiting-decisions');
        save('supervisor',response('approval'));
        await assert.rejects(run(),/invalid-release-decision/);
        assert.deepEqual(options.pending(),[]);
        save('supervisor',response('control'));
        assert.equal((await run()).status,'delivered');
        assert.equal((await run()).status,'already-delivered');
        assert.deepEqual(options.pending(),[{...request,witnesses}]);
        assert.deepEqual(repositoryMatrix(root),before);
      }else deliver({...request,witnesses});
      assert.equal((await submit('observer')).status,403);
      const html=await (await fetch(url+'/',{headers})).text();
      assert.match(html,/Promoção coordenada/);
      assert.doesNotMatch(html,/Preparar homologação|Baixar pedido/);
      assert.doesNotMatch(html,/PRIVATE KEY|witnesses|coordinationPool/);
      assert.match(html,/id="proposal-0" open/);
      assert.match(html,/<button type="submit" name="confirm" value="yes">Promover para homologação/);
      assert.doesNotMatch(html,/type="checkbox"/);
      const proof=html.match(/name="proof" value="([a-f0-9]{64})"/)[1];
      const click=confirm=>fetch(url+'/promote',{method:'POST',headers:{...headers,origin:url},
        redirect:'manual',body:new URLSearchParams({operation,proof,...(confirm?{confirm:'yes'}:{})})});
      assert.equal((await click(false)).status,400);
      assert.deepEqual(repositoryMatrix(root),before);
      if(channel==='api'){
        const response=await submit('operator');
        assert.equal(response.status,200);
        const result=await response.json();
        assert.equal(result.operation,operation);
        assert.equal(result.results.length,5);
        assert.ok(result.results.every(r=>!r.published));
      }else{
        const response=await click(true);
        assert.equal(response.status,303);
        assert.equal(response.headers.get('location'),'/');
        assert.equal((await click(true)).status,403);
      }
      if(native){
        const outside=rows=>rows.filter(r=>!nativeComponents.includes(r.component));
        assert.deepEqual(outside(repositoryMatrix(root)),outside(before));
        assert.equal(delivery.compatibility(repositoryMatrix(root),'hom'),undefined);
        assert.deepEqual(propose('prod').intent.plan.steps.map(s=>s.component),nativeComponents);
        assert.deepEqual(JSON.parse(readFileSync(join(directory,'pending.json'))),[]);
      }
      assert.equal(fingerprint(repositoryMatrix(root)),request.intent.plan.finalMatrix);
      assert.equal((await submit('operator')).status,409);
    }finally{await server.close();}
  }));

test('native coordination refuses other identities, network sessions, product privileges or unavailable locks',async()=>{
  const {verifyCoordination}=await import('./native-promotions.mjs');
  const {forgePeer}=await import('./native-settings.mjs');
  const row={role:forgePeer.user,db:forgePeer.database,port:forgePeer.port,local:true,restricted:true,isolated:true,locked:true};
  const probe=changes=>verifyCoordination({query:async()=>({rows:[{...row,...changes}]})},forgePeer);
  await probe({});
  for(const change of [{role:'other'},{db:'other'},{port:5432},{local:false},{restricted:false},{isolated:false},{locked:false}]){
    await assert.rejects(probe(change),/unsafe-coordination-pool/);
  }
});

test('operator prepares one private HOM request, detects drift, and rejects an unsigned response',async t=>{
  const {promotionApi}=await import('./promotion-api.mjs');
  const {homRequests}=await import('./hom-request.mjs');
  const {root,dev,composition}=laboratory(t);
  writeFileSync(join(root,'.git/info/exclude'),'products/dev/\nproducts/hom/\n');
  const directory=join(root,'../private');
  mkdirSync(directory,{mode:0o700});
  const keys={...laboratoryAuthority(),stage:'laboratory'},observation=fingerprint('observed');
  let pending=[];
  const credentials={operator:'a'.repeat(64),observer:'b'.repeat(64)};
  const exchange=homRequests({root,directory,keys,observation,checkCurrent:()=>{}});
  const server=promotionApi({root,keys,credentials,homRequests:exchange,localOwner:true,
    pending:()=>pending,observe:()=>{throw Error('no witness')},coordinationPool:{connect(){throw Error('no writes')}}});
  const url=await server.open();
  const get=(path='/',role='operator')=>fetch(url+path,{headers:{authorization:'Bearer '+credentials[role]}});
  const prepare=(id,role='operator',origin=url)=>fetch(url+'/prepare-hom',{method:'POST',redirect:'manual',
    headers:{authorization:'Bearer '+credentials[role],origin},body:new URLSearchParams({id})});
  try{
    const before=repositoryMatrix(root),id=exchange.status(before).id;
    const download='/v1/hom-requests/'+id;
    assert.doesNotMatch(await (await get('/','observer')).text(),/Preparar homologação|Baixar pedido/);
    assert.match(await (await get()).text(),/1 produto para homologar/);
    assert.equal((await prepare(id,'observer')).status,403);
    assert.equal((await prepare(id,'operator','http://invalid.test')).status,403);
    assert.equal((await prepare('bad')).status,400);
    assert.equal((await prepare('0'.repeat(64))).status,409);
    assert.equal((await get(download)).status,409);
    assert.equal(exchange.status(before).prepared,false);
    const path=join(root,'products/hom/fixture/untracked');
    writeFileSync(path,'local');
    const blocked=await (await get()).text();
    assert.match(blocked,/alterações sem commit em ExampleA · HOM/);
    assert.doesNotMatch(blocked,/untracked|Preparar homologação|Baixar pedido/);
    assert.equal((await prepare(id)).status,409);
    rmSync(path);
    assert.equal((await prepare(id)).status,303);
    assert.equal((await prepare(id)).status,303);
    assert.deepEqual(repositoryMatrix(root),before);
    assert.equal((await get(download,'observer')).status,403);
    const response=await get(download);
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-disposition'),/attachment/);
    const output=await response.text(),record=JSON.parse(output);
    assert(!output.includes(root)&&!output.includes(credentials.operator)&&!output.includes('PRIVATE KEY'));
    assert.equal(record.request.plan.component,'fixture');
    assert.equal(record.request.plan.to,'hom');
    assert.deepEqual(record.request.changes[0].files,['source']);
    assert.equal(record.digest,fingerprint(record.request));
    assert.equal(record.approved,false);
    assert.equal(record.activated,false);
    assert.deepEqual(pending,[]);
    const prepared=await (await get()).text();
    assert.match(prepared,/Verificar aprovação/);
    assert(prepared.indexOf('Baixar pedido')>prepared.indexOf('Referências Git e bancos'));
    assert.doesNotMatch(prepared,/Compartilhe o arquivo|action="\/promote"/);
    const edited=join(root,'private-notes.txt');
    writeFileSync(edited,'private');
    const changedRoot=await (await get()).text();
    assert.match(changedRoot,/alterações sem commit no supervisor/);
    assert.doesNotMatch(changedRoot,/private-notes|Verificar aprovação|Baixar pedido|<form/);
    assert.equal((await get(download)).status,409);
    rmSync(edited);
    pending=[{intent:{stage:'laboratory',plan:record.request.plan}}];
    const warning=await (await get()).text();
    assert.match(warning,/Control não validou/);
    assert.doesNotMatch(warning,/action="\/promote"/);
    assert.equal((await get('/v1/repositories')).status,200);
    const c=composition.components.find(c=>c.id==='core'),core=join(root,c.devCheckout);
    writeFileSync(join(core,'revision'),'changed');git(core,'add','revision');git(core,'commit','-m','revision');
    assert.equal((await get(download)).status,409);
    const next=exchange.status(repositoryMatrix(root));
    assert.notEqual(next.id,id);
    assert.equal(next.prepared,false);
    assert.equal((await prepare(next.id)).status,303);
    const changed=await (await get('/v1/hom-requests/'+next.id)).json();
    assert.equal(changed.request.scope,'orbita');
    assert.equal(changed.request.plan.component,'core');
    assert.equal(changed.request.plan.source.commit,head(core));
    assert.match(await (await get()).text(),/Aguarda Orbita/);
    const file=join(directory,'hom-requests',next.id+'.json');
    chmodSync(file,0o644);
    assert.equal((await get('/v1/hom-requests/'+next.id)).status,409);
    assert.match(await (await get()).text(),/permissões e a integridade/);
    assert.equal((await get('/')).status,200);
  }finally{await server.close()}
});

test('Control nests each product’s versions in one table directly above the import selector',t=>{
  const {root}=laboratory(t,true);
  const html=bios(root,[],false,true,undefined,undefined,true,true);
  assert.equal(html.match(/<table\b/g)?.length,1);
  assert.match(html,/<\/header>\s*<section><table class="overview"/);
  assert.match(html,/<\/table><\/section>\s*<section class="sync import">/);
  assert.match(html,/<select name="slot">[\s\S]*?<option value="workspace-dev" selected>/);
  assert.equal(html.match(/ selected/g)?.length,1);
  assert.doesNotMatch(html,/Recife|Leitura às|\d{2}:\d{2}/);
  const [supervisor,...matrix]=repositoryMatrix(root);
  assert.ok(html.includes(supervisor.commit));
  const groups=html.match(/<tbody>[\s\S]*?<\/tbody>/g);
  assert.equal(groups.length,3);
  for(const name of ['Core','Forge','Workspace']){
    const group=groups.find(section=>section.includes('>'+name+'</th>'));
    assert.match(group,/<tr class="versions"><td colspan="3"><details>/);
    assert.equal(group.match(/<dt>/g)?.length,3);
    for(const entry of matrix.filter(row=>row.component===name.toLowerCase())){
      assert.ok(group.includes('>'+entry.branch+'</code>'));
      assert.ok(group.includes(entry.commit));
    }
  }
});

test('Control previews and confirms a bounded production sample on DEV or HOM only',async t=>{
  const {promotionApi}=await import('./promotion-api.mjs');
  const {root}=laboratory(t,true),keys={...laboratoryAuthority(),stage:'laboratory'};
  const credentials={operator:'a'.repeat(64),observer:'b'.repeat(64)},pin='c'.repeat(64);
  const calls=[],counts={boards:1,missingBoards:0,retained:0};
  counts.cards=counts.lists={total:2,insert:1,update:0,conflicts:0};
  const server=promotionApi({root,keys,credentials,localOwner:true,pending:()=>[],observe:()=>assert.fail(),
    coordinationPool:{connect:()=>assert.fail()},stageRefresh:async args=>{
      calls.push(args);
      const [mode,slot,key]=args;
      if(key&&key!==pin)throw Error('sample-plan-changed');
      if(slot==='forge-hom')throw Error('stage-offline');
      if(slot==='forge-dev')throw Error('private-database-error');
      if(mode==='--group')return {groupCreated:true};
      if(mode==='--prepare')return {prepared:1};
      return {slot,action:slot==='workspace-dev'?'group':'apply',pin,counts,applied:mode==='--apply'};
    }});
  const url=await server.open();
  t.after(()=>server.close());
  const send=(body,role='operator',origin=url)=>fetch(url+'/stage-sync',{method:'POST',body,
    headers:{authorization:'Bearer '+credentials[role],origin,'content-type':'application/x-www-form-urlencoded'}});
  const preview='slot=workspace-hom&action=plan';
  assert.equal((await send(preview,'observer')).status,403);
  assert.equal((await send(preview,'operator','https://example.org')).status,403);
  for(const invalid of ['slot=workspace-prod&action=plan',preview+'&slot=workspace-dev',
    'slot=workspace-dev&action=apply','slot=fixture-dev&action=prepare&pin='+pin,
    'slot=workspace-dev&action=group','slot=workspace-prod&action=group&pin='+pin])
    assert.equal((await send(invalid)).status,400);
  assert.deepEqual(calls,[]);
  const html=await (await send(preview)).text();
  assert.match(html,/Aplicar alterações em Workspace · HOM/);
  assert.ok(html.includes(pin));
  assert.deepEqual(calls[0],['--plan','workspace-hom']);
  const apply='slot=workspace-hom&action=apply&pin=';
  assert.equal((await send(apply+'d'.repeat(64))).status,409);
  const done=await (await send(apply+pin)).text();
  assert.match(done,/Dados sincronizados e verificados/);
  assert.doesNotMatch(done,/value="apply"/);
  assert.deepEqual(calls.at(-1),['--apply','workspace-hom',pin]);
  assert.match(await (await send('slot=workspace-dev&action=prepare&pin='+pin)).text(),/Quadros preparados/);
  const group=await (await send('slot=workspace-dev&action=plan')).text();
  assert.match(group,/Criar Grupo de teste em Workspace · DEV/);
  assert.doesNotMatch(group,/value="apply"/);
  const create='slot=workspace-dev&action=group&pin=';
  assert.equal((await send(create+pin,'observer')).status,403);
  assert.equal((await send(create+'d'.repeat(64))).status,409);
  assert.match(await (await send(create+pin)).text(),/Grupo criado no destino/);
  assert.deepEqual(calls.at(-1),['--group','workspace-dev',pin]);
  const offline=await send('slot=forge-hom&action=plan');
  assert.equal(offline.status,503);
  assert.match(await offline.text(),/O banco de Forge · HOM está desligado/);
  assert.doesNotMatch(await (await send('slot=forge-dev&action=plan')).text(),/private-database-error/);
});

test('card review is restricted to the local operator and never calls promotion or dispatch',async t=>{
  const {promotionApi}=await import('./promotion-api.mjs');
  const {root}=laboratory(t,true),keys={...laboratoryAuthority(),stage:'laboratory'};
  const credentials={operator:'a'.repeat(64),observer:'b'.repeat(64)},pin='c'.repeat(64);
  const calls=[];
  const server=promotionApi({root,keys,credentials,localOwner:true,pending:()=>[],observe:()=>assert.fail(),
    coordinationPool:{connect:()=>assert.fail()},reviews:{
      list:async()=>[],acknowledge:async key=>{calls.push(key);return key===pin;}
    }});
  const url=await server.open();
  t.after(()=>server.close());
  const send=(body,role='operator',origin=url)=>fetch(url+'/revisoes',{method:body?'POST':'GET',body,redirect:'manual',
    headers:{authorization:'Bearer '+credentials[role],origin,'content-type':'application/x-www-form-urlencoded'}});
  assert.equal((await send(undefined,'observer')).status,403);
  assert.match(await (await send()).text(),/Nenhuma tentativa pendente/);
  const data='pin='+pin+'&checked=yes';
  assert.equal((await send(data,'observer')).status,403);
  assert.equal((await send(data,'operator','http://localhost')).status,403);
  assert.equal((await send('pin='+pin)).status,400);
  assert.equal((await send(data+'&checked=yes')).status,400);
  assert.deepEqual(calls,[]);
  assert.equal((await send(data)).status,303);
  assert.deepEqual(calls,[pin]);
  assert.equal((await send('pin='+'d'.repeat(64)+'&checked=yes')).status,409);
});
