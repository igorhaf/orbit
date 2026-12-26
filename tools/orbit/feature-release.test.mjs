import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFileSync,readFileSync,existsSync,unlinkSync} from 'node:fs';
import {featureLaboratory} from './feature-laboratory.mjs';
import {git,head,fingerprint} from './generation-baseline.mjs';
import {digest} from './ucs-contract.mjs';
import {featurePath} from './feature-workspace.mjs';
import {releaseLaboratory,releasePreview} from './feature-release-laboratory.mjs';

const laboratory=async(t,delta)=>releaseLaboratory(t,await featureLaboratory(t),delta);

test('N15–N18 · DEV feature candidate and exact evidence',{timeout:90000},async t=>{
  const {lab,release,initial,home,inventory,env,work,repo,modify,complete,simulationRequest}=await laboratory(t);
  const first=await release.prepare();
  assert.equal(first.type,'prepared');
  assert.deepEqual(first.targets,['api','web']);
  const {branch}=first;
  await t.test('N15 · reuse by Goal and revision, ownership and busy worktree',async()=>{
    assert.equal((await release.prepare()).digest,first.digest);
    assert.ok(branch.startsWith('goal/'+lab.scope.projectId+'/'+initial.goal+'-'));
    const foreign=join(work('api'),'local.txt');
    writeFileSync(foreign,'local');
    await assert.rejects(release.prepare(),/preserve-worktree/);
    assert.equal(readFileSync(foreign,'utf8'),'local');
    unlinkSync(foreign);
    await assert.rejects(release.commit('api'),/feature-incomplete/);
  });
  await t.test('N16 · two worktrees, one reused component and unrelated changes',async()=>{
    const other=repo('catalog');
    writeFileSync(join(other.path,'pending.txt'),'pending');
    assert.ok(!existsSync(work('catalog')));
    assert.equal(git(other.path,'branch','--list',branch),'');
    assert.equal(git(work('api'),'branch','--show-current'),branch);
    assert.equal(git(work('web'),'branch','--show-current'),branch);
    await complete();
    await assert.rejects(release.commit('catalog'),/not-prepared/);
    modify('api');
    modify('web');
    env.block='review';
    await assert.rejects(release.commit('api'),/missing-integration-review/);
    env.block=null;
    const api=await release.commit('api');
    assert.equal((await release.commit('api')).commit,api.commit);
    await assert.rejects(release.seal(),/partial-composition/);
    const web=await release.commit('web');
    for(const item of [api,web]){
      const cwd=repo(item.repository).path;
      assert.equal(git(cwd,'rev-parse',branch+'^'),item.base);
      const log=git(cwd,'log','-1','--format=%B',item.commit);
      assert.ok(log.includes('Feature-Goal: '+initial.goal));
      assert.ok(lab.selection.members.every(id=>log.includes(id+'@1')));
      assert.equal(head(cwd),item.base);
    }
    assert.equal(readFileSync(join(other.path,'pending.txt'),'utf8'),'pending');
  });
  await t.test('N18 · incomplete GRG and repeated signer cannot tag',async()=>{
    env.block='web';
    await assert.rejects(release.seal(),/mandatory-evidence/);
    env.block=null;
    env.corrupt=true;
    await assert.rejects(release.seal(),/unverified-global-approval/);
    env.corrupt=false;
    env.checked.length=0;
    assert.ok(inventory.every(component=>!git(component.path,'tag','-l')));
  });
  await t.test('N17 · candidate, composition, local tags and replay',async()=>{
    const sealed=await release.seal();
    assert.equal(sealed.type,'candidate');
    assert.deepEqual(env.checked,['api','web','catalog']);
    const tally=env.checked.length;
    assert.equal((await release.seal()).id,sealed.id);
    assert.equal(env.checked.length,tally);
    const payload=JSON.parse(readFileSync(join(home,initial.goal,sealed.id+'.json'))).payload;
    assert.equal(payload.components.length,3);
    assert.equal(sealed.tagObjects.length,2);
    for(const tag of sealed.tagObjects)assert.equal(git(repo(tag.repository).path,'rev-parse','refs/tags/'+sealed.tag),tag.object);
    assert.equal(payload.changes.length,2);
    assert.equal(payload.runs.length,4);
    assert.equal(payload.transition.operationalAuthority,false);
    assert.equal(new Set(payload.runs.map(item=>item.evr)).size,4);
    assert.equal(payload.components.at(-1).release.commit,repo('catalog').base);
    for(const item of payload.changes){
      const path=repo(item.repository).path;
      assert.equal(git(path,'rev-parse',sealed.tag+'^{commit}'),item.commit);
      assert.ok(git(path,'tag','-l',sealed.tag,'--format=%(contents)').includes(sealed.id));
    }
    assert.equal(git(repo('catalog').path,'tag','-l'),'');
    assert.equal((await release.status()).candidate,sealed.id);
    const savedFile=join(home,initial.goal,sealed.id+'.json');
    const approved=readFileSync(savedFile,'utf8');
    const tampered=JSON.parse(approved);
    tampered.payload.artifact=fingerprint('tampered');
    writeFileSync(savedFile,JSON.stringify(tampered));
    await assert.rejects(release.seal(),/altered-manifest/);
    writeFileSync(savedFile,approved);
    assert.equal((await release.status()).commits.length,2);
    const request={manifest:sealed.id,artifact:sealed.artifact,homolog:'missing',authorization:'missing'};
    await assert.rejects(release.simulate({...request,artifact:digest('other')}),/not-exact-candidate/);
    await assert.rejects(release.simulate(request),/missing-simulation-gate/);
    assert.equal((await release.status()).promotion,'blocked');
    const grant=simulationRequest;
    const approvals=await grant();
    await assert.rejects(release.simulate({...approvals,authorization:approvals.homolog}),/missing-simulation-gate/);
    await assert.rejects(release.simulate(approvals),/missing-simulation-gate/);
    const applied=await release.simulate(await grant());
    assert.equal(applied.published,false);
    assert.equal(applied.operationalAuthority,false);
    assert.equal((await release.status()).promotion,'simulated');
    const rollback=await release.rollback();
    assert.deepEqual(rollback.to,payload.rollback);
    assert.equal(rollback.published,false);
    env.dependent=true;
    await assert.rejects(release.close(),/unfinished-or-dependent/);
    env.dependent=false;
    const transient=join(work('api'),'keep.txt');
    writeFileSync(transient,'concurrent');
    await assert.rejects(release.close(),/preserve-worktree/);
    assert.equal(readFileSync(transient,'utf8'),'concurrent');
    unlinkSync(transient);
    const archived=await release.close();
    assert.equal(archived.retained,true);
    assert.equal(archived.digest,(await release.close()).digest);
    assert.ok(existsSync(work('api')));
    assert.equal((await release.status()).status,'closed');
    await assert.rejects(release.prepare(),/journey-sealed/);
    env.authorized=false;
    await assert.rejects(release.status(),/release-forbidden/);
    env.authorized=true;
  });
  assert.ok(inventory.every(item=>git(item.path,'rev-parse','refs/heads/prod')===item.base));
  await t.test('N15 · reopening requires approval of a new Goal revision and preserves prior refs',async()=>{
    await lab.pool.query("UPDATE cards SET description='Reopen' WHERE id=$1",[lab.ids.A]);
    await assert.rejects(release.prepare(),/unresolved-context/);
    const revision=await lab.approve();
    assert.equal(revision.version,2);
    const second=await release.prepare();
    assert.equal(second.branch,branch+'-r2');
    assert.equal(second.goal,initial.goal);
    assert.equal(git(repo('api').path,'rev-parse',branch),head(work('api')));
    assert.equal(git(repo('api').path,'rev-parse',second.branch),repo('api').base);
  });
});

test('N18 · diagnostic without a delta records versions only',async t=>{
  const {inventory,release}=await laboratory(t,[]);
  const noop=await release.prepare();
  assert.equal(noop.type,'unchanged');
  assert.equal(noop.branch,null);
  assert.equal(noop.release,null);
  assert.equal(noop.versions.length,3);
  assert.equal((await release.prepare()).digest,noop.digest);
  await assert.rejects(release.seal(),/commits-required/);
  for(const item of inventory){
    assert.equal(git(item.path,'rev-list','--count','--all'),'1');
    assert.equal(git(item.path,'worktree','list','--porcelain').match(/^worktree /gm).length,1);
    assert.equal(git(item.path,'tag','-l'),'');
  }
  await release.close();
});

test('N17 · branch and release projection in the authenticated Workspace DEV',async t=>{
  const {origin,access,lab,close}=await releasePreview();
  t.after(close);
  const route=origin+featurePath;
  const post=(url,body,cookie='',from=origin)=>fetch(url,{method:'POST',redirect:'manual',headers:{origin:from,cookie},body});
  assert.equal((await fetch(route)).status,403);
  const response=await post(origin+'/workspace',new URLSearchParams({code:access}));
  assert.equal(response.status,303);
  const cookie=response.headers.get('set-cookie').split(';')[0];
  const get=()=>fetch(route,{headers:{cookie}});
  const html=await (await get()).text();
  const token=html.match(/name="token" value="([^"]+)"/)[1];
  const {primary,members,feature}=lab.selection;
  const form=new URLSearchParams({op:'preview',token,feature,primary});
  for(const member of members)form.append('members',member);
  const answer=await post(route,form,cookie);
  const page=await answer.text();
  assert.equal(answer.status,200,page.slice(-240));
  assert.match(page,/Entrega da jornada/);
  assert.match(page,/goal\/[a-f0-9-]+\//);
  assert.match(page,/Manifesto integrado/);
  assert.match(page,/Simulada em DEV/);
  assert.match(page,/api<code>[a-f0-9]{40}/);
  assert.match(page,/web<code>[a-f0-9]{40}/);
  t.diagnostic('Workspace DEV HTTP · branch, duas bases, commits, versão candidata, hash e promoção simulada');
});

test('N15 N18 · concurrent writes and grant revocation, recovery without deleting other work',async t=>{
  const {release,repo,work,modify,env,complete,lab,initial}=await laboratory(t,['api']);
  const requests=await Promise.allSettled([release.prepare(),release.prepare()]);
  assert.ok(requests.some(row=>row.status==='fulfilled'));
  const started=requests.find(row=>row.status==='fulfilled').value;
  const branch=started.branch;
  const api=repo('api');
  assert.equal(git(api.path,'worktree','list','--porcelain').match(/^worktree /gm).length,2);
  git(api.path,'branch','auxiliary',api.base);
  git(api.path,'branch','-m','dev','dev-held');
  try{await assert.rejects(release.prepare(),/repository-drift/);}
  finally{git(api.path,'branch','-m','dev-held','dev');}
  assert.equal(git(api.path,'rev-parse','auxiliary'),api.base);
  assert.equal((await release.prepare()).branch,branch);
  await complete();
  const proof=await lab.service.preview(lab.selection);
  const id=proof.runs[lab.ids.A].executionId;
  lab.state.revoked.add(id);
  await assert.rejects(release.commit('api'),/unresolved-context/);
  lab.state.revoked.delete(id);
  modify('api');
  const concurrent=join(work('api'),'unrelated.md');
  writeFileSync(concurrent,'mine');
  await assert.rejects(release.commit('api'),/unrelated-changes/);
  assert.equal(head(work('api')),api.base);
  unlinkSync(concurrent);
  await release.commit('api');
  env.cache=[{id:'web'}];
  await assert.rejects(release.seal(),/untrusted-cache/);
  env.cache=[];
  const sealed=await release.seal();
  const file=join(work('api'),'feature.txt');
  writeFileSync(file,'modified after review');
  await assert.rejects(release.seal(),/preserve-worktree/);
  assert.equal(readFileSync(file,'utf8'),'modified after review');
  writeFileSync(file,api.content);
  env.now+=300001;
  await assert.rejects(release.simulate({manifest:sealed.id,artifact:sealed.artifact,authorization:null,homolog:null}),
    /expired-or-drifted/);
  assert.equal((await release.status()).promotion,'blocked');
  assert.equal((await release.status()).published,false);
  assert.equal((await release.status()).goal,initial.goal);
});
