import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {envelope,fromCardRevision} from './ucs-contract.mjs';
import {exampleMetadata} from './ucs-examples.mjs';
import {deliverFromLedger,recordChange,drainOne,reconcileEvent,persistManifest} from './ucs-ledger.mjs';
import {install} from './ucs-fixture.mjs';
import {unlinkSync} from 'node:fs';
import {join} from 'node:path';

const allowed=()=>true; // Synthetic host principal with access to this private fixture only.
const change=(eventId,item,mutate)=>({eventId,item,mutate,expectedVersion:item.version-1,authorize:allowed});

test('T15 SQL, Git and OKE survive rollback, lost acknowledgements, contention and repair', {timeout:90000},async t=>{
  const {pool,dir,git,projections}=await install(t);
  const id=randomUUID(),metadata=exampleMetadata({id});
  const card=fromCardRevision({card_id:id,revision:1,title:'Pilot',description:'Synthetic'},metadata);
  const insert=async (db,item)=>db.query('INSERT INTO cards(id,title,description) VALUES ($1,$2,$3)',[item.id,item.payload.title,item.payload.description]);
  const command=change('first',card,insert);
  const count=async table=>Number((await pool.query('SELECT count(*) FROM '+table)).rows[0].count);
  await assert.rejects(recordChange(pool,{...command,mutate:async client=>{
    await insert(client,card);
    throw new Error('Transaction interrupted');
  }}),/interrupted/);
  for(const table of ['cards','card_revisions','orbit_ucs.artifacts','orbit_ucs.outbox'])assert.equal(await count(table),0);
  const requests=await Promise.all(Array.from({length:6},()=>recordChange(pool,command)));
  assert.equal(requests.filter(item=>!item.replayed).length,1);
  const {key,stream}=requests[0];
  assert.equal(await count('cards'),1);
  assert.equal(await count('card_revisions'),1);
  await assert.rejects(recordChange(pool,change('first',envelope(metadata,'card',{...card.payload,title:'Other'}))),/idempotency/);
  const inspect=async (repair=false)=>reconcileEvent(pool,key,projections,allowed,{repair});
  const step=(ports=projections)=>drainOne(pool,ports,allowed);
  const states=[];
  async function show(expected){
    const {status,revision,git_commit,index_hash,attempts,lag_seconds,desired,gaps,unconfirmed,schema_version}=await inspect();
    assert.equal(status,expected);
    assert.ok(Number(lag_seconds)>=0);
    const receipt={status,revision,schema_version,attempts,commit:git_commit,index:index_hash,desired,gaps,unconfirmed};
    states.push(receipt);
    t.diagnostic(JSON.stringify(receipt));
    return receipt;
  }
  assert.equal((await show('pending')).gaps.length,4);
  const down=()=>{throw new Error('synthetic failure: never publish raw errors');};
  const retry=async()=>{
    assert.equal(await step(),null,'backoff is enforced');
    await pool.query("UPDATE orbit_ucs.outbox SET available_at=now() WHERE event_key=$1",[key]);
  };
  await step({...projections,git:down});
  assert.equal((await show('failed')).commit,null);
  await retry();
  const lost={...projections,git(event,repair){
    projections.git(event,repair);
    throw new Error('Worker interrupted before receipt');
  }};
  await step(lost);
  const recovered=await show('failed');
  assert.deepEqual(recovered.unconfirmed,['git']);
  const tag='refs/tags/orbit-ucs/'+stream+'/1';
  const firstCommit=git('rev-parse',tag);
  await retry();
  assert.equal((await step()).git_commit,firstCommit);
  await show('written');
  await step({...projections,index:down});
  const partial=await show('failed');
  assert.equal(partial.commit,firstCommit);
  assert.ok(partial.gaps.includes('oke'));
  await retry();
  const readers=await Promise.all([step(),step()]);
  assert.equal(readers.filter(Boolean).length,1);
  await step();
  await show('indexed');
  await step();
  const complete=await show('reconciled');
  assert.deepEqual(complete.gaps,[]);
  assert.deepEqual(complete.unconfirmed,[]);
  assert.equal(complete.commit,firstCommit);
  assert.equal(await step(),null);
  assert.equal((await recordChange(pool,command)).replayed,true);
  const tags=()=>git('tag','--list').split('\n').filter(Boolean);
  assert.equal(tags().length,1);
  assert.equal(git('rev-list','--count','--all'),'1');
  assert.equal(await count('orbit_ucs.receipts'),4);
  assert.equal(await count('card_revisions'),1);
  assert.equal(await count('orbit_ucs.outbox'),1);

  // Remove only generated data inside the disposable fixture, then verify the plan.
  unlinkSync(join(dir,card.hash,'bank.sqlite'));
  const drift=await inspect();
  assert.ok(drift.gaps.includes('oke'));
  assert.equal(drift.requeued,false);
  assert.ok(drift.discrepancies.includes('knowledge-record-stale'));
  assert.equal((await inspect(true)).requeued,true);
  for(let n=0;n<3;n++)await step();
  const rebuilt=await show('reconciled');
  assert.equal(rebuilt.index,complete.index);
  assert.deepEqual(rebuilt.gaps,[]);
  git('update-ref','-d',tag,firstCommit);
  assert.deepEqual((await inspect()).gaps,['git','oke','atlas','portal']);
  assert.equal((await inspect(true)).requeued,true);
  for(let n=0;n<3;n++)await step();
  assert.equal(git('rev-parse',tag),firstCommit);
  assert.equal(await count('orbit_ucs.receipts'),4);
  assert.equal(tags().length,1);

  const host={actorId:'reviewer',at:new Date().toISOString(),scope:card.scope,consumer:'CC',product:'prod',
    aclVersion:'1',authorize:allowed,maxBytes:32000};

  const pins=[{id:card.id,version:card.version,hash:card.hash}];
  const manifest=await deliverFromLedger(pool,pins,host,projections);
  assert.equal(manifest.manifest.retrieval,'git-approved');
  assert.equal(manifest.projection.bodies.length,1);
  await persistManifest(pool,manifest);
  assert.equal(await count('orbit_ucs.manifests'),1);
  assert.ok(!JSON.stringify((await pool.query('SELECT receipt FROM orbit_ucs.manifests')).rows).includes('Synthetic'));
  await assert.rejects(deliverFromLedger(pool,pins,{...host,authorize:()=>false},projections));
  const snapshot=(await pool.query('SELECT * FROM card_revisions WHERE card_id=$1 AND revision=1',[id])).rows[0];
  assert.deepEqual(fromCardRevision(snapshot,metadata),card);
  await assert.rejects(recordChange(pool,change('invalid-source',envelope({...metadata,version:2},'card',
    {...card.payload,title:'unbound'}))),/binding/);

  const update=async (db,item)=>{
    const result=await db.query('UPDATE cards SET title=$2 WHERE id=$1 AND card_revision=$3',[item.id,item.payload.title,item.version-1]);
    assert.equal(result.rowCount,1);
  };
  const candidate=name=>change(name,envelope({...metadata,version:2},'card',{...card.payload,title:name}),update);
  const conflicts=await Promise.allSettled([recordChange(pool,candidate('left')),recordChange(pool,candidate('right'))]);
  assert.equal(conflicts.filter(result=>result.status==='fulfilled').length,1);
  assert.match(conflicts.find(result=>result.status==='rejected').reason.message,/Stale/);
  assert.equal(await count('card_revisions'),2);
  await assert.rejects(deliverFromLedger(pool,pins,host,projections),/unavailable/);
  const selected=conflicts.find(result=>result.status==='fulfilled').value;
  const pending=await reconcileEvent(pool,selected.key,projections,allowed);
  assert.equal(pending.revision,2);
  assert.equal(await count('orbit_ucs.artifacts'),2);
  assert.equal(await count('orbit_ucs.outbox'),2);
  assert.ok(states.every(item=>item.schema_version==='1'));
  assert.equal((await step()).status,'written');
  await step();
  assert.equal((await step()).status,'reconciled');
  assert.equal(tags().length,2);
  assert.equal(await count('orbit_ucs.receipts'),8);
  assert.equal(await count('cards'),1);

  await assert.rejects(pool.query('UPDATE orbit_ucs.artifacts SET revision=123'),/append-only/);
  await assert.rejects(reconcileEvent(pool,key,projections,()=>false),/Unavailable/);
});

test('T15 expired grants, conflicting tags and bounded failures stop at review', {timeout:90000},async t=>{
  const {pool,git,projections}=await install(t);
  const row=(id,properties={})=>envelope(exampleMetadata({id,...properties}),'decision',{question:'Where?',resolution:'Local'});
  const step=(ports=projections)=>drainOne(pool,ports,allowed);
  const pending=await recordChange(pool,change('draft',row('draft',{approval:'pending'})));
  assert.equal((await step()).status,'operational');
  assert.equal((await reconcileEvent(pool,pending.key,projections,allowed)).git_commit,null);
  const old=row('expired',{observedAt:'2020-01-01T00:00:00.000Z',expiresAt:'2021-01-01T00:00:00.000Z'});
  await recordChange(pool,change('old',old));
  assert.equal((await step()).error_code,'AUTHORITY');
  const first=await recordChange(pool,change('one',row('one')));
  const second=await recordChange(pool,change('two',row('one',{version:2})));
  const down={...projections,git(){throw new Error('Private diagnostic');}};
  for(let i=1;i<=4;i++){
    const result=await step(down);
    assert.equal(result.event_key,first.key);
    assert.equal(result.status,i===4?'manual':'failed');
    assert.ok(!JSON.stringify(result).includes('Private'));
    await pool.query('UPDATE orbit_ucs.outbox SET available_at=now()');
  }
  assert.equal(await step(),null);
  assert.equal((await reconcileEvent(pool,second.key,projections,allowed)).status,'pending');
  const valid=await recordChange(pool,change('valid',row('valid')));
  const witness=await step();
  assert.equal(witness.event_key,valid.key);
  const fork=await recordChange(pool,change('fork',row('fork')));
  const ref='refs/tags/orbit-ucs/'+fork.stream+'/1';
  git('update-ref',ref,witness.git_commit);
  assert.equal((await step()).status,'indexed');
  const conflict=await step();
  assert.equal(conflict.status,'manual');
  assert.equal(conflict.error_code,'CONFLICT');
  assert.equal(git('rev-parse',ref),witness.git_commit);
  assert.equal((await reconcileEvent(pool,fork.key,projections,allowed)).desired,'MANUAL_REVIEW');
});

test('T15 abrupt process loss after Git commit releases the SQL lock and preserves one revision', {timeout:60000},async t=>{
  const {pool,git,dir,projections}=await install(t);
  const item=envelope(exampleMetadata({id:'crash'}),'decision',{question:'Resume?',resolution:'Reuse the verified snapshot'});
  const action=change('crash',item),{key}=await recordChange(pool,action);
  const {spawnSync}=await import('node:child_process');
  const script=[
    "import {createRequire} from 'node:module';",
    "import {drainOne} from './ucs-ledger.mjs';",
    "import {localProjections} from './ucs-projections.mjs';",
    "const {Pool}=createRequire(new URL('../../forge/app/package.json',import.meta.url))('pg');",
    "const [socket,port,dir]=process.argv.slice(1);",
    "const pool=new Pool({host:socket,port:Number(port),user:'orbit_fixture',database:'postgres',ssl:false});",
    "const sinks=localProjections(dir,dir);",
    "await drainOne(pool,{...sinks,git(event,repair){sinks.git(event,repair);process.exit(73);}},()=>true);",
  ].join('\n');
  const result=spawnSync(process.execPath,['--input-type=module','-e',script,pool.options.host,String(pool.options.port),dir],
    {cwd:import.meta.dirname,env:{PATH:process.env.PATH,HOME:dir},timeout:18000,encoding:'utf8'});
  assert.equal(result.status,73,result.stderr.slice(-250));
  const missing=await reconcileEvent(pool,key,projections,allowed);
  assert.equal(missing.status,'pending');
  assert.deepEqual(missing.unconfirmed,['git']);
  assert.equal(missing.git_commit,null);
  const sha=git('rev-list','--all','--max-count=1');
  assert.equal((await drainOne(pool,projections,allowed)).git_commit,sha);
  await drainOne(pool,projections,allowed);
  await drainOne(pool,projections,allowed);
  assert.equal((await reconcileEvent(pool,key,projections,allowed)).status,'reconciled');
  assert.equal(git('rev-list','--all','--count'),'1');
  assert.equal(git('tag','--list').split('\n').length,1);
  assert.equal((await recordChange(pool,action)).replayed,true);
});
