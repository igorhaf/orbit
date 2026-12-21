import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,writeFileSync,renameSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mapForgePlanningProject} from './project-map';

const source='10000000-0000-4000-8000-000000000001',target='10000000-0000-4000-8000-000000000002',next='10000000-0000-4000-8000-000000000003';
const map=(id:string)=>JSON.stringify({[source]:id});

test('development uses the explicit atomically published map and fails closed on invalid or missing entries',()=>{
 const dir=mkdtempSync(join(tmpdir(),'orbit-project-map-')),path=join(dir,'api.env');
 const publish=(value:string)=>{const temp=join(dir,'next');writeFileSync(temp,`ORBIT_FORGE_CODEX_PROJECT_MAP=${value}\n`,{mode:0o600});renameSync(temp,path)};
 const env={ORBIT_ENV:'development',ORBIT_API_ENV_FILE:path,ORBIT_FORGE_CODEX_PROJECT_MAP:map(target)};
 try{
  publish(map(target));assert.equal(mapForgePlanningProject(source,env),target);
  publish(map(next));assert.equal(mapForgePlanningProject(source,env),next);
  publish('{}');assert.throws(()=>mapForgePlanningProject(source,env),/sem mapeamento/);
  publish('broken');assert.throws(()=>mapForgePlanningProject(source,env),/Mapeamento inválido/);
  rmSync(path);assert.throws(()=>mapForgePlanningProject(source,env),/Mapeamento indisponível/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('production uses the host environment and does not infer or widen mappings',()=>{
 const env={ORBIT_ENV:'production',ORBIT_API_ENV_FILE:'/nonexistent',ORBIT_FORGE_CODEX_PROJECT_MAP:map(target)};
 assert.equal(mapForgePlanningProject(source,env),target);
 assert.throws(()=>mapForgePlanningProject(next,env),/sem mapeamento/);
 assert.throws(()=>mapForgePlanningProject(source,{...env,ORBIT_FORGE_CODEX_PROJECT_MAP:'{"bad":"id"}'}),/Mapeamento inválido/);
});
