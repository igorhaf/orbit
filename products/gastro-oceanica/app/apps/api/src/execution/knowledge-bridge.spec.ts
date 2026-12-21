import * as resourceSecurity from './security';
import {knowledgeRuntime} from './knowledge-runtime';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {ProjectRegistry} from './project-registry';
import {prepareProjectKnowledge} from './knowledge-host';
import {defaultKnowledgeRetrievalPolicy} from './knowledge-retrieval';
import {defaultContextCompilerPolicy,compileContext,compilationMetadata} from './context-compiler';
import {createContextManifest,hashContextText,hashContextValue,type StoredContextManifest} from './context-manifest';
import {createKnowledgeBridgeCallback,assertKnowledgeBridgeMetadata} from './knowledge-bridge';
import {contextBridgePolicyFromHost,contextBridgePolicyForManifest} from './context-bridge-host';
import {knowledgeRecordAccess,knowledgeRecordContract} from './knowledge-record-host';
import {ContextBridge,type ContextBridgeAuditEvent} from './context-bridge';
import {ContextBridgeMcpAdapter} from './context-bridge-mcp';
import type {Db} from '../db';
import {orbitContextRuntime} from '../orbit-architecture';
import {canExposeProjectResourceKind} from './runtime-code-policy';

const developmentDocuments=canExposeProjectResourceKind(orbitContextRuntime,'knowledge');
async function fixture(graph=false,history=false){
 const directory=await mkdtemp(join(tmpdir(),'orbit07b-knowledge-'));await mkdir(join(directory,'.orbit/knowledge'),{recursive:true});await mkdir(join(directory,'docs'));
 const prefix=developmentDocuments?'.orbit/knowledge/':'docs/';
 const agendaSource=developmentDocuments?'document:knowledge/agenda':'file:docs/agenda.md',financialSource=developmentDocuments?'document:knowledge/financeiro':'file:docs/financeiro.md';
 const baseConfig='permissions: [filesystem.read]\nknowledge_retrieval:\n'+(developmentDocuments?'  documents: [knowledge/agenda, knowledge/financeiro]\n':'  files: [docs/agenda.md, docs/financeiro.md]\n');
 await writeFile(join(directory,'.orbit/orbit.yaml'),baseConfig+(graph?`  relations: [{from: "${agendaSource}", to: "${financialSource}", kind: depends_on}]\n`:'')+(history?'  records: [shared/fixture]\n':''));
 await writeFile(join(directory,prefix+'agenda.md'),'# Calendário\n\nCalendário das turmas e encontros semanais.');
 await writeFile(join(directory,prefix+'financeiro.md'),'# Pagamento\n\nPagamento parcelado mensal e comprovante financeiro.');
 let historicalDigest:string|undefined;
 if(history){
  const recordDirectory=join(directory,knowledgeRecordContract.recordDirectory('shared','fixture'));await mkdir(recordDirectory,{recursive:true});
  const source='docs/review.md';
  const historical=knowledgeRecordContract.buildKnowledgeRecord({runtime:'shared',key:'fixture',category:'engineering',delivery:{milestone:'fixture'},baseline:{},sources:[{path:source,hash:hashContextText('Initial reviewed source')}],context:[],statements:['Archived historical statement.']},undefined,'2026-12-17T00:00:00Z');
  const latest=knowledgeRecordContract.buildKnowledgeRecord({runtime:'shared',key:'fixture',category:'engineering',delivery:{milestone:'fixture'},baseline:{},sources:[{path:source,hash:hashContextText('Current reviewed source')}],context:[],statements:['Current reviewed statement.']},historical,'2026-12-18T00:00:00Z');
  await writeFile(join(directory,source),'Current reviewed source');
  for(const record of [historical,latest])await writeFile(join(recordDirectory,record.digest+'.json'),JSON.stringify(record,null,2)+'\n');
  historicalDigest=historical.digest;
 }
 const saved={compiler:process.env.ORBIT_CONTEXT_COMPILER_ENABLED,retrieval:process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED,bridge:process.env.ORBIT_CONTEXT_BRIDGE_ENABLED,dynamic:process.env.ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED,history:process.env.ORBIT_CONTEXT_BRIDGE_HISTORY_ENABLED};
 process.env.ORBIT_CONTEXT_COMPILER_ENABLED='1';process.env.ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED='1';process.env.ORBIT_CONTEXT_BRIDGE_ENABLED='1';process.env.ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED='1';process.env.ORBIT_CONTEXT_BRIDGE_HISTORY_ENABLED=history?'1':'0';
 const state={authorized:true,active:true,authorizations:0};const db={one:async()=>state.authorized?{id:'project',name:'Fixture',local_path:directory}:null} as unknown as Db;
 const projects=new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity),project=await projects.get('project','actor');
 const identity={...projects.contextSource(project,'actor',{workspaceId:'workspace'},{id:'none',type:'reference',origin:'test',resourceId:'none',version:'1',contentHash:hashContextText('x'),availability:'available',required:false,selectionReason:'fixture',dependencies:[],trust:'documental'}).scope,queue:'card_runs' as const,runId:'run',cardId:'card',cardRevision:1,executor:'fixture',executionType:'card_execution'};
 const compiler=defaultContextCompilerPolicy(),retrieval=await prepareProjectKnowledge({redactText:resourceSecurity.redactContext,knowledgeRuntime,projects,project,user:'actor',scope:identity,permissions:['filesystem.read'],compilerPolicy:compiler,policy:defaultKnowledgeRetrievalPolicy(),card:{id:'card',title:'Calendário',description:'Calendário',card_revision:1}});
 const compiled=compileContext({identity,sources:retrieval.sources,blocks:retrieval.blocks,policy:compiler});assert.equal(compiled.status,'ready');
 const knowledge={...retrieval.metadata},compilation=compilationMetadata(compiled),bridge=contextBridgePolicyFromHost(compilation,process.env,knowledge);
 const manifest=createContextManifest({identity,sources:retrieval.sources,configuration:{contextCompilation:compilation,knowledgeRetrieval:knowledge,contextBridge:JSON.parse(JSON.stringify(bridge))},git:{status:'not_applicable'},checkout:{mode:'shared'},assemblyPolicy:compiler.id,material:{contextHash:compiled.compiledHash,promptHash:compiled.compiledHash}});
 const record:StoredContextManifest={id:'manifest',queue:'card_runs',runId:'run',turn:0,parentId:null,manifest,createdAt:new Date().toISOString()};
 const options={record,projects,project,permissions:['filesystem.read'],authorize:async(signal:AbortSignal)=>{state.authorizations++;if(signal.aborted||!state.active)throw new Error('authority-lost')}};
 const callback=await createKnowledgeBridgeCallback(options);
 return {directory,projects,project,state,record,options,callback,knowledge,compilation,bridge:bridge!,historicalDigest,prefix,baseConfig,financialSource,cleanup:async()=>{for(const [key,value] of Object.entries({ORBIT_CONTEXT_COMPILER_ENABLED:saved.compiler,ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED:saved.retrieval,ORBIT_CONTEXT_BRIDGE_ENABLED:saved.bridge,ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED:saved.dynamic,ORBIT_CONTEXT_BRIDGE_HISTORY_ENABLED:saved.history})){if(value===undefined)delete process.env[key];else process.env[key]=value}await rm(directory,{recursive:true,force:true})}};
}

test('Historical Bridge queries preserve the captured policy and return only explicitly selected reviewed statements',async()=>{
 const f=await fixture(false,true);let broker:ContextBridge|undefined;
 try{
  assert.ok(f.callback.history);assert.equal(f.bridge.knowledge?.history,true);
  const previous=hashContextValue(f.record.manifest),events:ContextBridgeAuditEvent[]=[];
  broker=new ContextBridge({record:f.record,ownerId:'owner',limits:f.bridge.limits,knowledge:{policy:f.bridge.knowledge!,...f.callback},authorize:f.options.authorize,observe:async()=>({sources:f.record.manifest.sources}),read:async()=>{throw Error('Unexpected source read.');},audit:async event=>{events.push(event)}});
  const response=await broker.query({schemaVersion:1,id:'history-1',capability:'knowledge.history',parameters:{reference:'shared/fixture',revision:1,query:'Archived',limit:1}});
  assert.equal(response.status,'ok');assert.equal(response.data.digest,f.historicalDigest);assert.equal(response.data.validity,'not-revalidated');assert.equal(response.data.mode,'historical-reference-only');assert.match(JSON.stringify(response.data.results),/Archived historical statement/);assert.equal(hashContextValue(f.record.manifest),previous);
  const metadata=events.find(event=>event.phase==='response_prepared');assert.equal(metadata?.sourceVersion,'revision-1');assert.equal(typeof metadata?.sourceHash,'string');assert.ok(!JSON.stringify(events).includes('Archived')&&!JSON.stringify(events).includes('shared/fixture'));
  const mcp=new ContextBridgeMcpAdapter({query:request=>broker!.query(request),close:reason=>broker!.close(reason),signal:broker.signal,capabilities:broker.descriptor().capabilities,knowledge:f.bridge.knowledge});
  await mcp.handleJsonRpc({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'fixture',version:'1'}}});await mcp.handleJsonRpc({jsonrpc:'2.0',method:'notifications/initialized'});
  const tools=await mcp.handleJsonRpc({jsonrpc:'2.0',id:2,method:'tools/list'});assert.match(JSON.stringify(tools),/orbit_knowledge_history/);
  const call=await mcp.handleJsonRpc({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'orbit_knowledge_history',arguments:{reference:'shared/fixture',digest:f.historicalDigest,query:'Archived',limit:1}}});assert.match(JSON.stringify(call),/Archived historical statement/);
  await assert.rejects(()=>f.callback.history!({reference:'shared/unknown',revision:1,query:'Archived',limit:1},new AbortController().signal),/catálogo autorizado/);
  f.state.authorized=false;await assert.rejects(()=>f.callback.history!({reference:'shared/fixture',revision:1,query:'Archived',limit:1},new AbortController().signal));
  await mcp.close();
 }finally{await broker?.close();await f.cleanup();}
});

test('Historical capability stays pinned for legacy bindings and honors card-only host opt-in',async()=>{
 const old=await fixture();
 try{process.env.ORBIT_CONTEXT_BRIDGE_HISTORY_ENABLED='1';assert.equal(contextBridgePolicyForManifest(old.record.manifest)?.knowledge?.history,undefined);assert.equal((await createKnowledgeBridgeCallback(old.options)).history,undefined)}finally{await old.cleanup()}
 const f=await fixture(false,true),keys=['ORBIT_CARD_CONTEXT_BRIDGE_ENABLED','ORBIT_CARD_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED','ORBIT_CARD_CONTEXT_BRIDGE_HISTORY_ENABLED'] as const;
 const saved=keys.map(key=>process.env[key]);
 try{
  for(const key of keys)process.env[key]='1';
  process.env.ORBIT_CONTEXT_BRIDGE_ENABLED='0';process.env.ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED='0';process.env.ORBIT_CONTEXT_BRIDGE_HISTORY_ENABLED='0';
  assert.equal(contextBridgePolicyForManifest(f.record.manifest)?.knowledge?.history,true);
  assert.equal((await f.callback.history!({reference:'shared/fixture',revision:1,query:'Archived',limit:1},new AbortController().signal)).digest,f.historicalDigest);
  process.env.ORBIT_CARD_CONTEXT_BRIDGE_HISTORY_ENABLED='0';
  await assert.rejects(()=>f.callback.history!({reference:'shared/fixture',revision:1,query:'Archived',limit:1},new AbortController().signal),/política de consulta histórica mudou/);
 }finally{for(const [index,key] of keys.entries()){if(saved[index]===undefined)delete process.env[key];else process.env[key]=saved[index]}await f.cleanup()}
});

test('07B searches a captured candidate omitted from initial context without mutating historical manifest',async()=>{
 const f=await fixture();try{assert.ok(!f.record.manifest.sources.some(s=>s.id===f.financialSource));const historical=hashContextValue(f.record.manifest);const found=await f.callback.search('Pagamento',3,new AbortController().signal);assert.equal(found.status,'matched');assert.equal(found.selected[0].source.id,f.financialSource);assert.equal(found.queryFields[0],'dynamic_query');assert.equal(found.cardRevision,1);assert.equal(found.corpusHash,f.knowledge.corpusHash);assert.equal(hashContextValue(f.record.manifest),historical);assert.ok(f.state.authorizations>2)}finally{await f.cleanup()}
});
test('07B full corpus changes refuse even when changed source is unrelated to the query',async()=>{
 const f=await fixture();try{await writeFile(join(f.directory,f.prefix+'financeiro.md'),'Outra versão financeira.');await assert.rejects(()=>f.callback.search('Calendário',1,new AbortController().signal),/capturado mudou|preparação/)}finally{await f.cleanup()}
});
test('07B adding a configured candidate cannot expand an existing run corpus',async()=>{
 const f=await fixture();try{await writeFile(join(f.directory,f.prefix+'new.md'),'Calendário adicional');if(developmentDocuments){(f.project.config.knowledge_retrieval as {documents:string[]}).documents.push('knowledge/new');f.project.resources.push({id:'new',name:'new',kind:'knowledge',file:'new.md'});}else{(f.project.config.knowledge_retrieval as {files:string[]}).files.push('docs/new.md');}await assert.rejects(()=>f.callback.search('Calendário',1,new AbortController().signal),/capturado mudou/)}finally{await f.cleanup()}
});
test('07B permission revocation and cancelled bindings do not return chunks',async()=>{
 for(const mode of ['project','lease','signal','source']){const f=await fixture();try{const controller=new AbortController();if(mode==='project')f.state.authorized=false;else if(mode==='lease')f.state.active=false;else if(mode==='signal')controller.abort();else if(developmentDocuments)await writeFile(join(f.directory,f.prefix+'financeiro.md'),'---\npermissions: [filesystem.write]\n---\nPagamento restrito');else f.options.permissions.splice(0);await assert.rejects(()=>f.callback.search('Pagamento',1,controller.signal));}finally{await f.cleanup()}}
});
test('07B callback validates query/limit and keeps captured policy stable across queries',async()=>{
 const f=await fixture();try{for(const [query,limit] of [['',1],['x'.repeat(1025),1],['Pagamento',0],['Pagamento',4]] as Array<[string,number]>)await assert.rejects(()=>f.callback.search(query,limit,new AbortController().signal),/Parâmetros/);const first=await f.callback.search('Pagamento',1,new AbortController().signal),second=await f.callback.search('Pagamento',3,new AbortController().signal);assert.equal(first.corpusHash,second.corpusHash);assert.equal(first.fingerprint,second.fingerprint)}finally{await f.cleanup()}
});
test('07B host activation requires complete 07A evidence and preserves legacy capability policy',async()=>{
 const f=await fixture();try{const enabled=JSON.parse(JSON.stringify(process.env));assert.equal(contextBridgePolicyFromHost(f.compilation,{...enabled,ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED:'0'},f.knowledge)?.knowledge,undefined);assert.deepEqual(contextBridgePolicyFromHost(f.compilation,enabled,f.knowledge)?.knowledge,{schemaVersion:1,maxQueryBytes:1024,maxResults:3});assert.throws(()=>contextBridgePolicyFromHost(f.compilation,enabled),/incompleto/);assert.throws(()=>contextBridgePolicyFromHost(f.compilation,{...enabled,ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED:'0'},f.knowledge),/capturada/);const oldBridge=contextBridgePolicyFromHost(f.compilation,{...enabled,ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED:'0'},f.knowledge);const base=Object.fromEntries(Object.entries(f.record.manifest).filter(([key])=>!['schemaVersion','fingerprint','integrityHash','captureStatus'].includes(key))) as Omit<typeof f.record.manifest,'schemaVersion'|'fingerprint'|'integrityHash'|'captureStatus'>;const old=createContextManifest({...base,configuration:{...f.record.manifest.configuration,contextBridge:JSON.parse(JSON.stringify(oldBridge))}});assert.equal(contextBridgePolicyForManifest(old,enabled)?.knowledge,undefined);const incomplete=JSON.parse(JSON.stringify(f.knowledge));delete incomplete.considered[0].sourceIdentityHash;assert.throws(()=>assertKnowledgeBridgeMetadata(incomplete),/histórica/)}finally{await f.cleanup()}
});


test('dynamic bridge retrieval preserves the captured graph, provenance and query scope',async()=>{
 const f=await fixture(true);try{
  const result=await f.callback.search('Calendário',3,new AbortController().signal);
  assert.equal(result.graph?.hash,(f.knowledge.graph as {hash:string}).hash);
  assert.ok(result.selected.some(chunk=>chunk.source.id===f.financialSource&&chunk.graphPath));
  await writeFile(join(f.directory,'.orbit/orbit.yaml'),f.baseConfig);
  await assert.rejects(()=>f.callback.search('Calendário',3,new AbortController().signal),/mudou/);
 }finally{await f.cleanup()}
});
