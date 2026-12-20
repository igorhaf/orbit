import test from 'node:test';
import assert from 'node:assert/strict';
import {recordKnowledgeObservation} from './knowledge-observations';
import {ProjectKnowledgeRetriever,defaultKnowledgeRetrievalPolicy,knowledgeQueryFromCard,knowledgeCompileInputs,knowledgeRetrievalMetadata,type KnowledgeCandidate} from './knowledge-retrieval';
import {hashContextText,type ContextManifestIdentity} from './context-manifest';
import {compileContext,defaultContextCompilerPolicy} from './context-compiler';
const identity:ContextManifestIdentity={runtimeId:'dev',projectId:'project',workspaceId:'workspace',actorId:'actor',queue:'card_runs',runId:'run',cardId:'card',cardRevision:1,executor:'fixture',executionType:'card_execution'};
function candidate(id:string,text:string,version='1'):KnowledgeCandidate{return {text,authorizationPolicy:'explicit_catalog/1',source:{schemaVersion:1,id,resourceId:id,logicalPath:id+'.md',origin:'project_document',type:'knowledge',scope:{runtimeId:identity.runtimeId,projectId:identity.projectId,workspaceId:identity.workspaceId,actorId:identity.actorId},ownerId:identity.actorId,version,contentHash:hashContextText(text),availability:'available',required:false,selectionReason:'explicit_candidate',dependencies:[],trust:'documental'}}}
const policy=defaultKnowledgeRetrievalPolicy();
const query=knowledgeQueryFromCard({id:'card',title:'Autorização de calendário',description:'permissões turmas',card_revision:1});
const retrieve=(candidates:KnowledgeCandidate[],extra:Partial<Parameters<ProjectKnowledgeRetriever['retrieve']>[0]>={})=>new ProjectKnowledgeRetriever().retrieve({identity,query,candidates,policy,authorize:async()=>true,...extra});
test('R1/R5 same corpus query policy order and run timestamp-independent ranking',async()=>{const a=candidate('a','calendário turmas'),b=candidate('b','calendário turmas conteúdo extra');const x=await retrieve([a,b]),y=await retrieve([b,a],{identity:{...identity,runId:'another-run'}});assert.deepEqual(x.selected,y.selected);assert.equal(x.fingerprint,y.fingerprint)});
test('observed lexical cache reuse preserves deterministic selection and excludes revoked candidates',async()=>{
 const retriever=new ProjectKnowledgeRetriever(),observations:import('./knowledge-retrieval').LexicalRetrievalObservation[]=[];
 const input={identity,query,candidates:[candidate('c','calendário turmas'),candidate('d','contratos café')],policy,authorize:async()=>true,observe:(value:typeof observations[number])=>observations.push(value)};
 const first=await retriever.retrieve(input),second=await retriever.retrieve(input);
 assert.equal(first.fingerprint,second.fingerprint);assert.deepEqual(first,second);
 assert.equal(observations[0].chunkCacheHits,0);assert.equal(observations[0].chunkCacheMisses,2);
 assert.equal(observations[1].chunkCacheHits,2);assert.equal(observations[1].chunkCacheMisses,0);
 await retriever.retrieve({...input,authorize:async()=>false});assert.equal(observations[2].candidateCount,0);assert.equal(observations[2].chunkCacheHits,0);
 assert.ok(!JSON.stringify(first).includes('chunkCacheHits'));
});
test('R2/R3 Portuguese accents share tokens and relevant document wins',async()=>{const r=await retrieve([candidate('c','CALENDARIO autorização turmas'),candidate('d','contratos café')]);assert.equal(r.selected[0].source.id,'c');assert.ok(r.selected[0].score>0)});
test('R4 zero lexical correspondence does not invent similarity',async()=>{const r=await retrieve([candidate('x','abacaxi oceano')]);assert.equal(r.status,'no_match');assert.equal(r.selected.length,0)});
test('R6 structural chunks keep positions hashes and whole fences',async()=>{const text='# Calendário\n\nTurmas e autorização.\n\n```ts\nconst calendario = true;\n```';const r=await retrieve([candidate('c',text)]);assert.ok(r.selected.every(c=>c.bodyHash===hashContextText(c.text)&&c.startLine<=c.endLine));const code=r.selected.find(c=>c.text.includes('```'));if(code)assert.ok(code.text.trim().endsWith('```'))});
test('R7 equivalent same-version chunks are deduplicated',async()=>{const r=await retrieve([candidate('a','calendário turmas'),candidate('b','calendário turmas')]);assert.equal(r.selected.length,1);assert.equal(r.candidateCount,2)});
test('R8 equal text with different versions retains both provenance',async()=>{const r=await retrieve([candidate('a','calendário turmas','1'),candidate('b','calendário turmas','2')]);assert.equal(r.selected.length,2)});
test('R9/R10/R14 cache never delivers old changed removed or revoked text',async()=>{const retriever=new ProjectKnowledgeRetriever(),c=candidate('c','calendário turmas antigo');const input={identity,query,candidates:[c],policy,authorize:async()=>true};const old=await retriever.retrieve(input);const changed=await retriever.retrieve({...input,candidates:[candidate('c','calendário turmas novo','2')]});assert.notEqual(old.fingerprint,changed.fingerprint);assert.ok(!JSON.stringify(changed).includes('antigo'));const revoked=await retriever.retrieve({...input,authorize:async()=>false});assert.equal(revoked.candidateCount,0);assert.equal(revoked.selected.length,0);const removed=await retriever.retrieve({...input,candidates:[]});assert.equal(removed.status,'insufficient_corpus')});
test('R11 unauthorized candidates expose neither counts nor source identity',async()=>{const r=await retrieve([candidate('PRIVATE','calendário')],{authorize:async()=>false});assert.equal(r.candidateCount,0);assert.ok(!JSON.stringify(r).includes('PRIVATE'))});
for(const dimension of ['runtimeId','workspaceId','projectId','actorId'] as const)test(`R12/R13 scope ${dimension} cannot be forged by candidates`,async()=>{const c=candidate('c','calendário');const scope=c.source.scope as unknown as Record<string,unknown>;scope[dimension]='outside';await assert.rejects(retrieve([c]),/scope/) });
test('R15 query records exact demand fields and rejects revision mismatch',async()=>{assert.deepEqual(query.fields,['title','description']);await assert.rejects(retrieve([],{identity:{...identity,cardRevision:2}}),/binding/);assert.throws(()=>knowledgeQueryFromCard({id:'card',title:'a',description:'b'}),/revision/)});
test('R16 historical results are not mutated by a new demand revision',async()=>{const c=candidate('c','calendário turmas');const old=await retrieve([c]),copy=JSON.stringify(old);const next=await retrieve([c],{identity:{...identity,cardRevision:2},query:{...query,cardRevision:2,text:'calendário'}});assert.notEqual(next.queryHash,old.queryHash);assert.equal(JSON.stringify(old),copy)});
test('R17/R18 compiler receives only selected optional documentary sources and records omissions',async()=>{const r=await retrieve([candidate('c','calendário turmas')]);const inputs=knowledgeCompileInputs(r);assert.equal(inputs.sources.length,1);assert.equal(inputs.sources[0].trust,'documental');assert.equal(inputs.blocks[0].required,false);const compiled=compileContext({identity,sources:inputs.sources,blocks:inputs.blocks,policy:defaultContextCompilerPolicy({documentMaxEstimatedTokens:1})});const metadata=knowledgeRetrievalMetadata(r,compiled);assert.equal(compiled.status,'ready');assert.ok(compiled.decisions.some(c=>c.state==='omitted'));assert.ok(!JSON.stringify(metadata).includes('calendário turmas'));assert.ok(Array.isArray(metadata.compilationDecisions)&&metadata.compilationDecisions.length===1)});
test('R22 pure deterministic Core requires no provider and rejects interrupted/oversized preparation',async()=>{assert.equal((await retrieve([])).status,'insufficient_corpus');const c=candidate('large','x'.repeat(65537));await assert.rejects(retrieve([c]),/limits/);const stop=new AbortController();stop.abort();await assert.rejects(retrieve([],{signal:stop.signal}),/cancelled/)});

test('R16 returned evidence does not retain mutable candidate or policy references',async()=>{const c=candidate('c','calendário turmas'),p=defaultKnowledgeRetrievalPolicy();const r=await retrieve([c],{policy:p}),snapshot=JSON.stringify(r);c.source.version='changed';p.maxResults=1;assert.equal(JSON.stringify(r),snapshot);assert.match(r.queryId,/^knowledge-query:/)});

test('R18 recovered trust remains explicit and cannot become host policy',async()=>{for(const trust of ['hypothesis','historical','observation','result'] as const){const c=candidate('c','calendário turmas');c.source.trust=trust;const r=await retrieve([c]);const b=JSON.parse(knowledgeCompileInputs(r).blocks[0].text);assert.notEqual(b.classification,'retrieved_reference_data');assert.equal(b.trust,trust)}const c=candidate('host','calendário');c.source.trust='host_policy';await assert.rejects(retrieve([c]),/unavailable|scope/)});

test('R9 cached scoring terms are invalidated when an authorized document label changes',async()=>{const c=candidate('stable','body unrelated');c.source.logicalPath='calendário.md';const retriever=new ProjectKnowledgeRetriever(),input={identity,query,candidates:[c],policy,authorize:async()=>true};const a=await retriever.retrieve(input);assert.equal(a.status,'matched');c.source.logicalPath='abacaxi.md';const b=await retriever.retrieve(input);assert.equal(b.status,'no_match');assert.notEqual(a.corpusHash,b.corpusHash)});

import {buildKnowledgeGraph,traverseKnowledgeGraph,validKnowledgeGraphPath,type KnowledgeRelation} from './knowledge-graph';
const relation=(from:string,to:string,kind:KnowledgeRelation['kind']='depends_on'):KnowledgeRelation=>({from,to,kind,origin:'project_configuration'});

test('GraphRAG expands lexical seeds with a bounded versioned path and compiler provenance',async()=>{
 const candidates=[candidate('a','calendário turmas'),candidate('b','repasses mensais'),candidate('c','banco relacional'),candidate('d','controle caixa'),candidate('unrelated','frutas')];
 const relations=[relation('a','b'),relation('b','c'),relation('c','d'),relation('c','a','relates_to')];
 const r=await retrieve(candidates,{relations});
 assert.equal(r.algorithm,'orbit-bm25-graph/1');assert.ok(r.graph);
 assert.deepEqual(r.selected.map(chunk=>chunk.source.id),['a','b','c','d']);
 const related=r.selected.find(chunk=>chunk.source.id==='d')!;
 assert.equal(related.graphPath?.path.length,2);assert.ok(validKnowledgeGraphPath(r.graph!,related.graphPath!));
 const compiled=knowledgeCompileInputs(r);assert.equal(compiled.sources.find(source=>source.id==='d')?.selectionReason,'graph_retrieval_selected');
 assert.equal(JSON.parse(compiled.blocks.find(block=>block.id===related.id)!.text).relation.seedSourceId,'a');
 assert.equal((await retrieve([...candidates].reverse(),{relations:[...relations].reverse()})).fingerprint,r.fingerprint);
 const changed=await retrieve(candidates,{relations:relations.slice(0,2)});assert.notEqual(changed.corpusHash,r.corpusHash);assert.ok(!changed.selected.some(chunk=>chunk.source.id==='d'));
 assert.equal((await retrieve(candidates,{relations,policy:{...policy,maxResults:1}})).selected.length,1);
});

test('Context Graph impact propagates dependencies, governing rules and cycles without treating related-only edges as impact',()=>{
 const nodes=['a','b','rule','c','d'].map(id=>candidate(id,id).source),graph=buildKnowledgeGraph(nodes,[relation('a','b'),relation('rule','b','governs'),relation('c','a','implements'),relation('b','rule','depends_on'),relation('d','b','relates_to')])!;
 assert.deepEqual(traverseKnowledgeGraph(graph,['rule'],'impact').map(row=>row.sourceId),['b','a','c']);
 assert.ok(traverseKnowledgeGraph(graph,['b'],'related').some(row=>row.sourceId==='d'));
 assert.ok(!traverseKnowledgeGraph(graph,['b'],'impact').some(row=>row.sourceId==='d'));
});

test('GraphRAG never traverses unauthorized bridge nodes or leaks their identity in evidence',async()=>{
 const candidates=[candidate('a','calendário'),candidate('PRIVATE','repasses mensais'),candidate('c','controle caixa')];
 const relations=[relation('a','PRIVATE'),relation('PRIVATE','c')];
 const r=await retrieve(candidates,{relations,authorize:async c=>c.source.id!=='PRIVATE'});
 assert.equal(r.graph,undefined);assert.deepEqual(r.selected.map(chunk=>chunk.source.id),['a']);assert.ok(!JSON.stringify(r).includes('PRIVATE'));
 let calls=0;await assert.rejects(()=>retrieve(candidates,{relations,authorize:async c=>c.source.id!=='PRIVATE'||++calls===1}),/revoked/);
});

test('semantic fallback is bounded, authorized, replayable and only runs after lexical misses',async()=>{
 const a=candidate('allowed','reuniões agendadas'),b=candidate('excluded','eventos diários'),hidden=candidate('hidden','informação privada');let calls=0;
 const ranker={model:'fixture',rank:async(_query:string,candidates:ReadonlyArray<{id:string;text:string}>)=>{calls++;assert.deepEqual(candidates.map(c=>c.text),[a.text]);return [{id:candidates[0].id,score:0.75}];}};
 const semantic={sourceIds:new Set(['allowed','hidden']),ranker};
 const options={semantic,authorize:async(c:KnowledgeCandidate)=>c.source.id!=='hidden'};
 const result=await retrieve([a,b,hidden],options);
 assert.equal(calls,1);assert.equal(result.algorithm,'orbit-bm25-semantic/1');assert.equal(result.selected[0].source.id,'allowed');assert.equal(result.semantic?.status,'matched');
 assert.equal(knowledgeCompileInputs(result).sources[0].selectionReason,'semantic_retrieval_selected');assert.ok(!JSON.stringify(knowledgeRetrievalMetadata(result)).includes(a.text));
 const replay=await retrieve([b,a,hidden],{...options,semantic:{...semantic,captured:result.semantic}});
 assert.equal(calls,1);assert.equal(replay.fingerprint,result.fingerprint);
 await assert.rejects(()=>retrieve([candidate('allowed','documento revisado','2'),b],{...options,semantic:{...semantic,captured:result.semantic}}),/changed/);
 const lexical=await retrieve([a,candidate('lexical','calendário turmas')],options);assert.equal(lexical.semantic,undefined);assert.equal(calls,1);
});
test('semantic provider absence or failure is explicit and replays without new requests',async()=>{
 const c=candidate('allowed','abacaxi oceano');
 for(const status of ['unavailable','provider_error'] as const){let calls=0;const semantic={sourceIds:new Set(['allowed']),ranker:{model:'fixture',rank:async()=>{calls++;if(status==='provider_error')throw new Error('fixture');return null;}}};
 const result=await retrieve([c],{semantic});assert.equal(result.status,'no_match');assert.equal(result.semantic?.status,status);
 const replay=await retrieve([c],{semantic:{...semantic,captured:result.semantic}});assert.equal(replay.fingerprint,result.fingerprint);assert.equal(calls,1);
 }
});

test('semantic hits expand through a reviewed graph entity without another inference or treating it as text',async()=>{
 const a=candidate('seed','horta comunitária'),b=candidate('linked','plantio e cultivo'),anchor=candidate('reviewed','Referência técnica revisada');anchor.source.type='knowledge_record';
 const entity={id:'functional:dev:plugin:garden',kind:'functional_plugin' as const,label:'Garden',version:'1',contentHash:hashContextText('garden'),anchorSourceId:anchor.source.id};
 const relations:KnowledgeRelation[]=[{from:a.source.id,to:entity.id,kind:'documents',origin:'functional_catalog'},{from:b.source.id,to:entity.id,kind:'documents',origin:'functional_catalog'}];
 let calls=0;const ranker={model:'fixture',rank:async(_query:string,candidates:ReadonlyArray<{id:string;text:string}>)=>{calls++;return [{id:candidates[0].id,score:0.92}];}};
 const semantic={sourceIds:new Set([a.source.id]),ranker};
 const options={relations,entities:[entity],semantic};
 const result=await retrieve([a,b,anchor],options);assert.equal(calls,1);assert.equal(result.semantic?.graphExpansion,'after_semantic/1');
 assert.deepEqual(result.selected.map(row=>row.source.id),['seed','linked']);assert.equal(result.selected[1].graphPath?.path.length,2);assert.ok(validKnowledgeGraphPath(result.graph!,result.selected[1].graphPath!));
 assert.ok(!knowledgeCompileInputs(result).sources.some(source=>source.id===entity.id));
 assert.ok(knowledgeCompileInputs(result).sources.some(source=>source.id===anchor.source.id&&source.required));
 const replay=await retrieve([anchor,b,a],{...options,semantic:{...semantic,captured:result.semantic}});assert.equal(calls,1);assert.equal(replay.fingerprint,result.fingerprint);
 const denied=await retrieve([a,b,anchor],{...options,authorize:async source=>source.source.id!==anchor.source.id});assert.ok(!denied.graph?.nodes.some(node=>node.id===entity.id));assert.deepEqual(denied.selected.map(row=>row.source.id),['seed']);
});


test('a recuperação lexical limita um corpus autorizado sem perder a fonte relevante por ordem dos documentos',async()=>{
 const candidates=[candidate('a','# Outros\n\nabacaxi\n\n## Outro\n\nmaracujá'),candidate('b','# Demanda\n\ncalendário turmas'),candidate('c','# Mais\n\nbanana')];
 const limited={...policy,maxChunks:2};
 const first=await retrieve(candidates,{policy:limited}),second=await retrieve([...candidates].reverse(),{policy:limited});
 assert.equal(first.status,'matched');assert.equal(first.selected[0].source.id,'b');
 assert.equal(first.fingerprint,second.fingerprint);assert.match(first.warnings.join(','),/chunk_corpus_bounded:\d+:2/);
});

test('retrieval observation writes one receipt without running retention in the request path', async () => {
  const writes: Array<{ sql: string; params: unknown[] }> = [];
  const db = {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      writes.push({ sql, params });
      return [];
    },
  };
  const scope = { ...identity, runId: 'pending' };
  await recordKnowledgeObservation(db, scope, {
    component: 'lexical',
    purpose: 'dynamic',
    measurement: {
      durationMs: 4, candidateCount: 7, corpusBytes: 120, chunkCacheHits: 3,
      chunkCacheMisses: 4, selectedChunks: 2, semanticReplays: 0,
    },
  });
  assert.equal(writes.length, 1);
  assert.match(writes[0].sql, /^INSERT INTO context_retrieval_observations/);
  assert.doesNotMatch(writes[0].sql, /DELETE|FOR UPDATE/i);
  assert.deepEqual(writes[0].params.slice(1, 11),
    ['card_runs', null, 'card', 'project', 1, 'lexical', 'dynamic', null, 'recorded', 4]);
  assert.deepEqual(JSON.parse(String(writes[0].params[11])), {
    lexicalCandidates: 7, lexicalCorpusBytes: 120, lexicalCacheHits: 3,
    lexicalCacheMisses: 4, lexicalSelectedChunks: 2, semanticSelectionReplays: 0, lexicalThreadCpuMicros: null,
  });
});

test('injected lexical engine and compatibility host preserve selection and fingerprint', async () => {
  const {ProjectKnowledgeRetrieval}=await import('../application/knowledge-retrieval');
  const {knowledgeLexicalEngine}=await import('./knowledge-lexical-loader');
  const candidates=[candidate('a','calendário turmas de autorização'),candidate('b','calendário turmas abertas')];
  const input={identity,query,candidates,policy,authorize:async()=>true};
  const expected=await new ProjectKnowledgeRetriever().retrieve(input);
  let rankingCalls=0;
  const injected=new ProjectKnowledgeRetrieval({
    ...knowledgeLexicalEngine,
    rankLexical: (...args) => {
      rankingCalls++;
      return knowledgeLexicalEngine.rankLexical(...args);
    },
  });
  assert.deepEqual(await injected.retrieve(input),expected);
  assert.equal(rankingCalls,1);
  assert.equal((await injected.retrieve({...input,authorize:async()=>false})).selected.length,0);
});


test('lexical resource measurement covers an uninterrupted section and leaves context identity unchanged',async()=>{
 const {ProjectKnowledgeRetrieval}=await import('../application/knowledge-retrieval');
 const {knowledgeLexicalEngine}=await import('./knowledge-lexical-loader');
 const candidateSources=[candidate('cpu','calendário turmas de autorização')];
 let active=false,starts=0,ends=0,authorizeCalls=0;
 const measurements:Array<number|null|undefined>=[];
 const engine=new ProjectKnowledgeRetrieval(knowledgeLexicalEngine,()=>{starts++;active=true;return ()=>{assert.equal(active,true);active=false;ends++;return 321;};});
 const input={identity,query,candidates:candidateSources,policy,authorize:async()=>{assert.equal(active,false);authorizeCalls++;await Promise.resolve();return true;}};
 const result=await engine.retrieve({...input,observe:value=>measurements.push(value.threadCpuMicros)});
 const baseline=await engine.retrieve(input);
 assert.equal(result.fingerprint,baseline.fingerprint);assert.deepEqual(result.selected,baseline.selected);
 assert.deepEqual([...measurements],[321]);assert.equal(starts,1);assert.equal(ends,1);assert.ok(authorizeCalls>2);
 const unavailable=new ProjectKnowledgeRetrieval(knowledgeLexicalEngine,()=>{throw new Error('unsupported accounting');});
 assert.equal((await unavailable.retrieve({...input,observe:value=>measurements.push(value.threadCpuMicros)})).fingerprint,baseline.fingerprint);
 assert.equal(measurements.at(-1),null);
 const real: Array<number|null|undefined>=[];await new ProjectKnowledgeRetriever().retrieve({...input,observe:value=>real.push(value.threadCpuMicros)});
 if(typeof process.threadCpuUsage==='function')assert.ok(typeof real[0]==='number'&&real[0]>=0);
});
