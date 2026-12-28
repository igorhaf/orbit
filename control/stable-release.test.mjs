import {worksheet,unsignedManifest,unsignedObservation} from './release-exchange.mjs';
import {authorizeBootstrap,authorizeLocalOwner,localAuthority,delegation} from './handover.mjs';
import {validateSettings} from './native-settings.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {git,createVersionManifest,fingerprint} from '../tools/orbit/generation-baseline.mjs';
import {originalRoots} from '../tools/orbit/stable-sources.mjs';
import {laboratoryAuthority} from '../tools/orbit/evolution-laboratory.mjs';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {resolveStableRelease,stableSources} from './stable-release.mjs';

function fixture(t,split){
  const base=mkdtempSync(join(tmpdir(),'orbit-stable-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const root=join(base,'orbit'),storage=join(base,'orbit-repositories');
  mkdirSync(storage,{mode:0o700});mkdirSync(root);
  git(root,'init','-q','-b','main');
  const composition=loadComposition(join(import.meta.dirname,'..'));
  writeFileSync(join(root,'orbit.composition.json'),JSON.stringify(composition));
  writeFileSync(join(root,'.gitignore'),split?'/products/\n':'');
  const runtimes=[],sharedPackages=[];
  for(const c of composition.components){
    const path=split?c.checkout:originalRoots[c.id],repo=join(storage,c.id+'.git');
    if(c.id==='core')sharedPackages.push({id:'@orbit/core-source',path});
    else runtimes.push({id:c.runtime,app:path+(['workspace','forge'].includes(c.id)?'':'/app')});
    const prod=split?join(root,path):join(base,c.id);
    git(root,'init','--bare','-b',c.branches.prod,repo);
    git(repo,'worktree','add','--orphan','-b',c.branches.prod,prod);
    writeFileSync(join(prod,'source'),c.id);
    git(prod,'add','source');git(prod,'commit','-m','stable');
    git(prod,'branch',c.branches.dev);git(prod,'branch',c.branches.hom);
    if(!split){
      mkdirSync(join(root,path),{recursive:true});
      writeFileSync(join(root,path,'source'),c.id==='workspace'?'new host':c.id);
    }
  }
  writeFileSync(join(root,'orbit.workspace.json'),JSON.stringify({runtimes,sharedPackages}));
  git(root,'add','.');git(root,'commit','-m','fixture');
  return root;
}

const now=200000;
function signed(snapshot){
  const keys=laboratoryAuthority(),{targets,registry}=snapshot;
  const hosts=targets.slice(1).filter(t=>t.id!=='core').flatMap(t=>['api','web'].map(channel=>
    ({component:t.id,channel,identity:fingerprint([t.id,channel])})));
  const releases=targets.map(row=>({...row,tag:row.id+'/v1.0.0',version:'1.0.0',health:'verified',
    artifact:fingerprint(row.tree),contract:fingerprint(row.id),migrations:fingerprint(row.commit),scaffold:fingerprint(row)}));
  const manifest=createVersionManifest({stage:'prod',operation:'global-reconciled',registry,sequence:2,releases});
  const receipt={manifest,...keys.approve(manifest)};
  const body={schema:'orbit.stable-observation/1',stage:'prod',registry,sequence:2,manifest:manifest.manifestSha256,
    checkedAt:now,supervisor:{commit:targets[0].commit,healthy:true},hosts:fingerprint(hosts),
    artifacts:Object.fromEntries(releases.map(r=>[r.id,r.artifact]))};
  const observation={body,...keys.approve(body)};
  const proof={receipts:[receipt],observation};
  const run=(value=proof,options={})=>resolveStableRelease(snapshot,options.hosts??hosts,value,keys,
    row=>row.id!==options.wrongTag,options.now??now);
  return {keys,hosts,run,receipt,body,proof};
}

test('monorepo sources remain distinct from bare product tips, even at identical trees',t=>{
  const snapshot=stableSources(fixture(t,false));
  assert.equal(snapshot.mode,'monorepo');
  assert.ok(snapshot.targets.every(row=>row.repository==='orbit'&&row.branch==='main'));
  assert.equal(snapshot.production.filter(row=>row.sameSourceTree).length,4);
  assert.ok(snapshot.production.every(row=>!row.mounted));
  const {run}=signed(snapshot);
  assert.equal(run(null).status,'unproven');
  assert.equal(run().status,'resolved');
});

test('split sources verify six independent commits, both signatures, every tag and eight unchanged listeners',t=>{
  const root=fixture(t,true),snapshot=stableSources(root);
  const {keys,hosts,run,receipt,body,proof}=signed(snapshot);
  assert.equal(snapshot.mode,'separate');
  const accepted=run();
  assert.equal(accepted.status,'resolved');
  assert.equal(accepted.baseline,snapshot.targets[0].commit);
  assert.equal(new Set(accepted.scopes.map(row=>row.commit)).size,6);
  assert.equal(run(proof,{now:now+60000}).status,'blocked');
  assert.equal(run(proof,{wrongTag:'forge'}).status,'blocked');
  const rotated=structuredClone(hosts);
  rotated[0].identity=fingerprint('restarted');
  assert.equal(run(proof,{hosts:rotated}).status,'blocked');
  assert.throws(()=>run(proof,{hosts:hosts.slice(1)}),/incomplete-live/);
  assert.notEqual(run({...proof,receipts:[{...receipt,control:receipt.approval}]}).status,'resolved');
  assert.equal(run({...proof,observation:{...proof.observation,control:proof.observation.approval}}).status,'blocked');
  for(const patch of [{checkedAt:now+1},{supervisor:{...body.supervisor,healthy:false}},
    {artifacts:{...body.artifacts,core:fingerprint('stale')}},{manifest:fingerprint('other')}]){
    const changed={...body,...patch};
    assert.equal(run({...proof,observation:{body:changed,...keys.approve(changed)}}).status,'blocked');
  }
  const stale=structuredClone(receipt.manifest.payload);
  stale.releases[1].tree=stale.releases[0].tree;
  const manifest=createVersionManifest(stale),alternate={manifest,...keys.approve(manifest)};
  assert.equal(run({...proof,receipts:[alternate]}).reason,'observed-release-drift');
  assert.equal(run({...proof,receipts:[receipt,alternate]}).reason,'ambiguous-composition');
  writeFileSync(join(root,'products/forge/source'),'local change');
  assert.throws(()=>stableSources(root),/unverified-stable-checkout/);
});

test('bootstrap needs explicit signed delegation and loses authority on withdrawal or a different baseline',t=>{
  const snapshot=stableSources(fixture(t,false)),revision=snapshot.targets[0].commit;
  const {keys,run,proof,body}=signed(snapshot);
  const directory=mkdtempSync(join(tmpdir(),'orbit-handover-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const file=join(directory,'stable-release.json');
  const permit=(release,at=now)=>authorizeBootstrap({...snapshot,release},revision,directory,at);
  assert.throws(()=>permit(run()),/handover-required/);
  const delegate={...body,supervisor:{...body.supervisor,handover:delegation}};
  assert.equal(run({...proof,observation:{...proof.observation,body:delegate}}).status,'blocked');
  const record={...proof,observation:{body:delegate,...keys.approve(delegate)}};
  writeFileSync(file,JSON.stringify(record),{mode:0o600});
  const release=run(record);
  assert.throws(()=>permit(release,now+60000),/handover-required/);
  assert.throws(()=>permit({...release,baseline:'other'}),/handover-required/);
  const check=permit(release);
  const observed={manifest:body.manifest,sequence:body.sequence,control:{handover:fingerprint(record.observation)}};
  check(observed);
  for(const patch of [{manifest:'other'},{sequence:1},{control:{}}])
    assert.throws(()=>check({...observed,...patch}),/baseline-drift/);
  writeFileSync(file,JSON.stringify(proof));
  assert.throws(()=>check(observed),/withdrawn/);
});

test('local ownership is explicit, revocable and binds a witness to the observed host and Git baseline',t=>{
  const snapshot=stableSources(fixture(t,false)),revision=snapshot.targets[0].commit;
  const {keys,hosts}=signed(snapshot);
  const source={...snapshot,channels:hosts.length,hosts:fingerprint(hosts)};
  const grant=localAuthority(source,revision);
  assert.throws(()=>localAuthority({...source,channels:7},revision),/invalid-local-observation/);
  assert.throws(()=>localAuthority(source,'wrong'),/invalid-local-observation/);
  const changed=localAuthority({...source,hosts:fingerprint('other')},revision);
  const directory=mkdtempSync(join(tmpdir(),'orbit-local-owner-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const pem=key=>key.export({type:'spki',format:'pem'});
  const base={credentials:{operator:'a'.repeat(64),observer:'b'.repeat(64)},port:19035,
    approver:pem(keys.approver),supervisor:pem(keys.supervisor),
    coordination:{host:'/var/run/postgresql',database:'fixture',user:'fixture',port:5432}};
  const set=config=>writeFileSync(join(directory,'settings.json'),JSON.stringify(validateSettings(config).config),{mode:0o600});
  set(base);
  assert.throws(()=>authorizeLocalOwner(grant,directory),/withdrawn/);
  assert.throws(()=>set({...base,authority:true}),/invalid-control-settings/);
  assert.throws(()=>set({...base,authority:'local-owner',approver:base.supervisor}),/invalid-control-settings/);
  set({...base,authority:'local-owner'});
  const check=authorizeLocalOwner(grant,directory);
  const observed={control:{commit:revision,handover:grant.observation},baseline:revision,sequence:1,manifest:fingerprint('candidate')};
  check(observed);
  for(const patch of [{control:{}},{control:{...observed.control,handover:changed.observation}},
    {baseline:'wrong'},{sequence:0},{manifest:undefined}])
    assert.throws(()=>check({...observed,...patch}),/baseline-drift/);
  set(base);
  assert.throws(()=>check(observed),/withdrawn/);
});

test('issuer exchange binds evidence to the backup, six sources, live listeners and two signers',t=>{
  const snapshot=stableSources(fixture(t,false));
  const {keys,hosts,receipt,run}=signed(snapshot);
  const request={...snapshot,backup:fingerprint('backup'),hosts:fingerprint(hosts),authorities:{approver:'a',supervisor:'b'}};
  const input=worksheet(request);
  assert.equal(input.releases.length,6);
  assert.ok(input.releases.every(row=>row.artifact===null&&row.health===null));
  const tag=()=>true;
  assert.throws(()=>unsignedManifest(request,input,tag),/sequence-required/);
  input.sequence=2;
  assert.throws(()=>unsignedManifest(request,input,tag),/invalid-release-evidence/);
  for(const [i,{path,...row}] of receipt.manifest.payload.releases.entries())input.releases[i]=row;
  for(const key of ['backup','hosts','registry','authorities'])
    assert.throws(()=>unsignedManifest(request,{...input,[key]:null},tag),/worksheet-drift/);
  for(const key of ['commit','branch','tree','artifact','version','tag','health','extra']){
    const copy=structuredClone(input);
    copy.releases[0][key]='wrong';
    assert.throws(()=>unsignedManifest(request,copy,tag),/invalid-release-evidence/);
  }
  assert.throws(()=>unsignedManifest(request,input,()=>false),/invalid-release-evidence/);
  const manifest=unsignedManifest(request,input,tag);
  assert.ok(!manifest.approval&&!manifest.control);
  const record={manifest,...keys.approve(manifest)};
  const observe=(r,options={})=>unsignedObservation(request,r,keys,options.tag??tag,options.hosts??hosts,options.grant,now);
  for(const field of ['approval','control']){
    assert.throws(()=>observe({...record,[field]:null}),/independent-release-signatures/);
  }
  assert.throws(()=>observe(record,{tag:()=>false}),/independent-release-signatures/);
  assert.throws(()=>observe(record,{hosts:hosts.slice(1)}),/listener-drift/);
  const body=observe(record);
  assert.equal(body.supervisor.handover,undefined);
  const proof=value=>({receipts:[record],observation:{body:value,...keys.approve(value)}});
  assert.equal(run(proof(body)).handover,null);
  const grant=observe(record,{grant:true});
  assert.equal(grant.supervisor.handover,delegation);
  const issued=proof(grant);
  assert.equal(run(issued).status,'resolved');
  assert.equal(run(issued,{now:now+60000}).status,'blocked');
  issued.observation.body.supervisor.commit='tampered';
  assert.equal(run(issued).status,'blocked');
});
