import * as resourceSecurity from './security';
import {knowledgeRuntime} from './knowledge-runtime';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,unlink,symlink} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {ProjectRegistry,projectReferenceDeclarations,type ProjectKnowledgeProvider} from './project-registry';
import {inspectKnowledgeGraph,prepareKnowledgeCandidates,revalidateKnowledgeCandidates,knowledgePolicyFromHost,knowledgePolicyForManifest,prepareProjectKnowledge,searchAuthorizedHistoricalKnowledge,reviewedAgentKnowledge,withAgentKnowledgeSource} from './knowledge-host';
import {defaultKnowledgeRetrievalPolicy} from './knowledge-retrieval';
import {defaultContextCompilerPolicy,compileContext} from './context-compiler';
import {createContextManifest,hashContextText} from './context-manifest';
import type {Db} from '../db';
import {knowledgeRecordAccess,knowledgeRecordContract} from './knowledge-record-host';
import type {KnowledgeRecord} from './knowledge-record-contract';
import {orbitContextRuntime} from '../orbit-architecture';
import {canExposeProjectResourceKind} from './runtime-code-policy';
import {compareKnowledgeSelection,reviewedKnowledgeProvenance,priorKnowledgeReview} from './knowledge-consistency';

const developmentDocuments=canExposeProjectResourceKind(orbitContextRuntime,'knowledge');
const searchRef=developmentDocuments?'document:knowledge/search':'file:docs/search.md';
const configured=developmentDocuments?'knowledge_retrieval:\n  documents: [knowledge/search, knowledge/private]\n  files: [docs/reference.md]\n':'knowledge_retrieval:\n  files: [docs/reference.md, docs/search.md]\n';
async function fixture(config=configured,provider?:ProjectKnowledgeProvider,records=knowledgeRecordAccess){
 const root=await mkdtemp(join(tmpdir(),'orbit07a-host-'));await mkdir(join(root,'.orbit/knowledge'),{recursive:true});await mkdir(join(root,'docs'));
 await writeFile(join(root,'.orbit/orbit.yaml'),'permissions: [filesystem.read]\n'+config);
 await writeFile(join(root,'.orbit/knowledge/search.md'),'# Agendamento\n\nCalendário institucional e agenda de cursos. api_key=fixturesecret');
 await writeFile(join(root,'.orbit/knowledge/private.md'),'---\npermissions: [filesystem.write]\n---\n# Restrito\nDocumento privado de administração.');
 await writeFile(join(root,'.orbit/knowledge/unselected.md'),'Não deve entrar no corpus sem seleção explícita.');
 await writeFile(join(root,'docs/reference.md'),'# Referência\n\nCalendário das turmas e encontros.');
 await writeFile(join(root,'docs/search.md'),'# Agenda\n\nCalendário institucional. api_key=fixturesecret');
 const state={authorized:true};const db={one:async(_sql:string,p:string[])=>state.authorized&&p[1]==='actor'?{id:'project',name:'Fixture',local_path:root}:null} as unknown as Db;
 const projects=new ProjectRegistry(db,provider,records,resourceSecurity),project=await projects.get('project','actor');
 const options={redactText:resourceSecurity.redactContext,projects,project,user:'actor',workspaceId:'workspace',permissions:['filesystem.read']};
 const identity={runtimeId:projects.contextSource(project,'actor',{workspaceId:'workspace'},{id:'unused',type:'test',origin:'test',resourceId:'unused',version:'1',contentHash:hashContextText('x'),availability:'available',required:false,selectionReason:'fixture',dependencies:[],trust:'documental'}).scope.runtimeId,projectId:'project',workspaceId:'workspace',actorId:'actor',queue:'card_runs' as const,runId:'run',cardId:'card',cardRevision:1,executor:'fixture',executionType:'card_execution'};
 return {root,state,projects,project,options,identity,cleanup:()=>rm(root,{recursive:true,force:true})};
}

test('R11 explicit catalog excludes unselected and unauthorized resources and redacts full bodies',async()=>{
 const f=await fixture();try{const catalog=await prepareKnowledgeCandidates(f.options);assert.equal(catalog.candidates.length,2);assert.ok(catalog.candidates.every(c=>c.source.scope.actorId==='actor'&&c.source.scope.workspaceId==='workspace'&&c.source.version?.startsWith('sha256:')));assert.ok(!JSON.stringify(catalog).includes('fixturesecret'));assert.ok(!JSON.stringify(catalog).includes('Documento privado'));assert.ok(catalog.candidates.some(c=>c.text.includes('[REDACTED]')));await revalidateKnowledgeCandidates(f.options,catalog)}finally{await f.cleanup()}
});
test('project registry categorizes unique authorized references and the compiler receives their versioned evidence',async()=>{
 const f=await fixture('project:\n  type: software\nproject_context:\n  technology: [docs/reference.md]\n  contracts: [docs/reference.md]\n  documentation: [docs/search.md]\nknowledge_retrieval:\n  files: [docs/reference.md]\n  graph: true\n');
 const previousRetrieval=process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED='1';
 try{
  const registered=f.projects.contextCatalog(f.project,'actor',['filesystem.read'],{workspaceId:'workspace'},{status:'observed',baseCommit:'a'.repeat(40)});
  assert.equal(registered.identity?.name,'Fixture');assert.equal(registered.references?.length,2);
  assert.deepEqual(registered.references?.find(reference=>reference.logicalPath==='docs/reference.md')?.categories,['technology','contracts']);
  assert.equal(registered.references?.[0].scope.actorId,'actor');assert.equal(registered.git?.baseCommit,'a'.repeat(40));
  assert.ok(!JSON.stringify(registered).includes('Calendário das turmas'));
  const denied=f.projects.contextCatalog(f.project,'actor',[],{workspaceId:'workspace'},{status:'observed',baseCommit:'a'.repeat(40)});
  assert.equal(denied.references,undefined);assert.equal(denied.git,undefined);
  const catalog=await prepareKnowledgeCandidates(f.options);assert.equal(catalog.candidates.length,2);
  const reference=catalog.candidates.find(candidate=>candidate.source.logicalPath==='docs/reference.md');
  assert.deepEqual(reference?.source.provenance?.projectReferenceKinds,['technology','contracts']);assert.match(reference?.source.version??'',/^sha256:[a-f0-9]{64}$/);
  assert.equal((await prepareKnowledgeCandidates({...f.options,permissions:[]})).candidates.length,0);
  const graph=await inspectKnowledgeGraph(f.options);const observed=graph.sources.find(source=>source.id==='file:docs/reference.md');assert.ok(observed&&'projectReferenceKinds' in observed);assert.deepEqual(observed.projectReferenceKinds,['technology','contracts']);
  const compilerPolicy=defaultContextCompilerPolicy();const prepared=await prepareProjectKnowledge({knowledgeRuntime,...f.options,scope:f.identity,compilerPolicy,policy:defaultKnowledgeRetrievalPolicy(),card:{id:'card',title:'Calendário',description:'Calendário das turmas e encontros',card_revision:1}});
  assert.ok(prepared.sources.some(source=>Array.isArray(source.provenance?.projectReferenceKinds)));assert.equal(compileContext({identity:f.identity,sources:prepared.sources,blocks:prepared.blocks,policy:compilerPolicy}).status,'ready');
  await writeFile(join(f.root,'.orbit/orbit.yaml'),'permissions: [filesystem.read]\n');
  await assert.rejects(()=>revalidateKnowledgeCandidates(f.options,catalog),/configuração do projeto mudou/);
 }finally{if(previousRetrieval===undefined)delete process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;else process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=previousRetrieval;await f.cleanup()}
});

test('project reference declarations reject reserved paths, unknown categories and excess sources',()=>{
 for(const project_context of [{contracts:['.env']},{contracts:['../outside.md']},{bad:['docs/a.md']},{documentation:Array.from({length:30},(_,index)=>`docs/doc-${index}.md`),contracts:['extra.ts']}])assert.throws(()=>projectReferenceDeclarations({project_context},knowledgeRecordAccess),/inválid|reservada|excede/);
});

test('R9/R10 full catalog modification and removal invalidate prior snapshot',async()=>{
 for(const mode of ['change','remove']){const f=await fixture();try{const catalog=await prepareKnowledgeCandidates(f.options);const path=join(f.root,'docs/reference.md');if(mode==='change')await writeFile(path,'Outra versão do documento');else await unlink(path);await assert.rejects(()=>revalidateKnowledgeCandidates(f.options,catalog),/mudou|indisponível|preparação/)}finally{await f.cleanup()}}
});
test('R11/R14 project authorization is rechecked rather than inferred from catalog cache',async()=>{
 const f=await fixture();try{const catalog=await prepareKnowledgeCandidates(f.options);f.state.authorized=false;await assert.rejects(()=>revalidateKnowledgeCandidates(f.options,catalog),/sem acesso/);await assert.rejects(()=>prepareKnowledgeCandidates({...f.options,user:'other'}),/sem acesso/)}finally{await f.cleanup()}
});

test('agent rules use only current authorized reviewed statements and capture their source without text',async()=>{
 const f=await fixture('knowledge_retrieval:\n  records: [shared/agenda]\n');
 try{
  const path='docs/reference.md',directory=join(f.root,knowledgeRecordContract.recordDirectory('shared','agenda'));
  await mkdir(directory,{recursive:true});
  const record=knowledgeRecordContract.buildKnowledgeRecord({runtime:'shared',key:'agenda',category:'engineering',delivery:{milestone:'fixture'},baseline:{},sources:[{path,hash:hashContextText(await readFile(join(f.root,path),'utf8'))}],context:[],statements:['Calendário de recuperação autorizado para turmas.']},undefined,'2026-12-17T00:00:00Z');
  await writeFile(join(directory,record.digest+'.json'),JSON.stringify(record,null,2)+'\n');
  const selector={reference:'shared/agenda',terms:['CALENDÁRIO','autorizado']};
  const proof=await reviewedAgentKnowledge(f.options,selector);assert.ok(proof);assert.equal(proof.digest,record.digest);assert.equal(proof.revision,1);assert.doesNotMatch(JSON.stringify(proof),/Calendário/);
  assert.equal(await reviewedAgentKnowledge(f.options,{...selector,terms:['não presente']}),null);
  assert.equal(await reviewedAgentKnowledge(f.options,{...selector,reference:'shared/undeclared'}),null);
  assert.equal(await reviewedAgentKnowledge({...f.options,permissions:[]},selector),null);
  const sources=await withAgentKnowledgeSource(f.options,[],proof);assert.equal(sources.length,1);assert.equal(sources[0].required,true);assert.equal(sources[0].provenance?.knowledgeRecordDigest,record.digest);
  assert.equal((await withAgentKnowledgeSource(f.options,sources,proof)).length,1);
  await assert.rejects(()=>withAgentKnowledgeSource({...f.options,permissions:[]},sources,proof),/mudou ou não está vigente/);
  f.state.authorized=false;await assert.rejects(()=>withAgentKnowledgeSource(f.options,sources,proof),/sem acesso/);f.state.authorized=true;
  await writeFile(join(f.root,path),'Source changed.');
  assert.equal(await reviewedAgentKnowledge(f.options,selector),null);
  await assert.rejects(()=>withAgentKnowledgeSource(f.options,sources,proof),/mudou ou não está vigente/);
 }finally{await f.cleanup()}
});
test('R12/R13 catalog provenance records host project and workspace without shared actor authorization',async()=>{
 const f=await fixture();try{const first=await prepareKnowledgeCandidates(f.options),other=await prepareKnowledgeCandidates({...f.options,workspaceId:'other-workspace'});assert.notEqual(first.catalogHash,other.catalogHash);assert.ok(other.candidates.every(c=>c.source.scope.workspaceId==='other-workspace'));await assert.rejects(()=>prepareProjectKnowledge({knowledgeRuntime,...f.options,scope:{...f.identity,projectId:'other-product'},compilerPolicy:defaultContextCompilerPolicy(),policy:defaultKnowledgeRetrievalPolicy(),card:{id:'card',title:'Calendário',description:'Turmas',card_revision:1}}),/Identidade/)}finally{await f.cleanup()}
});
test('catalog configuration prohibits glob scans, reserved paths, escaping and symlinks outside checkout',async()=>{
 for(const file of ['../outside.md','.env','node_modules/a.md','docs/*.md','.orbit/cache/index.json','secrets/payment.json','secret/payment.json','credential/token.txt','.orbit/local/token.txt']){const f=await fixture('knowledge_retrieval:\n  files: ['+file+']\n');try{await assert.rejects(()=>prepareKnowledgeCandidates(f.options),/reservado|inválido/)}finally{await f.cleanup()}}
 const f=await fixture();const outside=await mkdtemp(join(tmpdir(),'orbit07a-outside-'));try{await writeFile(join(outside,'secret.md'),'outside');await unlink(join(f.root,'docs/reference.md'));await symlink(join(outside,'secret.md'),join(f.root,'docs/reference.md'));await assert.rejects(()=>prepareKnowledgeCandidates(f.options),/fora do projeto/)}finally{await f.cleanup();await rm(outside,{recursive:true,force:true})}
});
test('empty explicit catalog is controlled and preparation is interruptible',async()=>{
 const f=await fixture('');try{assert.equal((await prepareKnowledgeCandidates(f.options)).candidates.length,0);const controller=new AbortController();controller.abort();await assert.rejects(()=>prepareKnowledgeCandidates({...f.options,signal:controller.signal}),/interrompida/)}finally{await f.cleanup()}
});
test('R17/R18 host composes optional documentary compiler blocks with retrieval evidence',async t=>{
 const enabled=process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED='1';t.after(()=>{if(enabled===undefined)delete process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;else process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=enabled});
 const f=await fixture();try{const policy=defaultContextCompilerPolicy();const prepared=await prepareProjectKnowledge({knowledgeRuntime,...f.options,scope:f.identity,compilerPolicy:policy,policy:defaultKnowledgeRetrievalPolicy(),card:{id:'card',title:'Calendário',description:'Organizar agenda e turmas',card_revision:1}});assert.ok(prepared.result.selected.length>0);assert.ok(prepared.blocks.every(b=>!b.required&&b.priority==='related'));assert.ok(prepared.sources.every(s=>s.trust==='documental'));const compiled=compileContext({identity:f.identity,sources:prepared.sources,blocks:prepared.blocks,policy});assert.equal(compiled.status,'ready');assert.ok(compiled.text.includes('retrieved_reference_data'));assert.ok(!JSON.stringify(prepared.metadata).includes('fixturesecret'));assert.ok(!('text' in prepared.metadata))}finally{await f.cleanup()}
});
test('host opt-in requires compiler and captured policy cannot change or retroactively apply to legacy',()=>{
 const compiler=defaultContextCompilerPolicy();assert.equal(knowledgePolicyFromHost(compiler,{}),null);assert.throws(()=>knowledgePolicyFromHost(null,{ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED:'1'}),/Compiler/);assert.throws(()=>knowledgePolicyFromHost(compiler,{ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED:'true'}),/inválida/);
 assert.equal(knowledgePolicyForManifest(null,{ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED:'1'}),null);
 const identity={runtimeId:'dev',projectId:'project',workspaceId:'workspace',actorId:'actor',queue:'card_runs' as const,runId:'run',cardId:'card',cardRevision:1,executor:'fixture',executionType:'card_execution'};
 const manifest=createContextManifest({identity,sources:[],configuration:{contextCompilation:{policy:JSON.parse(JSON.stringify(compiler))},knowledgeRetrieval:{schemaVersion:1,policy:JSON.parse(JSON.stringify(defaultKnowledgeRetrievalPolicy()))}},git:null,checkout:null,assemblyPolicy:'orbit-context-compiler/1',material:{contextHash:hashContextText('x'),promptHash:hashContextText('x')}});
 assert.deepEqual(knowledgePolicyForManifest(manifest,{ORBIT_CONTEXT_COMPILER_ENABLED:'1',ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED:'1'}),defaultKnowledgeRetrievalPolicy());assert.throws(()=>knowledgePolicyForManifest(manifest,{ORBIT_CONTEXT_COMPILER_ENABLED:'1'}),/mudou/);
});

test('reviewed records enter the compiler and revalidation follows current source and revision',async t=>{
 const enabled=process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED='1';
 t.after(()=>{if(enabled===undefined)delete process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;else process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=enabled});
 const f=await fixture('knowledge_retrieval:\n  records: [shared/agenda]\n');
 try{
  const directory=join(f.root,knowledgeRecordContract.recordDirectory('shared','agenda'));
  await mkdir(directory,{recursive:true});
  const source='docs/reference.md';
  const publish=async(statement:string,previous?:KnowledgeRecord)=>{
   const record=knowledgeRecordContract.buildKnowledgeRecord({runtime:'shared',key:'agenda',category:'engineering',
    delivery:{milestone:'fixture'},baseline:{},sources:[{path:source,hash:hashContextText(await readFile(join(f.root,source),'utf8'))}],context:[],statements:[statement]},previous,'2026-12-17T00:00:00Z');
   await writeFile(join(directory,record.digest+'.json'),JSON.stringify(record,null,2)+'\n');
   return record;
  };
  const first=await publish('Calendário de recuperação revisado para turmas.');
  const catalog=await prepareKnowledgeCandidates(f.options);
  assert.equal(catalog.candidates.length,1);
  assert.equal(catalog.candidates[0].source.type,'knowledge_record');
  assert.equal(catalog.candidates[0].source.provenance?.knowledgeRecordDigest,first.digest);
  assert.ok(!catalog.candidates[0].text.includes('milestone'));
  assert.equal((await prepareKnowledgeCandidates({...f.options,permissions:[]})).candidates.length,0);
  const compiler=defaultContextCompilerPolicy();
  const prepared=await prepareProjectKnowledge({knowledgeRuntime,...f.options,scope:f.identity,compilerPolicy:compiler,policy:defaultKnowledgeRetrievalPolicy(),card:{id:'card',title:'Calendário',description:'Recuperação de turmas',card_revision:1}});
  assert.equal(prepared.sources[0].type,'knowledge_record');
  assert.ok(compileContext({identity:f.identity,sources:prepared.sources,blocks:prepared.blocks,policy:compiler}).text.includes('Calendário de recuperação revisado'));
  const hash=hashContextText('fixture');
  const manifest=createContextManifest({identity:f.identity,sources:prepared.sources,configuration:{},git:null,checkout:null,assemblyPolicy:{},material:{contextHash:hash,promptHash:hash}});
  const reviewInput={manifest,manifestId:'captured',cardRevision:1,developmentFacetRevision:1,developmentFacetHash:hash};
  const initialReview=compareKnowledgeSelection({...reviewInput,currentSources:catalog.candidates.map(item=>item.source)});
  assert.equal(initialReview.status,'current');
  assert.throws(()=>reviewedKnowledgeProvenance(initialReview,1),/comprovada/);
  await writeFile(join(f.root,source),'Referência atualizada.\n'.repeat(4000));
  assert.equal((await prepareKnowledgeCandidates(f.options)).candidates.length,0);
  const historicalRequest={reference:'shared/agenda',revision:1,query:'recuperação',limit:2};
  const historical=await searchAuthorizedHistoricalKnowledge(f.options,historicalRequest);
  assert.equal(historical.mode,'historical-reference-only');assert.equal(historical.validity,'not-revalidated');assert.equal(historical.digest,first.digest);
  assert.match(historical.results[0].text,/Calendário de recuperação revisado/);
  assert.equal(historical.trust,'historical');
  await assert.rejects(()=>searchAuthorizedHistoricalKnowledge({...f.options,permissions:[]},historicalRequest),/catálogo autorizado/);
  await assert.rejects(()=>searchAuthorizedHistoricalKnowledge(f.options,{...historicalRequest,reference:'shared/unconfigured'}),/catálogo autorizado/);
  const pendingReview=compareKnowledgeSelection({...reviewInput,currentSources:[]});
  assert.equal(pendingReview.status,'unavailable');
  assert.throws(()=>reviewedKnowledgeProvenance(pendingReview,1),/comprovada/);
  await assert.rejects(()=>revalidateKnowledgeCandidates(f.options,catalog),/mudou/);
  await assert.rejects(()=>f.projects.revalidateSelection(f.project,'actor',prepared.sources,{workspaceId:'workspace'}),/obsoleto/);
  const second=await publish('Calendário atualizado após reconciliação.',first);
  const retrievedByDigest=await searchAuthorizedHistoricalKnowledge(f.options,{reference:'shared/agenda',digest:first.digest,query:'recuperação',limit:2});
  assert.deepEqual(retrievedByDigest,historical);
  await assert.rejects(()=>searchAuthorizedHistoricalKnowledge(f.options,{...historicalRequest,revision:3}),/indisponível/);
  const latest=await prepareKnowledgeCandidates(f.options);
  assert.equal(latest.candidates[0].source.provenance?.knowledgeRecordDigest,second.digest);
  const latestSources=latest.candidates.map(item=>item.source);
  const review=compareKnowledgeSelection({...reviewInput,currentSources:latestSources});
  assert.equal(review.status,'changed');
  assert.deepEqual(review.records,[{reference:'shared/agenda',capturedDigest:first.digest,baselineDigest:first.digest,observedDigest:second.digest,status:'changed'}]);
  const previous=priorKnowledgeReview(reviewedKnowledgeProvenance(review,1));
  assert.ok(previous);
  const repeat=compareKnowledgeSelection({...reviewInput,developmentFacetRevision:2,currentSources:latestSources,previous});
  assert.equal(repeat.status,'current');
  assert.equal(repeat.records[0].baselineDigest,second.digest);
  assert.throws(()=>compareKnowledgeSelection({...reviewInput,currentSources:[{...latestSources[0],scope:{...latestSources[0].scope,actorId:'other'}}]}),/escopo/);
  const selectedNone=createContextManifest({identity:f.identity,sources:[],configuration:{},git:null,checkout:null,assemblyPolicy:{},material:{contextHash:hash,promptHash:hash}});
  assert.equal(compareKnowledgeSelection({...reviewInput,manifest:selectedNone,currentSources:latestSources}).records.length,0);
  assert.ok(!latest.candidates[0].text.includes('recuperação revisado'));
  await assert.rejects(()=>f.projects.revalidateSelection(f.project,'actor',prepared.sources,{workspaceId:'workspace'}),/obsoleto/);
  const firstPath=join(directory,first.digest+'.json'),raw=await readFile(firstPath,'utf8');
  await writeFile(firstPath,raw.replace('  "statements": [','  "statements": [\n    "Injected unverifiable statement"\n  ],\n  "statements": ['));
  await assert.rejects(()=>searchAuthorizedHistoricalKnowledge(f.options,historicalRequest),/statement lines differ/);
  await writeFile(join(directory,first.digest+'.json'),JSON.stringify({...first,statements:['alterado']}));
  await assert.rejects(()=>prepareKnowledgeCandidates(f.options),/record integrity/);
  await assert.rejects(()=>searchAuthorizedHistoricalKnowledge(f.options,historicalRequest),/record integrity/);
 }finally{await f.cleanup();}
});

test('record configuration excludes other runtime scopes and direct historical JSON paths',async()=>{
 for(const config of [
  'knowledge_retrieval:\n  records: [unrelated-product/agenda]\n',
  'knowledge_retrieval:\n  files: ["Data Doc/Knowledge Records/shared/agenda/old.json"]\n',
 ]){const f=await fixture(config);try{await assert.rejects(()=>prepareKnowledgeCandidates(f.options),/inválid|reservado/)}finally{await f.cleanup();}}
});


test('Graph configuration resolves authorized references, excludes restricted nodes and exposes transitive impact',async()=>{
 const graphConfig=configured+`  relations:\n    - {from: "${searchRef}", to: "file:docs/reference.md", kind: depends_on}\n`+(developmentDocuments?'    - {from: "document:knowledge/private", to: "document:knowledge/search", kind: depends_on}\n':'');
 const f=await fixture(graphConfig);
 try{
  const catalog=await prepareKnowledgeCandidates(f.options);assert.equal(catalog.graph?.edges.length,1);assert.ok(!JSON.stringify(catalog.graph).includes('private'));
  const query=await inspectKnowledgeGraph(f.options,'file:docs/reference.md');assert.deepEqual(query.impact.map(row=>row.sourceId),[searchRef]);
  await assert.rejects(()=>inspectKnowledgeGraph(f.options,'document:knowledge/private'),/não disponível/);
  if(!developmentDocuments){const restricted=await prepareKnowledgeCandidates({...f.options,permissions:[]});assert.equal(restricted.candidates.length,0);assert.equal(restricted.graph,undefined);}
  await writeFile(join(f.root,'.orbit/orbit.yaml'),'permissions: [filesystem.read]\n'+configured);
  await assert.rejects(()=>revalidateKnowledgeCandidates(f.options,catalog),/mudou/);
 }finally{await f.cleanup()}
});

test('Graph declarations reject out-of-catalog nodes and duplicate relations',async()=>{
 for(const suffix of [
  `  relations: [{from: "${searchRef}", to: "file:hidden.md", kind: depends_on}]\n`,
  `  relations: [{from: "${searchRef}", to: "file:docs/reference.md", kind: depends_on}, {from: "${searchRef}", to: "file:docs/reference.md", kind: depends_on}]\n`,
 ]){const f=await fixture(configured+suffix);try{await assert.rejects(()=>prepareKnowledgeCandidates(f.options),/Relação/)}finally{await f.cleanup()}}
});


test('reviewed knowledge record relations follow verified source hashes only with graph enabled',async()=>{
 const f=await fixture('knowledge_retrieval:\n  graph: true\n  records: [shared/agenda]\n  files: [docs/reference.md]\n');
 try{
  const directory=join(f.root,knowledgeRecordContract.recordDirectory('shared','agenda'));await mkdir(directory,{recursive:true});
  const path='docs/reference.md',record=knowledgeRecordContract.buildKnowledgeRecord({runtime:'shared',key:'agenda',category:'engineering',delivery:{milestone:'fixture'},baseline:{},sources:[{path,hash:hashContextText(await readFile(join(f.root,path),'utf8'))}],context:[],statements:['Repasses aprovados.']},undefined,'2026-12-17T00:00:00Z');
  await writeFile(join(directory,record.digest+'.json'),JSON.stringify(record,null,2)+'\n');
  const catalog=await prepareKnowledgeCandidates(f.options);assert.equal(catalog.graph?.edges[0].origin,'reviewed_record');assert.equal(catalog.graph?.edges[0].to,'file:docs/reference.md');
  const impact=await inspectKnowledgeGraph(f.options,'file:docs/reference.md');assert.equal(impact.impact[0].sourceId,catalog.graph?.edges[0].from);
  await writeFile(join(f.root,path),'modified source');const updated=await prepareKnowledgeCandidates(f.options);assert.equal(updated.graph,undefined);assert.equal(updated.candidates.length,1);
  assert.deepEqual((await inspectKnowledgeGraph(f.options)).unavailableReviewedRecords,['shared/agenda']);
  assert.deepEqual((await inspectKnowledgeGraph({...f.options,permissions:[]})).unavailableReviewedRecords,[]);
 }finally{await f.cleanup()}
});


test('development document access remains restricted by runtime policy',async()=>{
 const f=await fixture('knowledge_retrieval:\n  documents: [knowledge/search]\n');
 try{if(developmentDocuments)assert.equal((await prepareKnowledgeCandidates(f.options)).candidates.length,1);else await assert.rejects(()=>prepareKnowledgeCandidates(f.options),/recurso search não encontrado/)}finally{await f.cleanup()}
});


test('functional catalog is retrieved only from the reviewed record of the current product and loses validity with the source',async()=>{
 const f=await fixture('knowledge_retrieval:\n  graph: true\n  functional_catalog: true\n');
 try{
  const runtime=orbitContextRuntime,other=['dev','rumo'].find(id=>id!==runtime)!;
  const path=`Data Doc/Functional Catalog/${runtime}/overview.md`,foreign=`Data Doc/Functional Catalog/${other}/overview.md`;
  await mkdir(join(f.root,`Data Doc/Functional Catalog/${runtime}`),{recursive:true});
  await mkdir(join(f.root,`Data Doc/Functional Catalog/${other}`),{recursive:true});
  const body='# Capacidade funcional\n\nRegra verificável ferrugemvioleta de instalação modular.';
  await writeFile(join(f.root,path),body);await writeFile(join(f.root,foreign),'Regra de outro produto.');
  const directory=join(f.root,knowledgeRecordContract.recordDirectory(runtime,'functional-catalog'));await mkdir(directory,{recursive:true});
  const source='docs/reference.md';
  const record=knowledgeRecordContract.buildKnowledgeRecord({runtime,key:'functional-catalog',category:'functional',delivery:{milestone:'fixture'},baseline:{},sources:[{path:source,hash:hashContextText(await readFile(join(f.root,source),'utf8'))}],context:[{path,hash:hashContextText(body)}],statements:['Capacidade funcional revisada.']},undefined,'2026-12-18T00:00:00Z');
  await writeFile(join(directory,record.digest+'.json'),JSON.stringify(record,null,2)+'\n');
  const catalog=await prepareKnowledgeCandidates(f.options);
  assert.equal(catalog.candidates.length,2);
  const overview=catalog.candidates.find(item=>item.source.type==='functional_catalog')!;
  assert.equal(overview.source.logicalPath,path);assert.ok(overview.text.includes('ferrugemvioleta'));
  assert.equal(overview.source.provenance?.knowledgeRecordDigest,record.digest);
  assert.ok(catalog.graph?.edges.some(relation=>relation.origin==='reviewed_record'));
  await assert.rejects(()=>f.projects.fileSource(f.project,foreign,'actor',{workspaceId:'workspace'}),/outro produto/);
  await revalidateKnowledgeCandidates(f.options,catalog);
  await writeFile(join(f.root,source),'Fonte revisada posteriormente.');
  assert.equal((await prepareKnowledgeCandidates(f.options)).candidates.length,0);
  await assert.rejects(()=>f.projects.revalidateSelection(f.project,'actor',[overview.source],{workspaceId:'workspace'}),/obsoleto/);
 }finally{await f.cleanup()}
});

test('functional entities, reviewed rule semantics and explicit document links share the authorized impact graph',async()=>{
 const f=await fixture('knowledge_retrieval:\n  graph: true\n  functional_catalog: true\n  files: [docs/reference.md, docs/search.md]\n');
 try{
  const runtime=orbitContextRuntime,base=`Data Doc/Functional Catalog/${runtime}`,source='docs/reference.md',overview=base+'/overview.md',structured=base+'/catalog.json';
  await writeFile(join(f.root,source),'# Regra\n[Agenda relacionada](search.md)');
  const sha256=hashContextText(await readFile(join(f.root,source),'utf8'));
  const catalog={schemaVersion:1,runtime,authority:'signed-runtime-catalog-and-source-declarations',largeCatalogMetadata:'x'.repeat(140_000),plugins:[{id:'base',name:'Base',version:'1.0.0',status:'active',dependencies:[],source:{path:source,sha256}},{id:'extension',name:'Extensão',version:'2.0.0',status:'active',dependencies:['base'],parentPlugin:'base',source:{path:source,sha256}}],rules:[{id:'rule',status:'current',pluginIds:['extension'],statement:'Regra de consentimento revisada.',sources:[{path:source,sha256}]}]};
  await mkdir(join(f.root,base),{recursive:true});await writeFile(join(f.root,overview),'Resumo funcional.');await writeFile(join(f.root,structured),JSON.stringify(catalog));
  const record=knowledgeRecordContract.buildKnowledgeRecord({runtime,key:'functional-catalog',category:'functional',delivery:{milestone:'fixture'},baseline:{},sources:[{path:source,hash:sha256}],context:[{path:overview,hash:hashContextText('Resumo funcional.')},{path:structured,hash:hashContextText(JSON.stringify(catalog))}],statements:['Catálogo revisado.']},undefined,'2026-12-18T00:00:00Z');
  const directory=join(f.root,knowledgeRecordContract.recordDirectory(runtime,'functional-catalog'));await mkdir(directory,{recursive:true});await writeFile(join(directory,record.digest+'.json'),JSON.stringify(record,null,2)+'\n');
  const snapshot=await inspectKnowledgeGraph(f.options,`functional:${runtime}:rule:rule`);
  assert.equal(snapshot.functionalGraph?.status,'current');assert.equal(snapshot.functionalGraph?.entities,3);
  assert.ok(snapshot.impact.some(item=>item.sourceId===`functional:${runtime}:plugin:extension`));
  assert.ok(!snapshot.impact.some(item=>item.sourceId===`functional:${runtime}:plugin:base`));
  assert.ok(snapshot.graph?.edges.some(edge=>edge.origin==='source_reference'&&edge.from==='file:docs/reference.md'&&edge.to==='file:docs/search.md'));
  assert.ok(snapshot.sources.some(source=>source.id===`functional:${runtime}:plugin:base`&&source.type==='functional_plugin'));
  assert.doesNotMatch(JSON.stringify(snapshot),/Regra de consentimento revisada/);
  const dependency=await inspectKnowledgeGraph(f.options,`functional:${runtime}:plugin:base`);
  assert.ok(dependency.impact.some(item=>item.sourceId===`functional:${runtime}:plugin:extension`));
  const reference=await inspectKnowledgeGraph(f.options,'file:docs/search.md');assert.ok(reference.related.some(item=>item.sourceId==='file:docs/reference.md'));assert.ok(!reference.impact.some(item=>item.sourceId==='file:docs/reference.md'));
  const denied=await inspectKnowledgeGraph({...f.options,permissions:[]});assert.equal(denied.functionalGraph?.status,'unavailable');assert.ok(!denied.graph?.nodes.some(node=>node.anchorSourceId));
  await writeFile(join(f.root,source),'Changed source.');await assert.rejects(()=>inspectKnowledgeGraph(f.options,`functional:${runtime}:rule:rule`),/não disponível/);
 }finally{await f.cleanup()}
});


test('product knowledge uses the demand identity and revalidates dependency scope, bodies and graph',async t=>{
 const enabled=process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED='1';
 t.after(()=>{if(enabled===undefined)delete process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED;else process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED=enabled});
 let visible=true,revision=1,captures=0;
 const provider:ProjectKnowledgeProvider={id:'fixture-dependencies',async capture(input){
  captures++;assert.equal(input.cardId,'card');assert.equal(input.cardRevision,1);assert.equal(input.workspaceId,'workspace');assert.equal(input.actorId,'actor');
  if(!visible)return {sources:[],relations:[]};
  const texts=['Demanda para Calendário','Critérios de Calendário revisão '+revision];
  return {sources:texts.map((text,index)=>({source:{id:'fixture:'+index,type:'demand_dependency',resourceId:String(index),version:String(revision),contentHash:hashContextText(text),availability:'available',required:false,selectionReason:'fixture',dependencies:[],trust:'observation'},text})),relations:[{from:'fixture:0',to:'fixture:1',kind:'depends_on',origin:'source_dependency'},{from:'fixture:1',to:'fixture:0',kind:'depends_on',origin:'source_dependency'}]};
 }};
 const f=await fixture('knowledge_retrieval: {}\n',provider);
 try{
  const options={...f.options,demand:{cardId:'card',cardRevision:1}};
  const catalog=await prepareKnowledgeCandidates(options);
  assert.equal(catalog.candidates.length,2);assert.equal(catalog.graph?.edges.length,2);
  const source=catalog.candidates[1].source;
  assert.equal(source.origin,'product_knowledge');assert.equal(source.provenance?.demandCardId,'card');
  const before=captures;
  await f.projects.revalidateSelection(f.project,'actor',catalog.candidates.map(c=>c.source),{workspaceId:'workspace'});
  assert.equal(captures-before,1);
  const retrieval=await prepareProjectKnowledge({knowledgeRuntime,...f.options,scope:f.identity,compilerPolicy:defaultContextCompilerPolicy(),policy:defaultKnowledgeRetrievalPolicy(),card:{id:'card',card_revision:1,title:'Calendário',description:'Critérios'}});
  assert.ok(retrieval.sources.some(s=>s.id==='fixture:1'));
  assert.equal(compileContext({identity:f.identity,sources:retrieval.sources,blocks:retrieval.blocks,policy:defaultContextCompilerPolicy()}).status,'ready');
  assert.ok((await f.projects.readContributedKnowledge(f.project,'actor',{workspaceId:'workspace'},source)).text.includes('Critérios'));
  revision++;await assert.rejects(()=>revalidateKnowledgeCandidates(options,catalog),/mudou/);
  visible=false;await assert.rejects(()=>f.projects.readContributedKnowledge(f.project,'actor',{workspaceId:'workspace'},source),/indisponível/);
  f.state.authorized=false;await assert.rejects(()=>prepareKnowledgeCandidates(options),/sem acesso/);
 }finally{await f.cleanup()}
});

test('declared package metadata remains retrievable above the ordinary file bound while complete projection changes invalidate evidence',async()=>{
 const f=await fixture('project_context:\n  dependencies: [package.json]\n  versions: [package.json]\n');
 try{
  const manifest={name:'fixture',version:'1.2.3',dependencies:{example:'1.0.0'},orbit:{format:1,files:Array.from({length:1000},(_,index)=>({source:`src/projected-long-name-${index}.ts`,target:`apps/api/src/projected-long-name-${index}.ts`}))}};
  const raw=JSON.stringify(manifest,null,2);assert.ok(Buffer.byteLength(raw)>64_000);await writeFile(join(f.root,'package.json'),raw);
  await assert.rejects(()=>f.projects.fileSource(f.project,'package.json','actor',{workspaceId:'workspace'}),/64 KB/);
  const catalog=await prepareKnowledgeCandidates(f.options);const candidate=catalog.candidates.find(c=>c.source.logicalPath==='package.json');assert.ok(candidate);
  assert.equal(candidate.source.provenance?.materialPolicy,'package-manifest-metadata/1');assert.equal(candidate.source.provenance?.rawHash,hashContextText(raw));
  assert.ok(Buffer.byteLength(candidate.text)<1000);assert.match(candidate.text,/"projectedFileCount": 1000/);assert.match(candidate.text,/"version": "1.2.3"/);assert.doesNotMatch(candidate.text,/projected-long-name/);
  const observed=await f.projects.revalidateSelection(f.project,'actor',[candidate.source],{workspaceId:'workspace'});assert.equal(observed[0].contentHash,candidate.source.contentHash);assert.equal(observed[0].provenance?.rawHash,candidate.source.provenance?.rawHash);
  manifest.orbit.files[999].target='changed.ts';await writeFile(join(f.root,'package.json'),JSON.stringify(manifest,null,2));
  await assert.rejects(()=>revalidateKnowledgeCandidates(f.options,catalog),/mudou|indisponível/);
 }finally{await f.cleanup();}
});


test('project preparation and revalidation use the injected record access contract',async()=>{
 const calls:string[]=[];let material='Injected reference';
 const reader={...knowledgeRecordAccess, async readScopedKnowledgeResource(root:string,path:string,runtime:string,maxBytes?:number){
  if(path==='docs/reference.md'){calls.push(path);return material;}
  return knowledgeRecordAccess.readScopedKnowledgeResource(root,path,runtime,maxBytes);
 },async readCurrentKnowledgeRecord(_root:string,reference:string){calls.push(reference);return null;}};
 const f=await fixture('knowledge_retrieval:\n  files: [docs/reference.md]\n  records: [shared/agenda]\n',undefined,reader);
 try{
  const catalog=await prepareKnowledgeCandidates(f.options);
  assert.equal(catalog.candidates[0].text,material);assert.deepEqual(catalog.unavailableReviewedRecords,['shared/agenda']);
  assert.ok(calls.includes('docs/reference.md')&&calls.includes('shared/agenda'));
  await revalidateKnowledgeCandidates(f.options,catalog);
  material='Changed injected reference';await assert.rejects(()=>revalidateKnowledgeCandidates(f.options,catalog),/corpus.*mudou/);
 }finally{await f.cleanup();}
});

test('reviewed history has its own byte limit while ordinary context stays bounded',async()=>{
 const f=await fixture('knowledge_retrieval:\n  records: [shared/agenda]\n');
 try{
  const directory=join(f.root,knowledgeRecordContract.recordDirectory('shared','agenda'));
  await mkdir(directory,{recursive:true});
  const path='docs/reference.md';
  const record=knowledgeRecordContract.buildKnowledgeRecord({runtime:'shared',key:'agenda',category:'engineering',
   delivery:{milestone:'fixture',receipt:'x'.repeat(65_000)},baseline:{},
   sources:[{path,hash:hashContextText(await readFile(join(f.root,path),'utf8'))}],context:[],
   statements:['Calendário revisado.']},undefined,'2026-12-17T00:00:00Z');
  const raw=JSON.stringify(record,null,2)+'\n',file=join(directory,record.digest+'.json');
  assert.ok(Buffer.byteLength(raw)>64_000);
  await writeFile(file,raw);
  const current=await knowledgeRecordAccess.readCurrentKnowledgeRecord(f.root,'shared/agenda',orbitContextRuntime);
  assert.equal(current?.record.digest,record.digest);
  assert.match(current!.text,/Calendário revisado/);
  assert.doesNotMatch(current!.text,/xxxx/);
  const catalog=await prepareKnowledgeCandidates(f.options);
  const candidate=catalog.candidates.find(item=>item.source.logicalPath===current!.path);
  assert.ok(candidate);assert.doesNotMatch(candidate.text,/xxxx/);
  await f.projects.revalidateSelection(f.project,"actor",[candidate.source],{workspaceId:"workspace"});
  await assert.rejects(()=>f.projects.fileSource(f.project,current!.path,"actor",{}, {type:"knowledge_record"}),/64 KB/);
  await writeFile(join(f.root,'docs/large.md'),raw);
  await assert.rejects(()=>knowledgeRecordAccess.readScopedKnowledgeResource(f.root,'docs/large.md',orbitContextRuntime),/64 KB/);
  await writeFile(file,raw.padEnd(1_000_001));
  await assert.rejects(()=>knowledgeRecordAccess.readCurrentKnowledgeRecord(f.root,'shared/agenda',orbitContextRuntime),/limite de leitura/);
 }finally{await f.cleanup()}
});
