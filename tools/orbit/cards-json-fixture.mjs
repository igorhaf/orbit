import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {install} from './ucs-fixture.mjs';
import {exampleMetadata} from './ucs-examples.mjs';
import {cardsJson,cardsJsonDDL} from './cards-json.mjs';
import {cleanEnv,git as runGit} from './generation-baseline.mjs';
import {digest} from './ucs-contract.mjs';
import {drainOne} from './ucs-ledger.mjs';

const cardId='00000000-0000-4000-8000-000000000001';
const executionId='00000000-0000-4000-8000-000000000002';
const scope={runtimeId:'dev',workspaceId:'fixture-group',environment:'dev',
  projectId:'00000000-0000-4000-8000-000000000003',repositoryId:'00000000-0000-4000-8000-000000000004'};
const marker='fixture-private-marker';

export async function rehearseCardsJson(t){
  const {pool,dir,projections,git:metadataGit}=await install(t);
  await pool.query(cardsJsonDDL);
  await pool.query('INSERT INTO cards (id,title,description) VALUES ($1,$2,$3)',[cardId,'Card test',marker]);
  const root=mkdtempSync(join(tmpdir(),'orbit-evr-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>runGit(root,...args);
  git('init','--initial-branch=dev','--quiet');
  writeFileSync(join(root,'example.mjs'),'export const example=1;\n');
  git('add','example.mjs');
  git('commit','-qm','Fixture baseline');
  const baseline=git('rev-parse','HEAD'),baseTree=git('rev-parse','HEAD^{tree}');
  const metadata=exampleMetadata({visibility:{actors:['fixture'],products:['dev'],consumers:['OKE']}});
  const allow=({operation,request})=>{
    if(operation==='capture-path')return request.path==='example.mjs';
    if(operation==='capture-field')return request.key!=='connectionId';
    return operation!=='capture-event'||request.event.item?.type!=='web_search';
  };
  const host=cardsJson({pool,root,scope,enabled:true,authorize:allow});
  const readDenied=cardsJson({pool,root,scope,enabled:true,authorize:req=>req.operation!=='read-private'});
  assert.throws(()=>cardsJson({pool,root,scope,enabled:false,authorize:allow}),/authorized DEV/);
  const card={id:cardId,version:1};
  const snapshot=await host.snapshot({card,metadata});
  assert.equal((await host.snapshot({card,metadata})).replayed,true);
  assert.equal((await host.read(snapshot.body.hash,true)).content.description,marker);
  await assert.rejects(readDenied.read(snapshot.body.hash,true),/authorization denied/);
  await assert.rejects(host.snapshot({card:{...card,version:2},metadata}),/missing or damaged/);
  // An isolated process emits the provider's event shapes and invokes an
  // actual child command. Its messages and metrics are synthetic.
  const ndjson=execFileSync(process.execPath,['--input-type=module','-e',`
    import {execFileSync} from 'node:child_process';
    const emit=value=>console.log(JSON.stringify(value));
    const output=execFileSync(process.execPath,['-e',"console.log('fixture-private-marker')"],{encoding:'utf8'});
    emit({type:'thread.started',thread_id:'fixture-session'});
    emit({type:'item.completed',item:{type:'reasoning',text:'excluded'}});
    emit({type:'item.completed',item:{type:'command_execution',command:'node fixture',aggregated_output:output,exit_code:0}});
    emit({type:'item.completed',item:{type:'web_search',query:'excluded'}});
    emit({type:'item.completed',item:{type:'agent_message',text:output.trim()}});
    emit({type:'turn.completed',usage:{input_tokens:12,output_tokens:3}});
  `],{encoding:'utf8',env:cleanEnv,timeout:15000});
  const context={schemaVersion:1,entries:[{source:'fixture-rule',hash:digest('fixture source')}],policy:'fixture-only'};
  writeFileSync(join(root,'example.mjs'),'export const example=2;\n');
  git('add','example.mjs');
  const tree=git('write-tree');
  const input={card,executionId,attempt:1,baseline,tree,status:'completed',snapshotHash:snapshot.body.hash,
    contextHash:digest(context),detail:{context,prompt:marker,provider:'fixture',connectionId:'excluded',
      model:'fixture',effort:'medium',agent:'fixture',tests:[{command:'node fixture',outcome:'pass'}],
      metrics:{type:'synthetic',input:12,output:3},versionedRelations:['ignored']},ndjson,metadata};
  await assert.rejects(host.execution({...input,contextHash:digest(null)}),/context mismatch/);
  const complete=await host.execution(input);
  const historySelector={metadataRepository:dir,ref:'refs/heads/dev',cardId};
  assert.equal((await host.execution(input)).replayed,true);
  await assert.rejects(host.execution({...input,status:'failed'}),/Conflicting idempotency key/);
  const {subject,trailers}=await host.codeMessage(complete.body.hash);
  git('commit','-qm',subject,'-m',trailers);
  const commit=git('rev-parse','HEAD');
  await pool.query('UPDATE cards SET title=$1 WHERE id=$2',['Card revised',cardId]);
  const second=await host.snapshot({card:{id:cardId,version:2},metadata});
  const cardDelta=await host.snapshotDiff(snapshot.body.hash,second.body.hash);
  assert.ok(cardDelta.changes.some(change=>change.field==='title'&&change.after==='Card revised'));
  const nextRun={...input,card:{id:cardId,version:2},attempt:2,baseline:commit,snapshotHash:second.body.hash,ndjson:''};
  await assert.rejects(host.execution(nextRun),/bound to another Card revision/);
  const noop=await host.execution({...nextRun,executionId:'00000000-0000-4000-8000-000000000005',attempt:1});
  assert.equal(noop.body.payload.changed,false);
  await assert.rejects(host.codeMessage(noop.body.hash),/cannot identify/);
  const interrupted=await host.execution({...input,attempt:3,status:'interrupted',ndjson:''});
  assert.equal(interrupted.body.payload.changed,true);
  const failed=await host.execution({...input,attempt:4,status:'failed',tree:baseTree,ndjson:''});
  await host.execution({...input,attempt:5,status:'canceled',tree:baseTree,ndjson:''});
  await host.execution({...input,attempt:6,status:'transferred',tree:baseTree,ndjson:''});
  await assert.rejects(host.codeMessage(failed.body.hash),/cannot identify/);
  const unauthorizedDiff=cardsJson({pool,root,scope,enabled:true,authorize:req=>req.operation!=='capture-path'});
  const redacted=await unauthorizedDiff.execution({...input,attempt:7,ndjson:''});
  assert.equal(redacted.body.payload.diffComplete,false);
  assert.deepEqual((await host.read(redacted.body.hash,true)).content.diff,{changes:[],changed:true,excluded:1});
  await assert.rejects(host.codeMessage(redacted.body.hash),/cannot identify/);
  const wrongScope=cardsJson({pool,root,scope:{...scope,workspaceId:'another-group'},enabled:true,authorize:allow});
  await assert.rejects(wrongScope.read(snapshot.body.hash,true),/Unavailable/);
  let deliveries=0;
  while(await drainOne(pool,projections,()=>true)){
    if(++deliveries>27)throw new Error('Fixture projection did not converge');
  }
  assert.equal(deliveries,27);
  const priv=(await host.read(complete.body.hash,true)).content;
  assert.deepEqual(priv.capture.records.map(line=>JSON.parse(line)),
    ndjson.trim().split('\n').map(JSON.parse).filter((_,index)=>[2,4,5].includes(index)));
  assert.equal(priv.capture.omitted,3);
  assert.equal(priv.omittedFields,2);
  assert.equal(priv.diff.changes[0].path,'example.mjs');
  assert.equal(priv.detail.context.entries[0].source,context.entries[0].source);
  const rebuilt=host.rebuild(historySelector);
  const operational=await host.history(cardId);
  assert.equal(rebuilt.length,9);
  assert.equal(operational.length,rebuilt.length);
  assert.deepEqual(rebuilt.filter(row=>row.commit).map(row=>row.commit),[commit]);
  assert.equal(git('rev-list','--count','HEAD'),'2');
  for(const entry of rebuilt){
    const raw=metadataGit('show',entry.tag+':envelope.json');
    assert.ok(!/fixture-private-marker|fixture-session|aggregated_output|example\.mjs/.test(raw));
  }
  await assert.rejects(pool.query('UPDATE orbit_ucs.cards_json_private SET content=content WHERE digest=$1',[complete.body.hash]),/append-only/);
  const mismatched=trailers.replace('Card-Version: 1','Card-Version: 9');
  git('reset','--soft',baseline);
  git('commit','-qm',subject,'-m',mismatched);
  assert.throws(()=>host.rebuild(historySelector),/commit mismatch/);
  return {ok:true,baseline,commit,codeCommits:1,metadataTags:rebuilt.length,
    cardDiffFields:cardDelta.changes.map(change=>change.field),
    revisions:operational.filter(body=>body.type==='cards.snapshot').length,
    attempts:rebuilt.filter(row=>row.attempt).map(row=>({attempt:row.attempt,status:row.status,commit:row.commit})),
    noChange:!noop.body.payload.changed,partial:interrupted.body.payload.changed,deliveries,
    private:{retainedEvents:priv.capture.records.length,omittedEvents:priv.capture.omitted,omittedFields:priv.omittedFields,
      contextHash:input.contextHash,changedPaths:priv.diff.changes.length}};
}
