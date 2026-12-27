import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {createVersionManifest,fingerprint,git,head} from '../tools/orbit/generation-baseline.mjs';
import {laboratoryAuthority} from '../tools/orbit/evolution-laboratory.mjs';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';
import {bios} from './bios.mjs';
import {repositoryMatrix,productPromotions} from './repositories.mjs';

function laboratory(t){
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
  const dev=join(root,'products/dev/rumo');
  writeFileSync(join(dev,'source'),'next');
  git(dev,'add','source');
  git(dev,'commit','-m','next');
  return {root,dev,composition};
}

function candidate(root,dev,keys){
  const now=Date.now(),commit=head(dev),tree=git(dev,'rev-parse','HEAD^{tree}'),artifact=fingerprint(tree);
  const payload={operation:'candidate-only',environment:'laboratory',repositoryId:'rumo',origin:fingerprint('baseline'),
    commit,version:'2.0.0',tag:'rumo/2.0.0',artifact,configuration:fingerprint('settings'),files:['source'],
    composition:{tree,hash:fingerprint('image')},gate:fingerprint('integration-gate')};
  const matrix=repositoryMatrix(root).filter(row=>row.stage==='dev').map(row=>{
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

test('Control restricts both Git hops to approved commits with current GRG, integration and HOM evidence',async t=>{
  const {root,dev}=laboratory(t),keys={...laboratoryAuthority(),stage:'laboratory'};
  const {manifest,observed}=candidate(root,dev,keys);
  let homolog;
  const manager=productPromotions({root,keys,observe:()=>({observed,integrationGate:manifest.payload.gate,homolog}),
    withRepositoryLease:(_repo,run)=>run({assertActive:()=>true})});
  const request=to=>{
    const intent={plan:manager.plan('rumo',to),stage:keys.stage,release:manifest.manifestSha256,
      homolog:homolog?fingerprint(homolog):null,expires:Date.now()+30000};
    return {intent,manifest,...keys.approve(intent)};
  };
  const original=head(root);
  assert.throws(()=>productPromotions({root,keys:{...keys,stage:'prod'}}),/unauthorized-supervisor/);
  const rows=repositoryMatrix(root);
  assert.equal(rows.length,16);
  const html=bios(root);
  for(const row of rows){
    assert.ok(html.includes('>'+row.branch+'</code>'));
    assert.ok(html.includes(row.commit));
  }
  assert.ok(html.includes('Há diferenças'));
  assert.ok(!html.includes(root));

  assert.throws(()=>manager.plan('rumo','dev'),/transition/);
  const hom=request('hom');
  await assert.rejects(manager.apply({...hom,control:hom.approval}),/unapproved/);
  const forge=join(root,'products/dev/forge');
  git(forge,'commit','--allow-empty','-m','changed after approval');
  await assert.rejects(manager.apply(hom),/plan-expired/);
  const stale=candidate(root,dev,keys);
  const staleIntent={...request('hom').intent,release:stale.manifest.manifestSha256};
  await assert.rejects(manager.apply({intent:staleIntent,manifest:stale.manifest,...keys.approve(staleIntent)}),/unbound-candidate/);
  observed.healthy=false;
  await assert.rejects(manager.apply(request('hom')),/observation/);
  observed.healthy=true;
  const updated=request('hom');
  const receipt=await manager.apply(updated);
  assert.deepEqual(await manager.apply(updated),receipt);
  assert.equal(receipt.commit,head(dev));
  await assert.rejects(manager.apply(request('prod')),/homolog-required/);
  homolog={digest:fingerprint(receipt),verification:fingerprint('verified'),type:'healthy',target:'homolog',health:{ok:true},
    artifact:manifest.payload.artifact,configuration:manifest.payload.configuration,manifest:manifest.manifestSha256,commit:receipt.commit};
  const prod=request('prod');
  const result=await manager.apply(prod);
  assert.equal(result.published,false);
  assert.equal(git(dev,'rev-parse','refs/heads/rumo'),head(dev));
  assert.equal(manager.plan('rumo','prod').changed,false);
  assert.equal(head(root),original);
});
