import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtempSync,mkdirSync,rmSync,symlinkSync,linkSync,writeFileSync,readFileSync,chmodSync,renameSync} from 'node:fs';
import {candidatePlan,clusterDigest,installAbsent,verifyCandidate} from './hom-database.mjs';

const hom={slot:'workspace-hom',stage:'hom',component:'workspace',branch:'workspace-hom',
  commit:'a'.repeat(40),tree:'b'.repeat(40),namespace:'HOMOLOG',database:'db_hom',role:'app_hom',pgPort:25000};
const dev={...hom,slot:'workspace-dev',stage:'dev',branch:'workspace-dev',
  commit:'c'.repeat(40),tree:'d'.repeat(40),namespace:'DEV',database:'db_dev',role:'app_dev',pgPort:15000};
const step={component:'workspace',from:'dev',to:'hom',source:dev,destination:hom,changed:true};
function scratch(t){
  const base=mkdtempSync(join(tmpdir(),'orbit-prestage-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  return base;
}

test('a candidate uses the DEV revision and keeps all HOM isolation settings',()=>{
  assert.deepEqual(candidatePlan(hom,dev,step),{...hom,commit:dev.commit,tree:dev.tree});
  for(const change of [{component:'forge'},{to:'prod'},{changed:false},{source:{...dev,tree:hom.tree}},
    {destination:{...hom,commit:dev.commit}},{source:{...dev,branch:'workspace'}}])
    assert.throws(()=>candidatePlan(hom,dev,{...step,...change}),/candidate/);
  assert.throws(()=>candidatePlan(hom,dev,undefined),/candidate/);
});

test('offline digest covers data, permissions, names and empty directories and rejects links',t=>{
  const home=scratch(t),file=join(home,'data'),other=join(home,'other');
  const record={schema:'orbit.native-stage/1',plan:hom,isolationVerified:true};
  writeFileSync(file,'one',{mode:0o600});
  const pin=clusterDigest(home);
  verifyCandidate(home,pin,hom,record);
  assert.throws(()=>verifyCandidate(home,pin,dev,record),/profile-drift/);
  assert.throws(()=>verifyCandidate(home,pin,hom,{...record,isolationVerified:false}),/profile-drift/);
  writeFileSync(file,'two');
  assert.throws(()=>verifyCandidate(home,pin,hom,record),/digest-mismatch/);
  writeFileSync(file,'one');
  chmodSync(file,0o400);
  assert.notEqual(clusterDigest(home),pin);
  chmodSync(file,0o600);
  renameSync(file,other);
  assert.notEqual(clusterDigest(home),pin);
  renameSync(other,file);
  mkdirSync(other,{mode:0o700});
  assert.notEqual(clusterDigest(home),pin);
  rmSync(other,{recursive:true});
  assert.equal(clusterDigest(home),pin);
  symlinkSync(file,other);
  assert.throws(()=>clusterDigest(home),/unsafe-candidate/);
  rmSync(other);
  linkSync(file,other);
  assert.throws(()=>clusterDigest(home),/unsafe-candidate/);
});

test('an occupied target survives adoption even when empty',t=>{
  const base=scratch(t),source=join(base,'candidate'),target=join(base,'hom');
  mkdirSync(source,{mode:0o700});
  mkdirSync(target,{mode:0o700});
  writeFileSync(join(source,'marker'),'new',{mode:0o600});
  assert.throws(()=>installAbsent(source,target),/already-exists/);
  writeFileSync(join(target,'marker'),'old',{mode:0o600});
  assert.throws(()=>installAbsent(source,target),/already-exists/);
  assert.equal(readFileSync(join(target,'marker'),'utf8'),'old');
  const pin=clusterDigest(source);
  const fresh=join(base,'absent');
  installAbsent(source,fresh);
  assert.equal(clusterDigest(fresh),pin);
});
