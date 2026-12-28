import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeFileSync,readFileSync,mkdtempSync,rmSync,mkdirSync,symlinkSync} from 'node:fs';
import {contextFiles,verifyPublished} from './context-export.mjs';
import {execFileSync} from 'node:child_process';
import {checkCatalog,checkRegistration,matchBinding,extendMap,linkProjects,checkDispatchHost,developmentPolicy} from './project-bindings.mjs';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {publishPlanningMap,planningMapPlan} from '../tools/orbit/planning-map.mjs';

test('stable platform hosts serve product Goals while HOM only validates',()=>{
  const composition=loadComposition(join(import.meta.dirname,'..'));
  for(const stage of ['dev','hom','other',''])assert.throws(()=>checkDispatchHost(stage,'prod'),/dispatch-stage/);
  for(const stage of ['prod',undefined])assert.doesNotThrow(()=>checkDispatchHost(stage,'prod'));
  assert.throws(()=>checkDispatchHost(undefined,'hom'),/dispatch-stage/);
  for(const id of ['example-b','fixture'])composition.components.push({id,branches:{dev:id+'-dev',hom:id+'-hom',prod:id}});
  const matrix=composition.components.flatMap(({id})=>['dev','hom','prod'].map(stage=>({
    component:id,stage,commit:((id==='workspace'&&stage==='dev')||(id==='forge'&&stage!=='prod')?'b':'a').repeat(40)
  })));
  for(const id of ['example-b','fixture']){
    const policy=developmentPolicy(composition,matrix,id);
    assert.equal(policy.generation,'goal');
    assert.equal(policy.hostStage,'prod');
    assert.equal(policy.surface,'workspace');
    assert.equal(policy.executor,'forge');
    assert.deepEqual(policy.platformBranches,['core','forge','workspace']);
    assert.equal(policy.writeScope,'goal-branch');
    assert.deepEqual(policy.bases,[id+'-dev',id+'-hom']);
    assert.equal(policy.integrateInto,id+'-dev');
    assert.equal(policy.homologation,'validation-only');
    assert.deepEqual(policy.promotions.map(p=>p.waiting),[['workspace'],['forge']]);
  }
  for(const id of ['core','forge'])assert.equal(developmentPolicy(composition,matrix,id).generation,'predictive-board-only');
  assert.throws(()=>developmentPolicy(composition,matrix,'unknown'),/unknown-development-target/);
});

test('registration checks the entire catalog before probing a route without a usable commit',async()=>{
  const components=loadComposition(join(import.meta.dirname,'..')).components.map(c=>({...c,remote:'git@example.test:org/'+c.id+'.git'}));
  const supervisor={repository:'orbit',branch:'main',remote:'origin'};
  const repositories=components.map(c=>({component_id:c.id,project_environment_id:c.projectEnvironmentId,
    checkout_path:c.checkout,dev_branch:c.branches.dev,hom_branch:c.branches.hom,prod_branch:c.branches.prod,remote_url:c.remote}));
  checkCatalog(components.map(c=>({...c,remote:null})),{supervisor,
    repositories:repositories.map(row=>({...row,remote_url:null}))});
  const url='/environment-management/repositories';
  const calls=[];
  const check=(catalog,status)=>checkRegistration(components,async(...args)=>{
    calls.push(args);
    return args[2]==='GET'?catalog:status;
  });
  for(const catalog of [null,{supervisor:{...supervisor,branch:'dev'},repositories},
    {supervisor,repositories:repositories.slice(1)},{supervisor,repositories:[...repositories,repositories[0]]},
    ...['dev_branch','hom_branch','prod_branch','project_environment_id','checkout_path','remote_url'].map(field=>({
      supervisor,repositories:[...repositories.slice(0,-1),{...repositories.at(-1),[field]:'different'}]})),
    {supervisor,repositories:[...repositories.slice(0,-1),{...repositories.at(-1),remote_url:null}]}]){
    calls.length=0;
    await assert.rejects(check(catalog,400),/workspace/);
    assert.deepEqual(calls,[[url,undefined,'GET']]);
  }
  for(const [status,route] of [[400,'invalid-input-rejected'],[401,'unauthorized'],[403,'forbidden'],
    [404,'route-not-found'],[503,'unexpected-response'],[201,'unexpected-response']]){
    calls.length=0;
    assert.deepEqual(await check({supervisor,repositories},status),{catalog:components.length,route,status});
    assert.deepEqual(calls,[[url,undefined,'GET'],[url+'/workspace/project',{},'POST',true]]);
  }
});

test('staging preserves prior mappings, requires exact projects and refuses collisions',t=>{
  const base=mkdtempSync(join(tmpdir(),'orbit-map-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const file=join(base,'api.env');
  const sourceId=randomUUID(),targetId=randomUUID();
  const prior={[randomUUID()]:randomUUID()};
  const name='workspace DEV',path='/orbit/products/dev/workspace';
  const project={id:targetId,name,local_path:path,is_internal_orbit:true};
  assert.equal(matchBinding([project],path,name,true),targetId);
  assert.equal(matchBinding([],path,name,true),null);
  for(const change of [{name:'x'},{local_path:'/orbit'},{is_internal_orbit:false}])
    assert.throws(()=>matchBinding([{...project,...change}],path,name,true),/conflict/);
  const plans=[{sourceId,targetId}];
  const next=extendMap(prior,plans);
  assert.deepEqual(next,{...prior,[sourceId]:targetId});
  assert.deepEqual(extendMap(next,plans),next);
  assert.throws(()=>extendMap(prior,[...plans,...plans]),/ambiguous/);
  assert.throws(()=>extendMap(prior,[{sourceId,targetId:null}]),/incomplete/);
  assert.throws(()=>extendMap(next,[{sourceId,targetId:randomUUID()}]),/conflict/);
  const original='KEEP=this\nORBIT_FORGE_CODEX_PROJECT_MAP='+JSON.stringify(prior)+'\n';
  writeFileSync(file,original);
  publishPlanningMap(file,original,next);
  assert.equal(readFileSync(file,'utf8'),'KEEP=this\nORBIT_FORGE_CODEX_PROJECT_MAP='+JSON.stringify(next)+'\n');
  assert.throws(()=>publishPlanningMap(file,original,prior),/changed/);
});

test('the general planner may preserve a mapped context but never provision its folder in Forge',()=>{
  const source={id:randomUUID(),email:'a@example.test',isRoot:true,environments:['orbit'],
    path:'/orbit/.orbit/local/workspace/repository-context/workspace/'+'c'.repeat(40)};
  const target={id:randomUUID(),email:source.email,path:'/orbit/products/dev/workspace'};
  const components=[{id:'workspace',projectEnvironmentId:'orbit',devCheckout:'products/dev/workspace'}];
  const check=(s=source,t=target,map={[source.id]:target.id})=>planningMapPlan([s],[t],map,'/orbit',components);
  assert.equal(check().kept.length,1);
  for(const plan of [check(source,target,{}),check({...source,environments:['core']}),check(source,{...target,path:source.path}),
    check(source,{...target,email:'b@example.test'}),check({...source,path:source.path+'/x'})]){
    assert.equal(plan.blocked.length,1);
    assert.equal(plan.changes.length,0);
  }
});


test('context selection reads only committed descriptors, omits machine data and rejects symlinks',t=>{
  const dir=mkdtempSync(join(tmpdir(),'context-export-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('/usr/bin/git',['-c','user.name=Fixture','-c','user.email=f@example.test','-c','core.hooksPath=/dev/null',...args],
    {encoding:'utf8',cwd:dir,env:{PATH:'/usr/bin:/bin',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1'}}).trim();
  git('init','-q','-b','core-dev');
  mkdirSync(join(dir,'.orbit/rules'),{recursive:true});
  writeFileSync(join(dir,'.orbit/orbit.yaml'),'permissions: [filesystem.read]\n');
  writeFileSync(join(dir,'core-version.json'),'{}');
  writeFileSync(join(dir,'.orbit/rules/example.md'),'token=synthetic-test-placeholder\n');
  writeFileSync(join(dir,'.env'),'not selected');
  git('add','.');
  git('commit','-q','-m','fixture');
  const commit=git('rev-parse','HEAD');
  writeFileSync(join(dir,'core-version.json'),'dirty edits');
  const files=contextFiles(dir,commit,'core');
  assert.equal(files.get('core-version.json').bytes.toString(),'{}');
  assert.equal(files.has('.env'),false);
  assert.equal(files.get('.orbit/rules/example.md').redacted,true);
  assert.equal(files.get('.orbit/rules/example.md').bytes.toString().includes('synthetic-test-placeholder'),false);
  writeFileSync(join(dir,'.orbit/orbit.yaml'),'project_context:\n  documentation: [.env]\n');
  git('add','.orbit/orbit.yaml');
  git('commit','-q','-m','invalid');
  assert.throws(()=>contextFiles(dir,git('rev-parse','HEAD'),'core'),/invalid-context/);
  git('restore','--source='+commit,'--','.orbit/orbit.yaml');
  rmSync(join(dir,'core-version.json'));
  symlinkSync('.env',join(dir,'core-version.json'));
  git('add','.');
  git('commit','-q','-m','invalid-link');
  assert.throws(()=>contextFiles(dir,git('rev-parse','HEAD'),'core'),/invalid-context/);
});

test('a private export must match the exact commit, resources, index and permissions before linking',t=>{
  const base=mkdtempSync(join(tmpdir(),'orbit-published-context-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const commit='a'.repeat(40),dir=join(base,'core',commit);
  mkdirSync(dir,{recursive:true,mode:0o700});
  const manifest={component:'core',commit},receipt=JSON.stringify(manifest)+'\n';
  const index=[{id:'core',commit,receipt:createHash('sha256').update(receipt).digest('hex')}];
  const files=new Map([['file',{bytes:Buffer.from('fixture')}]]);
  const verify=()=>verifyPublished(base,[{manifest,files}]);
  const put=(path,text,mode=0o400)=>writeFileSync(path,text,{mode,flag:'wx'});
  put(join(base,'current.json'),JSON.stringify(index));
  put(join(dir,'receipt.json'),receipt);
  assert.throws(verify,/missing-context/);
  put(join(dir,'file'),'fixture');
  verify();
  put(join(dir,'other'),'x');
  assert.throws(verify,/extra-context/);
  rmSync(join(dir,'other'));
  rmSync(join(dir,'file'));
  put(join(dir,'file'),'changed');
  assert.throws(verify,/changed-context/);
  rmSync(join(dir,'file'));
  put(join(dir,'file'),'fixture',0o600);
  assert.throws(verify,/unsafe-published/);
  rmSync(join(dir,'file'));
  symlinkSync(join(dir,'receipt.json'),join(dir,'file'));
  assert.throws(verify,/unsafe-published/);
});

test('dispatch verifies restrictive pins before exposing a project and resumes after a concurrent edit',t=>{
  const base=mkdtempSync(join(tmpdir(),'orbit-link-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const file=join(base,'api.env'),pins=join(base,'dispatch.json');
  const prior={[randomUUID()]:randomUUID()};
  const original='KEEP=true\nORBIT_FORGE_CODEX_PROJECT_MAP='+JSON.stringify(prior)+'\n';
  writeFileSync(file,original,{mode:0o600});
  const plans=[{id:'workspace',sourceId:randomUUID(),targetId:randomUUID(),
    dev:{component:'workspace',stage:'dev',branch:'workspace-dev',commit:'a'.repeat(40)}}];
  const link=(recheck,content=original)=>linkProjects(base,plans,prior,file,content,recheck);
  assert.throws(()=>link(()=>false),/invalid-dev-dispatch/);
  assert.throws(()=>readFileSync(pins),{code:'ENOENT'});
  assert.equal(readFileSync(file,'utf8'),original);
  const concurrent='NEW=true\n'+original;
  let calls=0;
  assert.throws(()=>link(()=>{
    if(++calls===1)writeFileSync(file,concurrent);
    return true;
  }),/binding-drift/);
  assert.equal(readFileSync(file,'utf8'),concurrent);
  const stored=readFileSync(pins,'utf8');
  plans[0].dev.commit='b'.repeat(40);
  assert.throws(()=>link(()=>true,concurrent),/invalid-dev-dispatch/);
  assert.equal(readFileSync(file,'utf8'),concurrent);
  plans[0].dev.commit='a'.repeat(40);
  const next=link(()=>true,concurrent);
  const result=concurrent.replace(JSON.stringify(prior),JSON.stringify(next));
  assert.equal(readFileSync(file,'utf8'),result);
  assert.deepEqual(linkProjects(base,plans,next,file,result,()=>true),next);
  assert.equal(readFileSync(pins,'utf8'),stored);
});
