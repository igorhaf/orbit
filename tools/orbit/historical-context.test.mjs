import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {install} from './ucs-fixture.mjs';
import {contextScope,exampleMetadata} from './ucs-examples.mjs';
import {contextCapabilities} from './historical-context.mjs';
import {drainOne} from './ucs-ledger.mjs';
import {digest,envelope} from './ucs-contract.mjs';

const scope={...contextScope,projectId:'00000000-0000-4000-8000-000000000002',
  repositoryId:'00000000-0000-4000-8000-000000000003'};

test('T02/T17/T19 opt in late, invalidate exact dependencies and replay pinned Git content', {timeout:90000}, async t=>{
  const {pool,dir,git,projections}=await install(t);
  await pool.query('CREATE TABLE inventory(id text PRIMARY KEY,qty int,private_note text)');
  await pool.query("INSERT INTO inventory VALUES ('part',5,'private marker')");
  assert.equal(git('rev-list','--all','--count'),'0');
  assert.equal((await pool.query("SELECT to_regclass('orbit_ucs.capability_activation') AS table")).rows[0].table,null);
  await pool.query(readFileSync(new URL('./historical-context.sql',import.meta.url),'utf8'));
  let denied=false;
  const adapters=contextCapabilities({pool,scope,definitions:[{id:'inventory',entity:'stock',type:'domain.inventory',
    purpose:'authorized stock lookup',authority:'inventory table',fields:['sku','quantity'],schemaVersion:1,retentionDays:30}],
  authorize:({operation})=>!(operation==='historical'&&denied)});
  const selected={entities:['part'],from:'2025-01-01T00:00:00.000Z',to:'2090-01-01T00:00:00.000Z'};
  const at=new Date(Date.now()-1000).toISOString(),sourceHash=digest('inventory/part/1');
  const template={...exampleMetadata(),scope,at,sourceHash,sourceVersion:1,version:1,id:'part'};
  const read=async request=>{
    assert.deepEqual(request.entities,['part']);
    const {rows:[row]}=await pool.query('SELECT * FROM inventory WHERE id=ANY($1)',[request.entities]);
    return {rows:[{...template,values:{sku:row.id,quantity:row.qty,private_note:row.private_note}}],next:null};
  };
  const readRule=async()=>({rows:[{...template,id:'part',version:2,sourceVersion:2,sourceHash:digest('inventory/part/2'),
    values:{sku:'part',quantity:6,private_note:'private marker'}}],next:null});
  assert.equal((await adapters.status('inventory')).active,false);
  const preview=await adapters.backfill('inventory',selected,read);
  assert.equal(preview.dryRun,true);
  assert.equal((await pool.query('SELECT count(*) AS n FROM orbit_ucs.artifacts')).rows[0].n,'0');
  await assert.rejects(adapters.backfill('inventory',selected,read,{dryRun:false}),/disabled/);
  await adapters.setActive('inventory',true);
  await assert.rejects(adapters.backfill('inventory',selected,async()=>({rows:[{...template,id:'other'}]})),/outside selection/);
  const options={dryRun:false};
  const [first]=(await adapters.backfill('inventory',selected,read,options)).receipts;
  assert.equal(preview.receipts[0].hash,first.hash);
  assert.equal((await adapters.backfill('inventory',selected,read,options)).receipts[0].replayed,true);
  const pin={id:first.id,version:first.version,hash:first.hash};
  const decision=envelope(exampleMetadata({id:'stock-decision',scope,dependencies:[pin]}),'decision',
    {question:'Availability?',resolution:'Stock is sufficient.'});
  const unaffected=envelope(exampleMetadata({id:'independent',scope}),'decision',{question:'Other?',resolution:'Independent.'});
  const {recordChange}=await import('./ucs-ledger.mjs');
  for(const item of [decision,unaffected])await recordChange(pool,{eventId:item.id,item,expectedVersion:0,authorize:()=>true});
  const drain=async()=>{
    for(let i=0;i<12;i++)if(!await drainOne(pool,projections,adapters.authorizeProjection))return;
    throw new Error('Outbox did not converge');
  };
  await drain();
  const host={scope,actorId:'reviewer',product:'prod',consumer:'OKE',aclVersion:'fixture-1',maxBytes:100000,authorize:()=>true};
  const independent={id:unaffected.id,version:1,hash:unaffected.hash};
  const decisionPin={id:decision.id,version:1,hash:decision.hash};
  const delivery=await adapters.current([pin,decisionPin,independent],host,projections);
  assert.match(JSON.stringify(delivery.projection),/"quantity":5/);
  assert.doesNotMatch(JSON.stringify(delivery),/private marker/);
  assert.deepEqual((await adapters.invalidate(sourceHash)).sort(),[first.hash,decision.hash].sort());
  assert.deepEqual(await adapters.invalidate(sourceHash),[]);
  await assert.rejects(adapters.current([pin],host,projections),/Unauthorized/);
  assert.equal((await adapters.current([independent],host,projections)).manifest.entries.length,1);
  await pool.query('UPDATE inventory SET qty=6 WHERE id=$1',['part']);
  const [second]=(await adapters.backfill('inventory',selected,readRule,options)).receipts;
  await drain();
  const current=await adapters.current([{id:second.id,version:2,hash:second.hash}],host,projections);
  assert.match(JSON.stringify(current.projection),/"quantity":6/);
  const historical=await adapters.historical(delivery.manifestHash,projections);
  assert.deepEqual(historical.projection,delivery.projection);
  const {cardsJson,cardsJsonDDL}=await import('./cards-json.mjs');
  await pool.query(cardsJsonDDL);
  const card={id:'00000000-0000-4000-8000-000000000001',version:1};
  await pool.query('INSERT INTO cards(id,title,description) VALUES($1,$2,$3)',[card.id,'Fixture','Fixture']);
  const cards=cardsJson({pool,scope,root:dir,enabled:true,authorize:()=>true});
  const metadata=exampleMetadata();
  const {body:snapshot}=await cards.snapshot({card,metadata});
  const baseline=git('rev-list','--all','--max-count=1');
  const executionId='00000000-0000-4000-8000-000000000004';
  const {body:evr}=await cards.execution({card,executionId,attempt:1,baseline,
    tree:git('rev-parse',baseline+'^{tree}'),status:'completed',snapshotHash:snapshot.hash,
    contextHash:delivery.manifestHash,detail:{context:delivery.manifest},ndjson:'',metadata});
  const [found]=await adapters.findExecutions({cards,cardId:card.id,executionId,
    from:'2025-01-01T00:00:00.000Z',to:'2028-01-01T00:00:00.000Z'});
  assert.equal(found.receiptHash,evr.hash);
  assert.deepEqual(await adapters.findExecutions({cards,cardId:card.id,to:'2025-01-01T00:00:00.000Z'}),[]);
  const byExecution=await adapters.historicalForExecution({cards,receiptHash:found.receiptHash,projections});
  assert.equal(byExecution.execution.id,executionId);
  assert.deepEqual(byExecution.projection,delivery.projection);
  await drain();
  git('update-ref','refs/heads/fixture',baseline);
  const selector={metadataRepository:dir,ref:'refs/heads/fixture',cardId:card.id};
  const tag=cards.rebuild(selector).find(row=>row.receipt===evr.hash).tag;
  const byGit=await adapters.historicalForGit({cards,selector,metadataTag:tag,projections});
  assert.deepEqual(byGit.projection,delivery.projection);
  denied=true;
  await assert.rejects(adapters.historical(delivery.manifestHash,projections),/revoked/);
  denied=false;
  await adapters.setActive('inventory',false);
  await assert.rejects(adapters.historical(delivery.manifestHash,projections),/revoked/);
  assert.deepEqual((await pool.query('SELECT qty,private_note FROM inventory')).rows,[{qty:6,private_note:'private marker'}]);
  t.diagnostic(JSON.stringify({mode:historical.mode,selectiveInvalidations:2,independentPreserved:true,dryRunWrites:0,
    replayedBackfill:true,current:6,historical:5,revocation:true,sourcePreserved:true,recoveredByExecution:true,tags:git('rev-list','--all','--count')}));
});

test('T13 restores old Card content as a new revision and keeps its impact preview', {timeout:90000}, async t=>{
  const {pool,dir}=await install(t);
  const {cardsJson,cardsJsonDDL}=await import('./cards-json.mjs');
  const {previewCardRestore,restoreCardContent}=await import('./historical-context.mjs');
  const require=createRequire(new URL('../../forge/app/package.json',import.meta.url));
  const {require:load}=require('tsx/cjs/api');
  const graphPath=fileURLToPath(new URL('../../packages/orbit-cards/src/card-dependency-graph.ts',import.meta.url));
  const {analyzeCardDependencies}=load(graphPath,import.meta.url);
  await pool.query(cardsJsonDDL);
  const cardId='00000000-0000-4000-8000-000000000001';
  const cardScope={...scope,projectId:'00000000-0000-4000-8000-000000000002',
    repositoryId:'00000000-0000-4000-8000-000000000003'};
  const cards=cardsJson({pool,scope:cardScope,root:dir,enabled:true,authorize:()=>true});
  const metadata=exampleMetadata();
  await pool.query('INSERT INTO cards(id,title,description) VALUES($1,$2,$3)',[cardId,'Original','Original text']);
  const {body:old}=await cards.snapshot({card:{id:cardId,version:1},metadata});
  await pool.query("UPDATE cards SET title='Updated' WHERE id=$1",[cardId]);
  const {body:current}=await cards.snapshot({card:{id:cardId,version:2},metadata});
  const dependencies={cards,previous:old.hash,current:current.hash,authorize:()=>true,
    dependents:async({cardId:id,version})=>analyzeCardDependencies(
      [{id,revision:version},{id:'fixture-dependent',revision:1}],
      [{cardId:'fixture-dependent',dependsOnCardId:id,kind:'contextual',capturedRevision:version}],[id]),
    editCard:async({cardId:id,expectedRevision,fields,receipt})=>{
      const {rows:[row]}=await pool.query('UPDATE cards SET title=$1 WHERE id=$2 AND card_revision=$3 RETURNING card_revision',
        [fields.title,id,expectedRevision]);
      if(!row)throw new Error('Card revision conflict');
      return {changed:true,revision:Number(row.card_revision),receipt};
    }};
  const preview=await previewCardRestore(dependencies);
  await assert.rejects(restoreCardContent(dependencies,digest(null)),/preview/);
  const restored=await restoreCardContent(dependencies,digest(preview));
  assert.equal(restored.revision,3);
  assert.equal(restored.receipt.impact.affected[0].cardId,'fixture-dependent');
  assert.equal(restored.receipt.impact.affected[0].contextRefreshRequired,true);
  await assert.rejects(restoreCardContent(dependencies,digest(preview)),/conflict/);
  const {rows}=await pool.query("SELECT snapshot->>'title' AS title FROM card_revisions WHERE card_id=$1 ORDER BY revision",[cardId]);
  assert.deepEqual(rows.map(row=>row.title),['Original','Updated','Original']);
  t.diagnostic(JSON.stringify({revision:restored.revision,from:restored.receipt.from,retained:rows.length,cas:true}));
});
