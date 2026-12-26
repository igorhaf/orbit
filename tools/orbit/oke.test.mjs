import test from 'node:test';
import assert from 'node:assert/strict';
import {canonical,digest} from './ucs-contract.mjs';
import {knowledgeLaboratory,catalog} from './oke-laboratory.mjs';
import {knowledgeEngine} from './oke.mjs';
import {registryRules,impactedSubjects,reviewedContract} from './oke-sources.mjs';
import {impactDigest} from './impact-evidence.mjs';

test('T32 - registered authorities, immutable pins, localized update and exact historical replay', {timeout:60000},async t=>{
  const {pool,registry:engine,state,host,notification,commit,flush}=await knowledgeLaboratory(t);
  const initial=commit(2);
  const event=notification('contract','checkout');
  const first=await engine.publish(event);
  assert.deepEqual(first.affected.map(row=>row.subject),['checkout','guard','map','guide']);
  assert.equal((await engine.publish(event)).replayed,true);
  await assert.rejects(engine.publish({...event,cause:digest('other')}),/conflicting-knowledge-event/);
  await assert.rejects(engine.slice(['guide'],host),/unconfirmed-knowledge/);
  assert.equal((await flush()).length,4);
  const released=await engine.slice(['guide'],host);
  assert.equal(released.items.length,4);
  const before=await engine.inspect('checkout');
  assert.equal(before.origin.commit,initial);
  assert.equal(before.stale,false);
  const note=await engine.publish(notification('decision','note'));
  const quantity=await engine.publish(notification('domain','cost'));
  assert.equal((await flush()).length,2);
  const oldNote=await engine.inspect('note');
  const oldDomain=await engine.inspect('cost');
  const otherHead=commit(2,'changed unrelated field');
  const noChange=await engine.publish(notification('contract','checkout'));
  assert.deepEqual(noChange.unchanged,['checkout']);
  assert.deepEqual(noChange.affected,[]);
  assert.deepEqual(noChange.invalidated,[]);
  assert.equal(await flush().then(list=>list.length),0);
  assert.notEqual(initial,otherHead);
  const latest=commit(5);
  await assert.rejects(engine.slice(['guide'],host),/revoked-source/);
  state.traces.length=0;
  const update=notification('contract','checkout');
  const requests=await Promise.all([engine.publish(update),engine.publish(update)]);
  const refreshed=requests.find(row=>!row.replayed);
  assert.equal(requests.filter(row=>row.replayed).length,1);
  assert.deepEqual(state.traces,['checkout','guard','map','guide']);
  assert.deepEqual(refreshed.affected.map(row=>row.subject),state.traces);
  assert.deepEqual(refreshed.invalidated,first.affected.map(row=>row.hash).sort());
  assert.ok(refreshed.affected.every(item=>item.version===2));
  assert.equal((await flush()).length,4);
  const current=await engine.slice(['guide'],host);
  const replay=await engine.slice(['guide'],host,{historical:released.manifest});
  assert.deepEqual(replay.items,released.items);
  assert.notEqual(replay.hash,current.hash);
  assert.equal(current.items.at(-1).statements[0],'minimum = 5');
  assert.equal(replay.items.at(-1).statements[0],'minimum = 2');
  const prior=await engine.inspect('checkout',1),after=await engine.inspect('checkout');
  assert.equal(prior.stale,true);
  assert.equal(after.stale,false);
  assert.equal(after.previous,before.record);
  assert.equal(after.origin.commit,latest);
  assert.equal(after.source,update.cause);
  assert.equal((await engine.inspect('note')).hash,oldNote.hash);
  assert.equal((await engine.inspect('cost')).hash,oldDomain.hash);
  assert.equal(note.affected[0].version,1);
  assert.equal(quantity.affected[0].version,1);
  const selected=await engine.slice(['guide','note','cost'],host,{purpose:'export',query:'minimum'});
  assert.deepEqual(selected.items.map(row=>row.subject),state.traces);
  assert.doesNotMatch(canonical(selected),/private-marker|reviewed-by-human|extra|pending|out-of-scope/);
  await assert.rejects(engine.slice(['guide'],host,{maxBytes:100}),/knowledge-budget/);
  await assert.rejects(engine.slice(['guide'],{...host,actorId:'visitor'}),/invalid-knowledge-request/);
  await assert.rejects(engine.slice(['guide'],{...host,aclVersion:'new'},{historical:released.manifest}),/different-audience/);
  assert.equal((await pool.query('SELECT count(*)::int n FROM orbit_ucs.oke_revision')).rows[0].n,10);
  const manual=await engine.reconcile('note');
  assert.equal(manual.status,'reconciled');
  state.revoke.add(before.approval);
  await assert.rejects(engine.slice(['guide'],host,{historical:released.manifest}),/revoked-source/);
  state.access=false;
  await assert.rejects(engine.inspect('note'),/knowledge-denied/);
  await assert.rejects(engine.slice(['guide'],host),/knowledge-denied/);
  t.diagnostic(JSON.stringify({contract:[initial,latest],nodes:current.items.length,stale:refreshed.invalidated.length,
    keptNotes:1,independent:1,original:released.manifest,updated:current.manifest,review:after.record}));
});

test('T32 - domain ownership, human review, atomic graph, replay, access and invalidation from learning',{timeout:60000},async t=>{
  const lab=await knowledgeLaboratory(t);
  const {state,pool,registry,host,notification,flush,commit,scope}=lab;
  commit(3);
  const send=(kind,id)=>registry.publish(notification(kind,id));
  const pending=await send('decision','meaning');
  assert.equal(pending.proposals.length,1);
  assert.equal(pending.affected.length,0);
  await assert.rejects(registry.inspect('meaning'),/unavailable-knowledge/);
  state.propose=false;
  const settled=await send('decision','meaning');
  assert.equal(settled.affected.length,1);
  state.domainActive=false;
  await assert.rejects(send('domain','cost'),/inactive-domain/);
  state.domainActive=true;
  const event=notification('domain','cost');
  const pair=await Promise.all([registry.publish(event),registry.publish({...event,id:digest(['other',event.id])})]);
  assert.deepEqual(pair.map(entry=>entry.affected.length).sort(),[0,1]);
  const model=await send('model','proposal');
  await flush();
  const stock=await registry.slice(['cost'],host);
  assert.equal(stock.items[0].statements[0],'amount = 8');
  assert.doesNotMatch(JSON.stringify(stock),/private-/);
  state.domainActive=false;
  await assert.rejects(registry.slice(['cost'],host),/revoked-source/);
  state.domainActive=true;
  await pool.query("UPDATE public.oke_inventory SET amount=11 WHERE id='part'");
  state.epoch++;
  const price=await send('domain','cost');
  assert.equal(price.invalidated[0],stock.items[0].hash);
  assert.deepEqual(price.affected.map(row=>row.subject),['cost']);
  state.model='2.0';
  state.epoch--;
  await assert.rejects(send('model','proposal'),/stale-or-ambiguous-source/);
  state.epoch++;
  const revision=await send('model','proposal');
  assert.equal(revision.affected[0].version,2);
  assert.equal(revision.invalidated[0],model.affected[0].hash);
  state.reject='map';
  const root=notification('contract','checkout');
  await assert.rejects(registry.publish(root),/unconfirmed-origin/);
  const count=async()=>Number((await pool.query("SELECT count(*) FROM orbit_ucs.oke_revision WHERE subject IN ('checkout','guard')")).rows[0].count);
  assert.equal(await count(),0);
  state.reject=null;
  const branch=await registry.publish(root);
  assert.equal(await count(),2);
  await flush();
  const before=await registry.slice(['guide'],host);
  const reaction={scope,reason:'failed-validation',revision:digest('independent-test-1'),contexts:[digest('ctx')]};
  await assert.rejects(registry.invalidate({...reaction,scope:{...scope,workspaceId:'foreign'}},()=>[]),/invalid-feedback/);
  await assert.rejects(registry.invalidate(reaction,()=>[digest('absent')]),/foreign-feedback/);
  const resolve=()=>[branch.affected.find(row=>row.subject==='map').hash];
  assert.equal((await registry.invalidate(reaction,resolve)).length,2);
  assert.deepEqual(await registry.invalidate(reaction,resolve),[]);
  await assert.rejects(registry.slice(['guide'],host),/stale-knowledge/);
  assert.equal((await registry.inspect('guard')).stale,false);
  assert.equal((await registry.inspect('map')).stale,true);
  assert.equal((await registry.inspect('guide')).stale,true);
  const restored=(await registry.slice(['guide'],host,{historical:before.manifest})).items;
  assert.deepEqual(restored,before.items);
  await assert.rejects(registry.slice(['cost'],{...host,authorize:()=>false}),/Unauthorized|unavailable|empty|revoked/);
  const other=knowledgeEngine({...lab.config,scope:{...scope,projectId:'another'}});
  await assert.rejects(other.inspect('cost'),/unavailable-knowledge/);
  await assert.rejects(other.publish(event),/invalid-knowledge-event/);
  const unsafe=knowledgeEngine({...lab.config,resolve:async request=>({
    ...await lab.config.resolve(request),scope:{...scope,workspaceId:'wrong'}
  })});
  await assert.rejects(unsafe.publish(notification('decision','note')),/untrusted-origin/);
  const altered=knowledgeEngine({...lab.config,resolve:async request=>({
    ...await lab.config.resolve(request),facts:{note:'new',payload:'unreviewed'}
  })});
  await assert.rejects(altered.publish(notification('decision','note')),/invalid-fields/);
  await assert.rejects(pool.query("DELETE FROM orbit_ucs.oke_revision WHERE subject='cost'"),/append.only/);
  t.diagnostic('PostgreSQL · projection 8 → 11 · profile version 1 → 2 · concurrent replay 1 · pending review 1 · rollback 2 · stale map and guide');
});

test('T32 - typed rules reject cycles, path escape, private-to-platform links and structural drift',async()=>{
  const base=catalog.find(rule=>rule.id==='checkout');
  assert.throws(()=>registryRules([{...base,depends:['guard']},catalog[1]]),/invalid-knowledge-graph/);
  assert.throws(()=>registryRules([{...base,paths:['../secret']}]),/invalid-rule/);
  assert.throws(()=>registryRules([base,{...catalog[1],partition:'platform'}]),/private-parent/);
  assert.throws(()=>registryRules([{...catalog[4],partition:'platform'}]),/invalid-rule/);
  assert.throws(()=>registryRules([{...base,select:{message:'text'}}]),/invalid-rule/);
  assert.throws(()=>registryRules([{...base,kind:'__proto__'}]),/invalid-rule/);
});
test('T32 - impact only chooses root candidates under a trusted boundary',()=>{
  const report={files:['api.json'],impactedFiles:['guard.json','api.json'],conservative:false,unknownFiles:[],
    structural:{status:'analyzed',boundary:{status:'passed'}}};
  const proof=impactDigest(report);
  assert.deepEqual(impactedSubjects(catalog,report,proof),['checkout','guard']);
  for(const override of [{conservative:true},{unknownFiles:['?']},{files:['../secret']},
    {structural:null},{structural:{status:'analyzed',boundary:{status:'blocked'}}}]){
    const input={...report,...override};
    assert.throws(()=>impactedSubjects(catalog,input,impactDigest(input)),/incomplete-impact/);
  }
  assert.throws(()=>impactedSubjects(catalog,{...report,files:[]},proof),/incomplete-impact/);
  let reads=0;
  const origin={git:()=>{reads++;},path:'api.json',commit:'a'.repeat(40),expected:digest('review'),approved:()=>false};
  for(const change of [{},{commit:'HEAD'},{path:'../token',approved:()=>true},{path:'-p',approved:()=>true}]){
    assert.throws(()=>reviewedContract({...origin,...change}),/invalid-contract-authority/);
  }
  assert.equal(reads,0);
});
