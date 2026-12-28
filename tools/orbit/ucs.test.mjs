import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {canonical,consumers,digest,envelope,registeredSchemas,validateEnvelope,fromContextSource,adaptLegacy,
  fromCardRevision,hashText,defaultContextCompilerPolicy} from './ucs-contract.mjs';
import {readPage,projectContext,resolveReference,compileUniversalContext} from './ucs-context.mjs';
import {contextScope,exampleMetadata,samples} from './ucs-examples.mjs';

const host={actorId:'reviewer',product:'prod',scope:contextScope,at:'2026-12-25T00:00:00.000Z',
  authorize:()=>true,maxBytes:30000,aclVersion:'1',consumer:'CC'};
const identity={actorId:host.actorId,runtimeId:host.product,projectId:contextScope.projectId,workspaceId:contextScope.workspaceId,
  queue:'card_runs',runId:'run-1',cardId:'card-1',cardRevision:1,executor:'fixture',executionType:'engineering'};
const pin=({id,hash,version})=>({id,hash,version});
const source=(id,type,payload,overrides={})=>envelope(exampleMetadata({id,...overrides}),type,payload);
const fixture=()=>{
  const policy=source('policy','rule',{statement:'Keep the host isolated.',mandatory:true});
  const card=source('card-1','card',{title:'Project safely',description:'a'.repeat(5900)});
  const proof=source('proof','evidence',{criterion:'T18',essential:true,summary:'Effective evidence',
    blob:{key:'blob-1',hash:'c'.repeat(64),bytes:9000000}},{dependencies:[pin(policy)]});
  return {policy,card,proof};
};

test('T18 every registered schema round-trips through a versioned adapter and rejects unknown data',()=>{
  const cases=samples();
  assert.equal(cases.length,19);
  assert.equal(new Set(registeredSchemas().map(row=>row.schema.$id)).size,cases.length);
  for(const item of cases){
    const old={schemaVersion:0,kind:item.type,data:item.payload};
    const metadata=exampleMetadata({id:item.id});
    assert.deepEqual(adaptLegacy(old,metadata),item);
    assert.deepEqual(validateEnvelope(JSON.parse(canonical(item))),item);
    assert.throws(()=>validateEnvelope({...item,schemaVersion:2}));
    assert.throws(()=>validateEnvelope({...item,hash:'0'.repeat(64)}));
    assert.throws(()=>envelope(metadata,item.type,{...item.payload,unknown:'no'}));
    const missing={...item.payload};
    delete missing[Object.keys(missing)[0]];
    assert.throws(()=>envelope(metadata,item.type,missing));
  }
  assert.throws(()=>adaptLegacy({schemaVersion:7},{}));
  assert.throws(()=>source('memory','memory',{eligibility:'reviewed',summary:'text'},{approval:'pending'}));
  assert.throws(()=>source('invalid','unknown',{}));
  assert.throws(()=>source('diff','diff',{...cases.find(row=>row.type==='diff').payload,
    paths:Array.from({length:8},(_,i)=>String(i)+'x'.repeat(9000))}),/limit/);
  assert.throws(()=>source('card','card',{title:'x',description:'x'.repeat(16385)}));
  const {card}=fixture();
  assert.deepEqual(fromCardRevision({card_id:card.id,revision:1,...card.payload},exampleMetadata()),card);
  assert.throws(()=>fromCardRevision({card_id:card.id,revision:2,...card.payload},exampleMetadata()));
  const doc={schemaVersion:1,observedAt:exampleMetadata().observedAt,origin:'cards',dependencies:[],trust:'documental',scope:{...host.scope,actorId:host.actorId},version:'1',resourceId:card.id,
    contentHash:hashText('authorized'),availability:'available'};
  const ref=fromContextSource(doc,exampleMetadata(),'authorized');
  assert.equal(ref.payload.blob.bytes,10);
  assert.throws(()=>fromContextSource(doc,exampleMetadata(),'stale'));
  assert.throws(()=>fromContextSource({...doc,availability:'missing'},exampleMetadata(),'authorized'));
});

test('T18 one canonical envelope reaches two real product compilers and ten scoped consumer profiles',t=>{
  const {card,policy,proof}=fixture();
  const data=[policy,card,proof,...samples().filter(row=>!['rule','evidence','card'].includes(row.type))];
  const grant={...host,maxBytes:100000,retrieval:{queryHash:digest('query'),scores:Object.fromEntries(data.map(item=>[item.hash,0.9]))}};
  const libraries=createRequire(new URL('../../forge/app/package.json',import.meta.url))('tsx/cjs/api');
  for(const [product,app] of [['prod','workspace/app'],['fixture','products/fixture/app']]){
    const selected={...grant,product,required:[card.id]};
    const receipt=compileUniversalContext(data,selected,{...identity,runtimeId:product});
    assert.equal(receipt.result.status,'ready',receipt.result.blockers.join(','));
    assert.ok(receipt.result.text.includes(card.payload.title));
    assert.ok(receipt.result.text.includes(policy.payload.statement));
    assert.ok(receipt.result.text.includes(proof.payload.summary));
    const compiler=libraries.require(fileURLToPath(new URL('../../'+app+'/apps/api/src/execution/context-compiler.ts',import.meta.url)),import.meta.url);
    const snapshot=compileUniversalContext(data,selected,{...identity,runtimeId:product},compiler.defaultContextCompilerPolicy(),compiler.compileContext);
    assert.equal(snapshot.result.fingerprint,receipt.result.fingerprint);
    assert.ok(snapshot.manifest.entries.some(entry=>entry.hash===card.hash));
    assert.equal(snapshot.manifestHash,digest(snapshot.manifest));
    t.diagnostic(JSON.stringify({product,status:snapshot.result.status,cardHash:card.hash,fingerprint:snapshot.result.fingerprint}));
  }
  const receipts=consumers.map(consumer=>projectContext(data,{...grant,consumer}));
  assert.equal(new Set(receipts.map(r=>r.projection.policy)).size,consumers.length);
  for(const {projection,manifest} of receipts){
    assert.equal(projection.entries.length,data.length);
    assert.ok(projection.entries.filter(row=>[policy.id,proof.id].includes(row.id)).every(row=>row.reason==='required'));
    assert.equal(manifest.composition,digest(projection));
    assert.ok(manifest.accounting.estimated);
  }
  const get=consumer=>receipts.find(row=>row.projection.consumer===consumer).projection;
  assert.ok(get('PCR').bodies.length<get('CC').bodies.length);
  assert.ok(get('RAG').entries.every(entry=>entry.citation.confidence===0.9));
  assert.ok(!get('MPR').bodies.some(row=>row.payload.title));
  assert.ok(get('OKE').bodies.some(row=>row.payload.sku));
  assert.ok(get('DSR').bodies.some(row=>row.payload.definition));
  assert.ok(get('CE').bodies.some(row=>row.payload.message));
  const graph=get('DA').entries.find(entry=>entry.id===proof.id);
  assert.equal(graph.change,'added');
  assert.deepEqual(graph.edges,[{kind:'depends-on',target:policy.hash}]);
  assert.ok(get('DA').bodies.some(row=>row.payload.paths));
  assert.ok(get('ARP').bodies.some(row=>row.payload.capabilities));
  assert.ok(get('PCE').bodies.some(row=>row.payload.command));
});

test('T18 incremental receipts pin the policy, close dependencies and retain mandatory material',t=>{
  const {policy,proof,card}=fixture();
  const items=[proof,card,policy,card,source('copy','card',card.payload)];
  const original=canonical(items);
  const first=projectContext(items,host);
  const second=projectContext(items.toReversed(),host);
  assert.equal(first.manifestHash,second.manifestHash);
  assert.equal(first.projection.bodies.length,3);
  assert.equal(first.projection.entries.length,4);
  assert.equal(first.manifest.accounting.deliveredBytes,Buffer.byteLength(canonical(first.projection)));
  assert.ok(first.manifest.accounting.fullBytes>first.manifest.accounting.deliveredBytes);
  assert.equal(first.manifest.accounting.deliveredBytes,first.manifest.accounting.tokens);
  const previous=first.projection.entries.map(row=>({...row,policy:first.projection.policy}));
  const incremental=projectContext(items,{...host,previous,reportedTokens:201});
  assert.equal(incremental.projection.bodies.length,0);
  assert.equal(incremental.manifest.accounting.tokens,201);
  assert.equal(incremental.manifest.accounting.estimated,false);
  assert.equal(projectContext(items,{...host,previous,aclVersion:'2'}).projection.bodies.length,3);
  assert.equal(canonical(items),original);
  const exact=projectContext([proof,policy],host).manifest.accounting.deliveredBytes;
  const small=projectContext(items,{...host,maxBytes:exact});
  assert.deepEqual(small.projection.entries.map(item=>item.id),[policy.id,proof.id]);
  assert.ok(small.manifest.deferred.includes(card.hash));
  assert.throws(()=>projectContext(items,{...host,maxBytes:exact-1}),/budget/);
  assert.throws(()=>projectContext([proof],host),/dependency/);
  assert.throws(()=>projectContext([proof,{...policy,version:2}],host));
  assert.throws(()=>projectContext([card,source(card.id,'card',card.payload,{version:2})],host));
  const blocked=compileUniversalContext([policy,proof],host,identity,defaultContextCompilerPolicy({maxEstimatedTokens:20}));
  assert.equal(blocked.result.status,'blocked');
  assert.deepEqual(resolveReference(proof,pin(proof),host,[policy]).entries.at(-1).id,proof.id);
  t.diagnostic(JSON.stringify({accounting:first.manifest.accounting,incremental:incremental.manifest.accounting.deliveredBytes,
    checkpoint:small.manifest.deferred.length,compiler:blocked.result.status}));
});

test('T18 scope, trust and exact authority are rechecked before reuse or hydration',()=>{
  const {card}=fixture();
  const denied=[{authorize:()=>false},{actorId:'unknown'},{product:'foreign'},{scope:{...host.scope,repositoryId:'other'}},
    {scope:{...host.scope,environment:'prod'}},{scope:{...host.scope,projectId:'different'}},{scope:{...host.scope,workspaceId:null}},
    {at:'2100-01-01T00:00:00Z'},{at:'2000-01-01T00:00:00Z'},{consumer:'RAG'}];
  for(const restriction of denied)assert.throws(()=>resolveReference(card,pin(card),{...host,...restriction}));
  assert.throws(()=>projectContext([source('secret','card',card.payload,{approval:'pending'})],host));
  assert.throws(()=>projectContext([card],{...host,required:['other']}));
  assert.throws(()=>compileUniversalContext([card],host,{...identity,actorId:'another'}));
  assert.throws(()=>resolveReference(card,{...pin(card),version:2},host));
  assert.throws(()=>projectContext([card],{...host,reportedTokens:-1}));
  assert.equal(projectContext([card],{...host,consumer:'MPR'}).projection.bodies.length,0);
});

test('T18 pages reapply required items, deny stale cursors and adapt only independently reviewed OKE sources',async()=>{
  const {createKnowledgeRecordContract}=createRequire(import.meta.url)('../../packages/orbit-core/src/execution/knowledge-record-contract.js');
  const {fromReviewedRecord}=await import('./ucs-contract.mjs');
  const oke=createKnowledgeRecordContract(data=>hashText(JSON.stringify(data)));
  const reviewed=oke.buildKnowledgeRecord({runtime:'prod',key:'contract',category:'engineering',delivery:{milestone:'pilot'},baseline:{},
    sources:[{path:'docs/example.md',hash:digest('test')}],context:[],statements:['Source reviewed']},null,exampleMetadata().observedAt);
  const approval={id:reviewed.key,version:reviewed.revision,hash:reviewed.digest};
  const metadata=exampleMetadata({id:reviewed.key,authority:[approval]});
  const entry=fromReviewedRecord(reviewed,approval,metadata);
  assert.equal(entry.payload.blob.key,reviewed.key);
  assert.throws(()=>fromReviewedRecord({...reviewed,statements:['tamper']},approval,metadata));
  assert.throws(()=>fromReviewedRecord(reviewed,approval,exampleMetadata({id:reviewed.key})));
  const {card,policy,proof}=fixture();
  const items=[card,policy,proof,entry];
  const page=readPage(items,host,{limit:1});
  assert.ok(page.next);
  const rest=readPage(items,host,{limit:1,cursor:page.next});
  assert.equal(rest.next,null);
  const ids=new Set([...page.manifest.entries,...rest.manifest.entries].map(item=>item.id));
  assert.equal(ids.size,4);
  for(const result of [page,rest]){
    assert.ok(result.projection.entries.some(row=>row.hash===policy.hash));
    assert.ok(result.projection.entries.some(row=>row.hash===proof.hash));
    assert.equal(result.manifestHash,digest(result.manifest));
  }
  assert.throws(()=>readPage([proof,policy,entry],host,{cursor:page.next}));
  assert.throws(()=>readPage(items,{...host,authorize:()=>false},{cursor:page.next}));
  assert.throws(()=>readPage(items,{...host,aclVersion:'2'},{cursor:page.next}));
  assert.throws(()=>readPage(items,host,{limit:0}));
});
