import {forgeApi} from '../tools/orbit/host-sources.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {inspectStage,root,stageEnvironment,stagePlans} from './stage-layout.mjs';

const {Client}=createRequire(forgeApi)('pg');
const {runtimes}=JSON.parse(readFileSync(join(root,'orbit.workspace.json')));
const composition=loadComposition(root);
const matrix=composition.components.flatMap(c=>['dev','hom'].map(stage=>({stage,component:c.id,branch:c.branches[stage],
  commit:'a'.repeat(40),tree:'b'.repeat(40)})));
const stages=stagePlans(composition,runtimes,matrix);

test('eight independent hosts keep the stable ports, configuration and data out of previews',()=>{
  assert.equal(stages.length,8);
  const ports=new Set(runtimes.flatMap(r=>[r.webPort,r.apiPort]));
  for(const key of ['slot','app','database','role'])assert.equal(new Set(stages.map(row=>row[key])).size,8);
  for(const stage of stages){
    assert.notEqual(stage.component,'core');
    const api=stageEnvironment(stage,'api'),web=stageEnvironment(stage,'web');
    assert.equal('DATABASE_URL' in web,false);
    for(const [key,file] of [['ORBIT_COMPATIBILITY_REPORT','runtime-compatibility.json'],
      ['ORBIT_PLATFORM_MAINTENANCE_FILE','.platform-maintenance.json']]){
      assert.equal(key in web,false);
      if(stage.component==='workspace'){
        assert.equal(api[key],join(api.ORBIT_ROOT_DIR,'workspace/data/config',file));
        assert.ok(api[key].endsWith('/'+stage.slot+'/data/workspace/data/config/'+file));
      }else assert.equal(key in api,false);
    }
    assert.equal(web.ORBIT_API_PROXY_URL,'http://127.0.0.1:'+stage.apiPort);
    const parsed=new Client({connectionString:api.DATABASE_URL});
    assert.ok(parsed.host.endsWith('/'+stage.slot+'/socket'));
    assert.equal(parsed.database,stage.database);
    assert.equal(parsed.user,stage.role);
    assert.equal(parsed.port,stage.pgPort);
    for(const port of [parsed.port,Number(web.PORT),Number(api.API_PORT)]){
      assert.ok(!ports.has(port));ports.add(port);
    }
    for(const env of [api,web]){
      assert.equal(env.ORBIT_PRODUCT_REPOSITORY_DISPATCH,'disabled');
      assert.equal(env.ORBIT_ALLOW_EXTERNAL_AUTOMATION,'false');
      assert.ok(env.HOME.endsWith('/'+stage.slot+'/home'));
      assert.ok(!('JWT_SECRET' in env)&&!('ORBIT_FORGE_CODEX_SECRET' in env));
    }
  }
  assert.throws(()=>stageEnvironment({...stages[0],stage:'prod'},'api'),/invalid-stage/);
});

test('conflicting ports, alternate branches and Core as a runtime are rejected',()=>{
  const duplicate=structuredClone(runtimes);
  duplicate[1].apiPort=runtimes[0].apiPort+10000;
  assert.throws(()=>stagePlans(composition,duplicate,matrix),/port/);
  const other=structuredClone(matrix);
  other[0].branch='main';
  assert.throws(()=>stagePlans(composition,runtimes,other),/ref-drift/);
  const active=structuredClone(composition);
  active.components.find(c=>c.id==='core').runtime='dev';
  assert.throws(()=>stagePlans(active,runtimes,matrix),/core-cannot-run/);
});

test('receipts distinguish absent, stale, occupied and unsafe local profiles',t=>{
  const base=mkdtempSync(join(tmpdir(),'orbita-stage-check-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const plan=stages.find(p=>p.slot==='forge-hom'),home=join(base,plan.slot);
  assert.equal(inspectStage(plan,base),'absent');
  for(const part of ['','pgdata','socket','data','backups','home','tmp'])mkdirSync(join(home,part),{mode:0o700});
  assert.equal(inspectStage(plan,base),'unverified');
  writeFileSync(join(home,'receipt.json'),JSON.stringify({schema:'orbit.native-stage/1',isolationVerified:true,plan}),{mode:0o400});
  assert.equal(inspectStage({...plan,commit:'d'.repeat(40)},base),'stale');
  writeFileSync(join(home,'pgdata/postmaster.pid'),'');
  assert.equal(inspectStage(plan,base),'in-use');
  const other=stages.find(p=>p.slot==='fixture-dev');
  symlinkSync(home,join(base,other.slot));
  assert.equal(inspectStage(other,base),'unverified');
});

test('a changed HOM needs the matching local Control receipt and no pending transaction',async t=>{
  const {approvedHom}=await import('./prepare-stages.mjs');
  const repo=mkdtempSync(join(tmpdir(),'orbita-stage-hom-'));
  t.after(()=>rmSync(repo,{recursive:true,force:true}));
  const plan=stages.find(p=>p.slot==='workspace-hom'),initial='f'.repeat(40);
  assert.ok(approvedHom(repo,plan,plan.commit));
  assert.ok(!approvedHom(repo,plan,initial));
  const operation='c'.repeat(64);
  const op={component:plan.component,operation,from:'dev',to:'hom',commit:plan.commit,tree:plan.tree,published:false,release:'e'.repeat(64)};
  writeFileSync(join(repo,'orbit-promotion-'+operation+'.json'),JSON.stringify(op),{mode:0o600});
  assert.ok(approvedHom(repo,plan,initial));
  assert.ok(!approvedHom(repo,{...plan,tree:initial},initial));
  assert.ok(!approvedHom(repo,{...plan,component:'forge'},initial));
  writeFileSync(join(repo,'orbit-promotion.pending'),'interrupted');
  assert.ok(!approvedHom(repo,plan,initial));
});

test('DEV preparation requires every verified branch, commit and tree, including Core',async()=>{
  const {verifiedDev}=await import('./inventory.mjs');
  const approved={schemaVersion:1,stage:'dev',compatibility:{status:'passed'},
    components:matrix.filter(r=>r.stage==='dev').map(({component,branch,commit,tree})=>({id:component,branch,commit,tree}))};
  assert.ok(verifiedDev(approved,matrix));
  for(const field of ['commit','tree','branch']){
    const changed=structuredClone(matrix);
    changed.find(r=>r.component==='core'&&r.stage==='dev')[field]='changed';
    assert.equal(verifiedDev(approved,changed),false);
  }
  approved.compatibility.status='failed';
  assert.equal(verifiedDev(approved,matrix),false);
});

test('a newer revision cannot borrow a different host or stage',async()=>{
  const {verifyRevision}=await import('./prepare-stages.mjs');
  const plan=stages[0];
  for(const field of ['component','stage','slot','branch','pgPort','role','database','namespace','app']){
    const old={...plan,commit:'e'.repeat(40),tree:'f'.repeat(40),[field]:'other'};
    assert.throws(()=>verifyRevision(plan,{plan:old}),/stage-profile-drift/);
  }
});

test('an active DEV peer must be local, read-only and bound to the exact database and role',async()=>{
  const {checkLiveIdentity}=await import('./prepare-stages.mjs');
  const dev=stages.find(p=>p.slot==='workspace-dev');
  const state={db:dev.database,role:dev.role,port:dev.pgPort,network:'',local:true,restricted:true,
    namespace:'DEV',readonly:'on',recovery:false};
  checkLiveIdentity(dev,state);
  for(const patch of [{db:'another'},{role:'postgres'},{port:5432},{network:'localhost'},
    {local:false},{restricted:false},{namespace:'HOMOLOG'},{readonly:'off'},{recovery:true}])
    assert.throws(()=>checkLiveIdentity(dev,{...state,...patch}),/wrong-live-dev-identity/);
  assert.throws(()=>checkLiveIdentity({...dev,stage:'hom'},state),/wrong-live-dev-identity/);
});
