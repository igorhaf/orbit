import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { classifyRuntimeOwnership } from './runtime-ownership.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const path = 'apps/api/src/feature.ts';
const runtimes = [{id:'dev',app:'forge/app'},{id:'prod',app:'workspace/app'},{id:'fixture',app:'products/fixture/app'}];
const copies = [{runtime:'dev',sha256:digest('forge')},{runtime:'prod',sha256:digest('workspace')},{runtime:'fixture',sha256:digest('fixture')}];

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(),'orbit-ownership-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const put = (path,body) => { mkdirSync(dirname(join(root,path)),{recursive:true});writeFileSync(join(root,path),body); };
  const lineage = (base,source,target) => {
    const files = [{path,sourceSha256:digest(source),targetSha256:digest(target)}];
    return {schemaVersion:1,baseRuntime:base,sourceApp:runtimes.find(runtime=>runtime.id===base).app,files,
      sourceSnapshotSha256:digest(JSON.stringify(files.map(file=>({path:file.path,sha256:file.sourceSha256})))),
      reason:'Reviewed product extension',recordedAt:'2026-12-18T03:00:00Z'};
  };
  const writeLineage = events => put('products/fixture/generation.manifest.json',JSON.stringify({generator:'orbit.generate.product',intentionalDivergences:events}));
  return {root,put,lineage,writeLineage,config:{runtimes}};
}

test('current lineage reviews connect every distinct version without assuming unreviewed pairs are compatible',t=>{
  const f=fixture(t);
  f.writeLineage([f.lineage('prod','workspace','fixture')]);
  assert.equal(classifyRuntimeOwnership(f.root,f.config,[{path,copies}])[0].ownership.status,'pending');
  f.writeLineage([f.lineage('prod','workspace','fixture'),f.lineage('dev','forge','fixture')]);
  assert.equal(classifyRuntimeOwnership(f.root,f.config,[{path,copies}])[0].ownership.basis,'product-lineage');
  const changed=copies.map(copy=>copy.runtime==='fixture'?{...copy,sha256:digest('new')}:copy);
  assert.equal(classifyRuntimeOwnership(f.root,f.config,[{path,copies:changed}])[0].ownership.status,'pending');
});

test('explicit runtime ownership requires the exact reviewed copies and current hashed evidence',t=>{
  const f=fixture(t);
  f.put('evidence.json','verified');
  const config={...f.config,runtimeOwnershipReviews:[{path,reason:'Distinct runtime adapters',recordedAt:'2026-12-18T03:00:00Z',
    copies:copies.map(copy=>({...copy,role:'Runtime composition'})),evidence:[{path:'evidence.json',sha256:digest('verified')}]}]};
  assert.equal(classifyRuntimeOwnership(f.root,config,[{path,copies}])[0].ownership.basis,'architecture-review');
  assert.equal(classifyRuntimeOwnership(f.root,config,[{path,copies:copies.slice(0,2)}])[0].ownership.status,'pending');
  f.put('evidence.json','changed');
  const stale=classifyRuntimeOwnership(f.root,config,[{path,copies}])[0].ownership;
  assert.equal(stale.status,'pending');
  assert.equal(stale.staleArchitectureReview,true);
  config.runtimeOwnershipReviews[0].evidence.push('missing-hash.json');
  assert.throws(() => classifyRuntimeOwnership(f.root,config,[{path,copies}]), /Malformed runtime ownership evidence/);
});

test('the independent layout keeps exact historical owners without accepting a different host or content',t=>{
  const f=fixture(t);
  const config={runtimes:[{id:'dev',app:'products/forge'},{id:'prod',app:'products/workspace'},runtimes[2]]};
  const events=[f.lineage('prod','workspace','fixture'),f.lineage('dev','forge','fixture')];
  f.writeLineage(events);
  const inspect=versions=>classifyRuntimeOwnership(f.root,config,[{path,copies:versions}])[0].ownership.status;
  assert.equal(inspect(copies),'reviewed');
  assert.equal(inspect([{...copies[0],sha256:digest('new')},...copies.slice(1)]),'pending');
  f.writeLineage([{...events[0],sourceApp:'forge/app'}]);
  assert.throws(()=>inspect(copies),/Invalid lineage source identity/);
});
