import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeFileSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {matchBinding,extendMap} from './project-bindings.mjs';
import {publishPlanningMap,planningMapPlan} from '../tools/orbit/planning-map.mjs';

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
    path:'/orbit/workspace/data/repository-context/workspace/'+'c'.repeat(40)};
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
