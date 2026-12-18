import test from 'node:test';
import assert from 'node:assert/strict';
import {ForbiddenException,HttpException} from '@nestjs/common';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import type {AccessRequest} from '../../access/access';
import {postRunCoverageComplete,classifyReconciliationEvidence,CodexIdeController,CodexIdeService,validateReconciliationChanges,proposeCardFacets,manageFacetProposals,facetBackfillInventory,generateFacetBackfillBatch,applyFacetBackfillBatch} from './codex-ide.controller';
import {canUseAiCodeDevelopment} from '../../execution/runtime-code-policy';
import {orbitContextRuntime} from '../../orbit-architecture';
import {applyReversePatch} from './undo';
import {codexIdePlugin} from './codex-ide.plugin';
import {PluginRegistry} from '../../execution/registries';
import {PromptSessionsService} from '../ai/prompt-sessions';
import {CardLayoutsService} from '../card-layouts';
const validDevelopmentProposal=(overrides:Record<string,string>={})=>({objective:'Objetivo',expected_result:'Resultado esperado',acceptance_criteria:'Critérios verificáveis',functional_summary:'Resumo funcional',delivered_result:'Resultado entregue',scope_impact:'Impacto delimitado',components:'Componentes envolvidos',dependencies:'Dependências conhecidas',...overrides});
test('proposal listing authorizes before reading and rechecks the authorized board',async()=>{
 const id='00000000-0000-0000-0000-000000000001',queries:string[]=[];
 let present=true,board='board';
 const query=async(sql:string,args:unknown[]=[])=>{queries.push(sql);assert.doesNotMatch(sql,/BEGIN|FOR UPDATE/);assert.doesNotMatch(sql,/[cl]\.archived_at IS NULL/);if(sql.startsWith('SELECT b.id'))return {rows:present?[{board_id:board}]:[]};assert.match(sql,/b.closed_at IS NULL/);assert.match(sql,/b.id=\$3/);return {rows:args[2]===board?[{id:'proposal'}]:[]}};
 const db={pool:{query,connect:async()=>{throw Error('unexpected transaction')}}};
 const access={boardPermission:async(_board:string,_actor:string,permission:string)=>permission==='boards.read'};
 assert.deepEqual(await manageFacetProposals('actor',id,null,null,db as never,access as never),[{id:'proposal'}]);
 await assert.rejects(manageFacetProposals('actor',id,null,null,db as never,{boardPermission:async()=>false} as never),(error:HttpException)=>error.getStatus()===403);
 present=false;await assert.rejects(manageFacetProposals('actor',id,null,null,db as never,access as never),(error:HttpException)=>error.getStatus()===404);
 present=true;assert.deepEqual(await manageFacetProposals('actor',id,null,null,db as never,{boardPermission:async()=>{board='changed';return true}} as never),[]);
});
test('facet backfill inventory requires ROOT and board read and includes archived metadata only',async()=>{
 const board='00000000-0000-0000-0000-000000000001';
 let reads=0;
 const db={one:async()=>({id:board}),query:async(sql:string)=>{assert.match(sql,/project_environment_id/);assert.doesNotMatch(sql,/c\.description|f\.content/);return [{id:'card',card_type_id:'business-management',archived:true,source:'management'}]}};
 const access={isRoot:async()=>true,boardPermission:async(_board:string,_actor:string,permission:string)=>{assert.equal(permission,'boards.read');reads++;return true}};
 const result=await facetBackfillInventory('actor','prod',board,db as never,access as never);
 assert.deepEqual(result.counts,{total:1,archived:1});assert.equal(reads,2);
 await assert.rejects(facetBackfillInventory('actor','prod',board,db as never,{...access,isRoot:async()=>false} as never),(e:HttpException)=>e.getStatus()===403);
 await assert.rejects(facetBackfillInventory('actor','prod',board,db as never,{...access,boardPermission:async()=>false} as never),(e:HttpException)=>e.getStatus()===403);
 await assert.rejects(facetBackfillInventory('actor','prod',board,{...db,one:async()=>null} as never,access as never),(e:HttpException)=>e.getStatus()===404);
});
test('manual facet edits reject forged reconciliation metadata before writing',async()=>{
 let connected=false;
 const db={pool:{connect:async()=>{connected=true;throw new Error('unexpected write')}}};
 const layouts=new CardLayoutsService(db as never,{cardBoard:async()=> 'board',access:{boardPermission:async()=>true}} as never,new PluginRegistry());
 const invalidFields=[
  {reconciliation:{source_facet:'management',source_revision:1,source_hash:'a'.repeat(64)}},
  {reconciliation:null},
  {origin:'reconciliation'},
  {provenance:{proposal_id:'fake'}},
 ];
 for(const fields of invalidFields){
  await assert.rejects(()=>layouts.setFacet('card','user','development',{content:{},expected_revision:0,request_key:'key',...fields}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===400,Object.keys(fields).join(', '));
 }
 assert.equal(connected,false);
});
test('facet proposal retries reserve before provider and never call it twice',async()=>{
 const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',hash='a'.repeat(64);
 const rows=new Map<string,{fingerprint:string;status:string;proposal:unknown;error:string|null}>();
 let calls=0,allowed=true,revision=2,committed=false;
 const facet=()=>({board_id:'board',environment_id:'prod',revision,content:{objective:'source'},content_hash:hash,target_revision:0,target_hash:hash});
 const query=async(sql:string,args:unknown[]=[])=>{
  if(sql==='BEGIN'||sql==='ROLLBACK')return {rows:[]};
  if(sql==='COMMIT'){committed=true;return {rows:[]}};
  if(sql.startsWith('SELECT id FROM cards'))return {rows:[{id}]};
  if(sql.startsWith('INSERT INTO card_facet_proposal_requests')){const k=String(args[2]);if(rows.has(k))return {rows:[]};rows.set(k,{fingerprint:String(args[3]),status:'generating',proposal:null,error:null});return {rows:[rows.get(k)]}}
  if(sql.startsWith('SELECT r.status'))return {rows:rows.has(String(args[2]))?[rows.get(String(args[2]))]:[]};
  if(sql.includes('FROM cards c JOIN lists'))return {rows:[facet()]};
  if(sql.startsWith('WITH created'))return {rows:[{id:'proposal'}]};
  if(sql.startsWith('UPDATE card_facet_proposal_requests')){const row=rows.get(String(args[2]))!;row.status=sql.includes("status='completed'")?'completed':'failed';row.proposal=row.status==='completed'?validDevelopmentProposal():null;row.error=row.status==='failed'?String(args[3]):null;return {rows:[row]}}
  throw Error(sql);
 };
 const db={one:async()=>facet(),pool:{connect:async()=>({query,release:()=>{}}),query}};
 const access={boardPermission:async()=>allowed};
 const forge=async()=>{assert.equal(committed,true);calls++;return {source:'management',sourceRevision:2,proposal:validDevelopmentProposal()}};
 const run=(body:Record<string,unknown>={source:'management',sourceRevision:2,targetRevision:0,request_key:'key'})=>proposeCardFacets('actor',id,body,db as never,access as never,forge);
 assert.equal((await run()).status,'completed');
 assert.equal((await run()).status,'completed');assert.equal(calls,1);
 await assert.rejects(run({source:'management',sourceRevision:3,targetRevision:0,request_key:'key'}),(e:HttpException)=>e.getStatus()===409);
 allowed=false;await assert.rejects(run(),(e:HttpException)=>e.getStatus()===403);allowed=true;
 revision=3;await assert.rejects(run({source:'management',sourceRevision:2,targetRevision:0,request_key:'other'}),(e:HttpException)=>e.getStatus()===409);
 assert.equal(calls,1);
 revision=2;
 const failedBody={source:'management',sourceRevision:2,targetRevision:0,request_key:'failed'};
 await assert.rejects(()=>proposeCardFacets('actor',id,failedBody,db as never,access as never,async()=>{calls++;throw Error('secret')}));
 const failed=await run(failedBody);assert.equal(failed.status,'failed');assert.equal(failed.error,'Não foi possível gerar a proposta.');assert.equal(calls,2);
 const incomplete={source:'management',sourceRevision:2,targetRevision:0,request_key:'incomplete'};
 await assert.rejects(()=>proposeCardFacets('actor',id,incomplete,db as never,access as never,async()=>{calls++;return {source:'management',sourceRevision:2,proposal:{functional_summary:' ',scope_impact:'b',delivered_result:''}}}));
 const replay=await run(incomplete);assert.equal(replay.status,'failed');assert.equal(replay.proposal,null);assert.equal(calls,3);
});
test('facet proposal route requires write authorization',async()=>{
 let invoked=false;
 const controller=new CodexIdeController({authorize:async(_actor:string,write:boolean)=>{assert.equal(write,true);throw new HttpException('negado',403)},facetProposal:async()=>{invoked=true}} as never);
 await assert.rejects(controller.facetProposal({headers:{},orbitActor:'actor'} as AccessRequest,'id',{}),(e:HttpException)=>e.getStatus()===403);
 assert.equal(invoked,false);
});
test('proposal decisions enforce actor, ACL, revisions and rollback on conflict',async()=>{
 const card='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
 const calls:string[]=[];let allowed=true,state='proposed';
 const p={id,state,source_facet:'management',destination_facet:'development',source_revision:1,destination_revision:1,source_hash:'a'.repeat(64),destination_hash:'b'.repeat(64),request_key:'generation',proposal:validDevelopmentProposal()};
 const query=async(sql:string,args:unknown[]=[])=>{calls.push(sql);
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
  if(sql.startsWith('SELECT b.id AS board_id'))return {rows:[{board_id:'board'}]};
  if(sql.startsWith('SELECT * FROM card_facet_proposals WHERE id='))return {rows:args[2]==='actor'?[{...p,state}]:[]};
  if(sql.startsWith('SELECT p.* FROM card_facet_proposals'))return {rows:args[1]==='actor'?[p]:[]};
  if(sql.startsWith('SELECT f.facet'))return {rows:[{facet:'management',revision:1,content_hash:'a'.repeat(64)},{facet:'development',revision:1,content_hash:'changed',content:{preserved:true}}]};
  if(sql.startsWith('WITH changed')){state='rejected';return {rows:[{...p,state}]};}
  throw Error(sql);
 };
 const db={pool:{query,connect:async()=>({query,release:()=>{}})}};const access={boardPermission:async()=>allowed};
 const run=(actor='actor',decision:'accepted'|'rejected'='accepted',body={expected_source_revision:1,expected_destination_revision:1})=>manageFacetProposals(actor,card,id,body,db as never,access as never,decision);
 assert.equal((await manageFacetProposals('other',card,null,null,db as never,access as never) as unknown[]).length,0);
 await assert.rejects(()=>run('other'),(e:HttpException)=>e.getStatus()===404);
 allowed=false;await assert.rejects(()=>run(),(e:HttpException)=>e.getStatus()===403);allowed=true;
 await assert.rejects(()=>run('actor','accepted',{expected_source_revision:2,expected_destination_revision:1}),(e:HttpException)=>e.getStatus()===409);
 await assert.rejects(()=>run(),(e:HttpException)=>e.getStatus()===409);assert.equal(calls.at(-1),'ROLLBACK');
 assert.equal((await run('actor','rejected') as {state:string}).state,'rejected');
 await assert.rejects(()=>run(),(e:HttpException)=>e.getStatus()===409);
 await assert.rejects(()=>manageFacetProposals('actor',card,id,{expected_source_revision:1,expected_destination_revision:1,origin:'manual'},db as never,access as never,'accepted'),(e:HttpException)=>e.getStatus()===400);
});
for(const [source,emptyDelivered] of [['management',false],['management',true],['development',false]] as const) test(`acceptance merges ${source} proposals (empty delivered: ${emptyDelivered}) atomically and retries the saved revision`,async()=>{
 const card='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',a='a'.repeat(64),b='b'.repeat(64);
 const destination=source==='management'?'development':'management';
 const proposal:Record<string,string>=source==='management'?validDevelopmentProposal({scope_impact:'new',...(emptyDelivered?{delivered_result:''}:{})}):{functional_guidance:'a',objective:'new'};
 const p={id,state:'proposed',source_facet:source,destination_facet:destination,source_revision:1,destination_revision:1,source_hash:a,destination_hash:b,request_key:'generation',proposal};
 let saved:Record<string,unknown>|null=null;const calls:string[]=[];
 const query=async(sql:string,args:unknown[]=[])=>{calls.push(sql);
  if(['BEGIN','COMMIT','ROLLBACK'].includes(sql))return {rows:[]};
  if(sql.startsWith('SELECT b.id AS board_id'))return {rows:[{board_id:'board'}]};
  if(sql.startsWith('SELECT * FROM card_facet_proposals WHERE id='))return {rows:[p]};
  if(sql.startsWith('SELECT f.facet'))return {rows:[{facet:source,revision:1,content_hash:a},{facet:destination,revision:1,content_hash:b,content:{keep:'value',objective:'old'}}]};
  if(sql.startsWith('SELECT id FROM cards'))return {rows:[{id:card}]};
  if(sql.startsWith('SELECT revision,content,actor_id'))return {rows:[]};
  if(sql.startsWith('SELECT revision,origin,content'))return {rows:[{revision:1,origin:'manual',content:{keep:'value'}}]};
  if(sql.startsWith('SELECT f.revision,r.content_hash'))return {rows:[{revision:1,content_hash:a}]};
  if(sql.startsWith('INSERT INTO card_facets')){saved=JSON.parse(String(args[2]));return {rows:[{facet:destination,revision:2,content:saved}]};}
  if(sql.startsWith('WITH changed')){p.state='accepted';return {rows:[p]};}
  if(sql.startsWith('SELECT facet,revision,content FROM card_facet_revisions'))return {rows:[{facet:destination,revision:2,content:saved}]};
  throw Error(sql);
 };
 const db={pool:{query,connect:async()=>({query,release:()=>{}})}};const access={boardPermission:async()=>true};
 const run=()=>manageFacetProposals('actor',card,id,{expected_source_revision:1,expected_destination_revision:1},db as never,access as never,'accepted');
 p.proposal={...proposal,unknown:'invalid'};await assert.rejects(run);assert.equal(calls.at(-1),'ROLLBACK');assert.equal(calls.filter(sql=>sql.startsWith('INSERT INTO card_facets')).length,0);p.proposal=proposal;
 const result=await run() as {revision:number;content:Record<string,unknown>};assert.equal(result.revision,2);assert.deepEqual(result.content,{keep:'value',objective:'old',...proposal});assert.equal(calls.at(-1),'COMMIT');
 assert.deepEqual(await run(),result);assert.equal(calls.filter(sql=>sql.startsWith('INSERT INTO card_facets')).length,1);
});
test('post-run coverage fails closed when truncated or semantic review is inconclusive',()=>{
 for(const [truncated,context] of [[true,{reviewed:true,indexedCount:1}],[false,{reviewed:false,indexedCount:0}],[false,{reviewed:true,indexedCount:0}]] as const)assert.equal(postRunCoverageComplete(truncated,context),false);
 assert.equal(postRunCoverageComplete(false,{reviewed:true,indexedCount:1}),true);
});
test('reconciliation evidence eligibility requires a complete verified successful run',()=>{
 const file={status:'modified',content_status:'available',content:{before:'old',after:'new',redacted:false}};
 const evidence={status:'available',truncated:false,files:[file]};
 const run={action:'implement-feature',status:'success',freshness:'current',integrityVerified:true,fileScopeEvidence:evidence};
 assert.equal(classifyReconciliationEvidence(run),'eligible');
 const hunks={...evidence,version:2,files:[{status:'modified',content_status:'available',content:{format:'complete_hunks',patch:'@@ -1,1 +1,1 @@\n-old\n+new\n',redacted:false}}]};
 assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:hunks}),'eligible');
 assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:{...hunks,files:[{...hunks.files[0],content:{...hunks.files[0].content,redacted:true}}]}}),'blocked');
 assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:{...evidence,files:[]}}),'eligible');
 for(const action of ['review','unknown',''])assert.equal(classifyReconciliationEvidence({...run,action}),'blocked');
 for(const status of ['failed','cancelled','running'])assert.equal(classifyReconciliationEvidence({...run,status}),'blocked');
 for(const freshness of ['stale','unversioned','unavailable','pending'])assert.equal(classifyReconciliationEvidence({...run,freshness}),'blocked');
 assert.equal(classifyReconciliationEvidence({...run,integrityVerified:false}),'blocked');
 assert.equal(classifyReconciliationEvidence({...run,integrityVerified:undefined}),'blocked');
 assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:null}),'blocked');
 assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:{...evidence,status:'unavailable'}}),'blocked');
 assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:{...evidence,truncated:true}}),'blocked');
 assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:{...evidence,truncated:undefined}}),'blocked');
 assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:{...evidence,files:undefined}}),'blocked');
 for(const incomplete of [
  {...file,content_status:'unavailable'}, {...file,content:undefined},
  {...file,content:{...file.content,after:null}}, {...file,content:{...file.content,redacted:true}},
  {...file,status:'unavailable'},
 ])assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:{...evidence,files:[incomplete]}}),'blocked');
 for(const complete of [
  {...file,status:'new',content:{before:null,after:'',redacted:false}},
  {...file,status:'removed',content:{before:'',after:null,redacted:false}},
 ])assert.equal(classifyReconciliationEvidence({...run,fileScopeEvidence:{...evidence,files:[complete]}}),'eligible');
});
test('plugin availability follows the AI dependency and guards all its routes',()=>{const r=new PluginRegistry('prod');r.register({id:'ai',name:'AI',version:'1.0.0'});r.register(codexIdePlugin);assert.equal(r.isEnabled('codex-ide'),true);assert.equal(r.routePlugin('/codex-ide/sessions'),'codex-ide');r.setEnabled('ai',false);assert.equal(r.isEnabled('codex-ide'),false)});
test('Codex IDE authorization fails before access or registry calls in product runtimes',async t=>{
 if(canUseAiCodeDevelopment(orbitContextRuntime)){t.skip('Engineering runtimes may use Codex IDE.');return}
 const calls:string[]=[];
 const service=new CodexIdeService({one:async()=>{calls.push('db');return null}} as never,{require:async()=>{calls.push('permission')}} as never,{isEnabled:()=>{calls.push('registry');return true}} as never,{} as never);
 await assert.rejects(()=>service.authorize('user-1'),error=>error instanceof ForbiddenException&&error.getStatus()===403);assert.deepEqual(calls,[])
});
test('ownership rejects another users thread before contacting a runtime',async()=>{const db={one:async()=>({sessions:{}})};const service=new CodexIdeService(db as never,{} as never,{isEnabled:()=>true} as never,{} as never);await assert.rejects(()=>service.owner('user-b','thread-user-a'),/Conversa não encontrada/)});
test('autorun preference is per actor, validates input and rejects simulation',async()=>{
 const values=new Map<string,boolean>();
 const db={one:async(_sql:string,[user]:[string])=>values.has(user)?{enabled:values.get(user)}:null,query:async(_sql:string,[user,enabled]:[string,boolean])=>{values.set(user,enabled)}};
 const service=new CodexIdeService(db as never,{} as never,{} as never,{} as never);
 assert.deepEqual(await service.autorunPreference('a'),{available:false,enabled:false});
 await assert.rejects(()=>service.setAutorunPreference('a',{enabled:true}),/worker de autorun/);
 await service.setAutorunPreference('a',{enabled:false});
 assert.equal((await service.autorunPreference('a')).enabled,false);
 assert.equal((await service.autorunPreference('b')).enabled,false);
 await assert.rejects(()=>service.setAutorunPreference('a',{enabled:'true'}),/preferência/);
 await assert.rejects(()=>service.setAutorunPreference('a',{enabled:true,extra:true}),/preferência/);
 const controller=new CodexIdeController({authorize:async()=>undefined,autorunPreference:async()=>{throw new Error('unexpected access')}} as never);
 await assert.rejects(()=>controller.autorun({orbitActor:'a',headers:{'x-orbit-profile-simulation':'observer'}} as unknown as AccessRequest),{status:403});
});
test('autorun claims once and terminates a revision that is no longer eligible',async()=>{
 const statements:string[]=[];let releases=0,dispatches=0;
 const client={query:async(sql:string)=>{statements.push(sql);if(sql.includes('pg_try_advisory_lock'))return {rows:[{locked:true}]};if(sql.includes('WITH RECURSIVE'))return {rows:[{id:'q',user_id:'u',card_id:'c',card_revision:2,run_id:null}]};return {rows:[]}},release:()=>{releases++}};
 const updates:Array<unknown[]>=[];
 const db={pool:{connect:async()=>client},one:async()=>null,query:async(_sql:string,params:unknown[])=>{updates.push(params)}};
 const service=new CodexIdeService(db as never,{} as never,{} as never,{} as never,{enqueue:async()=>{dispatches++}} as never);
 await service.processAutorun();
 assert.equal(dispatches,0);assert.equal(releases,1);
 assert.match(statements.find(sql=>sql.includes('WITH RECURSIVE'))||'',/LIMIT 1 FOR UPDATE OF q SKIP LOCKED/);
 assert.equal(updates[0][2],'failed');assert.match(String(updates[0][4]),/revisão não são mais elegíveis/);
});
test('autorun queue insertion is idempotent and rejects ineligible or stale revisions',async()=>{
 const saved=new Set<string>(); let enabled=true,technical=true,current=2,archived=false;
 const db={query:async(sql:string,[card,user,revision]:[string,string,number])=>{
  assert.match(sql,/pref\.enabled/);assert.match(sql,/card_facets development_facet/);assert.match(sql,/development_facet\.facet='development'/);assert.match(sql,/c\.card_revision=\$3/);
  assert.match(sql,/c\.archived_at IS NULL/);assert.match(sql,/ON CONFLICT\(user_id,card_id,card_revision\) DO NOTHING/);
  const key=`${user}:${card}:${revision}`;
  if(!enabled||!technical||archived||revision!==current||saved.has(key))return [];
  saved.add(key);return [{id:key}];
 }};
 const service=new PromptSessionsService(db as never,{} as never,{} as never,{} as never);
 enabled=false;assert.equal((await service.autorunCardRevision('c','u',2)).queued,false);
 enabled=true;technical=false;assert.equal((await service.autorunCardRevision('c','u',2)).queued,false);
 technical=true;archived=true;assert.equal((await service.autorunCardRevision('c','u',2)).queued,false);
 archived=false;assert.equal((await service.autorunCardRevision('c','u',1)).queued,false);
 const results=await Promise.all(Array.from({length:10},()=>service.autorunCardRevision('c','u',2)));
 assert.equal(results.filter(result=>result.queued).length,1);assert.equal(saved.size,1);
 current=3;assert.equal((await service.autorunCardRevision('c','u',2)).queued,false);
});
test('autorun queue exposes only entries in boards the actor can read',async()=>{
 const db={query:async()=>[{board_id:'allowed',id:'a'},{board_id:'denied',id:'b'}]};
 const service=new CodexIdeService(db as never,{boardPermission:async(board:string,user:string,permission:string)=>board==='allowed'&&user==='actor'&&permission==='boards.read'} as never,{} as never,{} as never);
 assert.deepEqual(await service.cardAutorunQueue('actor'),{available:false,items:[{board_id:'allowed',id:'a'}]});
 const controller=new CodexIdeController({authorize:async()=>undefined} as never);
 await assert.rejects(()=>controller.cardAutorunQueue({orbitActor:'actor',headers:{'x-orbit-profile-simulation':'observer'}} as unknown as AccessRequest),{status:403});
});
test('undo preserves unrelated changes and refuses a conflicting later edit',async()=>{const root=await mkdtemp(join(tmpdir(),'orbit-ide-undo-'));try{execFileSync('git',['init','-q',root]);await writeFile(join(root,'a.txt'),'before\n');execFileSync('git',['add','.'],{cwd:root});await writeFile(join(root,'a.txt'),'after\n');const diff=execFileSync('git',['diff'],{cwd:root,encoding:'utf8'});await writeFile(join(root,'unrelated.txt'),'keep me\n');await applyReversePatch(root,diff,true);await applyReversePatch(root,diff);assert.equal(execFileSync('cat',['a.txt'],{cwd:root,encoding:'utf8'}),'before\n');assert.equal(execFileSync('cat',['unrelated.txt'],{cwd:root,encoding:'utf8'}),'keep me\n');await writeFile(join(root,'a.txt'),'later\n');await assert.rejects(()=>applyReversePatch(root,diff,true),/conflito/);assert.equal(execFileSync('cat',['a.txt'],{cwd:root,encoding:'utf8'}),'later\n')}finally{await rm(root,{recursive:true,force:true})}});

test('planning endpoints deny simulation, write options and approval before dispatch',async()=>{
  const calls:string[]=[];
  const service={
    authorize:async()=>{calls.push('authorize');},
    conversation:async()=>{calls.push('dispatch');},
  };
  const controller=new CodexIdeController(service as never);
  const mockRequest = (headers:AccessRequest['headers']) => {
    const request:Pick<AccessRequest,'orbitActor'|'headers'> = {orbitActor:'actor',headers};
    return request as AccessRequest;
  };
  const request = mockRequest({});
  const simulated = mockRequest({'x-orbit-profile-simulation':'observer'});
  await assert.rejects(()=>controller.turn(simulated,'session',{text:'Plano'}),{status:403,message:'A operação exige a identidade real do ator.'});
  assert.deepEqual(calls,[]);
  await assert.rejects(()=>controller.turn(request,'session',{text:'Plano',permission:'full'}),/apenas o texto/);
  await assert.rejects(()=>controller.action(request,'session',{action:'approval'}),/indisponível/);
  await assert.rejects(()=>controller.action(request,'session',{action:'undo'}),/indisponível/);
  assert.deepEqual(calls,['authorize','authorize','authorize']);
});

test('reconciliation expands missing card candidates, replans and requires independent approval',async()=>{
 const gatewayKey=['ORBIT','FORGE','CODEX','SECRET'].join('_');
 const originalFetch=globalThis.fetch,originalEnv={origin:process.env.ORBIT_FORGE_CODEX_ORIGIN,gatewayValue:process.env[gatewayKey],loopback:process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP};
 const actor='11111111-1111-4111-8111-111111111111',first='22222222-2222-4222-8222-222222222222',missing='33333333-3333-4333-8333-333333333333';
 const calls:string[]=[];let planCalls=0,reviewCalls=0,rejectReview=false,updateTruncated=false,denied=false,excludeMissing=false;
 const payloads:Record<string,unknown>[]=[];
 process.env.ORBIT_FORGE_CODEX_ORIGIN='https://forge.test';process.env[gatewayKey]='x'.repeat(32);delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;
 globalThis.fetch=async input=>{const request=input as Request;const payload=await request.json() as Record<string,unknown>;const operation=String(payload.operation);calls.push(operation);payloads.push(payload);let result:unknown;
  if(operation==='reconcile_cards'){planCalls++;result={summary:'Plano revisado',changes:updateTruncated?[{type:'update',cardId:first,description:'INICIO'+ 'x'.repeat(5000)+'FIM',reason:'Alterar'}]:planCalls===1?[{type:'create',title:'Novo',description:'Nova demanda',reason:'Não localizada no primeiro conjunto.'}]:[{type:'update',cardId:missing,description:'Demanda conciliada',reason:'Card existente relacionado.'}]}}
  else if(operation==='review_reconciliation'){reviewCalls++;result=rejectReview?{approved:false,missingCardIds:[],reason:'A cobertura continua duvidosa.'}:reviewCalls===1&&!updateTruncated?{approved:false,missingCardIds:[missing],reason:'Há outro card potencialmente afetado.'}:{approved:true,missingCardIds:[],reason:'Cobertura confirmada.',expandedCardIds:payload.expandedCardIds||[],preservedCardIds:payload.expandedCardIds||[]}}
  else throw new Error(`Operação inesperada ${operation}`);
  return new Response(JSON.stringify(result),{status:200,headers:{'content-type':'application/json'}});
 };
 const base={id:first,revision:1,title:'Agenda',description:'INICIO'+ 'x'.repeat(5000)+'FIM',list:'Backlog',archived:false,has_successful_run:false,rank:1};
 const extra={id:missing,revision:3,title:'Consultas',description:'Regra atual de consultas',list:'Backlog',archived:false,has_successful_run:false,rank:0};
 const db={one:async(sql:string)=>sql.includes('SELECT email FROM users')?{email:'actor@example.test'}:sql.includes('FROM boards b JOIN project_environments')?{id:'board-1',title:'Projeto',project_environment_id:'gastro',project_environment_name:'Gastro',closed_at:null}:sql.includes('FROM card_facets f')?{revision:1,content_hash:'a'.repeat(64),content:{objective:'Objetivo',expected_result:'Resultado esperado',acceptance_criteria:['Critério']},origin:'manual',provenance:{}}:{id:'list-1'},query:async(sql:string,params:unknown[])=>{if(excludeMissing&&sql.includes('WHERE l.board_id=$1 AND c.id=ANY($2::uuid[])'))return [{id:missing}];if(excludeMissing&&sql.includes('seed_lists')){assert.deepEqual(params[3],[missing]);return [base]}if(sql.includes('WITH RECURSIVE eligible')){assert.doesNotMatch(sql,/count\(\*\) FROM eligible/);assert.match(sql,/to_tsvector/);assert.match(sql,/JOIN edges/);assert.match(sql,/c\.id=ANY\(\$3::uuid\[\]\)/)}return sql.includes('seed_lists')?[base,extra]:sql.includes('c.id=ANY($1::uuid[])')?[extra]:updateTruncated?[base,extra]:[base]}};
 const access={require:async()=>undefined,boardPermission:async()=>!denied};
 const service=new CodexIdeService(db as never,access as never,{isEnabled:()=>true} as never,{} as never);
 try{
  excludeMissing=true;
  await assert.rejects(()=>service.reconcileCards(actor,{environmentId:'gastro',prompt:'Atualizar agenda e consultas',excludeCardIds:[missing]}),{status:409});
  assert.deepEqual(calls,['reconcile_cards','review_reconciliation']);
  assert.ok(payloads.every(payload=>!JSON.stringify(payload).includes(missing)));
  excludeMissing=false;calls.length=0;payloads.length=0;planCalls=0;reviewCalls=0;
  const result=await service.reconcileCards(actor,{environmentId:'gastro',prompt:'Atualizar agenda e consultas'});
  assert.deepEqual(calls,['reconcile_cards','review_reconciliation','reconcile_cards','review_reconciliation']);
  assert.equal(planCalls,2);assert.equal(reviewCalls,2);assert.equal(result.candidates.length,2);assert.equal(result.candidates[0].description,base.description);assert.equal(result.truncated,false);assert.equal(result.context.reviewed,true);assert.equal(result.context.expanded,false);assert.equal(result.context.indexMode,'lexical-relational');
  calls.length=0;planCalls=0;reviewCalls=0;rejectReview=true;
  await assert.rejects(()=>service.reconcileCards(actor,{environmentId:'gastro',prompt:'Atualizar agenda e consultas'}),error=>error instanceof HttpException&&error.getStatus()===409);
  assert.deepEqual(calls,['reconcile_cards','review_reconciliation']);
  updateTruncated=true;rejectReview=false;calls.length=0;payloads.length=0;
  const expanded=await service.reconcileCards(actor,{environmentId:'gastro',prompt:'Atualizar agenda e consultas'});
  assert.deepEqual(calls,['reconcile_cards','review_reconciliation']);
  assert.equal(expanded.candidates[0].description,base.description);
  assert.equal((payloads[1].candidateIndex as Array<{description?:string;developmentSnapshot?:unknown}>)[0].description,undefined);assert.ok((payloads[1].candidateIndex as Array<{developmentSnapshot?:unknown}>)[0].developmentSnapshot);
  assert.equal((expanded.plan.changes as Array<{description:string}>)[0].description,base.description);
  for(const payload of payloads.slice(1)){const cards=payload.cards as Array<{description?:string;developmentSnapshot?:unknown}>;assert.equal(cards[0].description,undefined);assert.equal(cards[1].description,undefined);assert.ok(cards[0].developmentSnapshot);assert.ok(cards[1].developmentSnapshot)}
  denied=true;await assert.rejects(()=>service.reconcileCards(actor,{environmentId:'gastro',prompt:'Atualizar agenda e consultas'}),error=>error instanceof HttpException&&error.getStatus()===403);denied=false;
 }finally{
  globalThis.fetch=originalFetch;
  if(originalEnv.origin===undefined)delete process.env.ORBIT_FORGE_CODEX_ORIGIN;else process.env.ORBIT_FORGE_CODEX_ORIGIN=originalEnv.origin;
  if(originalEnv.gatewayValue===undefined)delete process.env[gatewayKey];else process.env[gatewayKey]=originalEnv.gatewayValue;
  if(originalEnv.loopback===undefined)delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;else process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP=originalEnv.loopback;
 }
});

test('reconciliation seeds an explicitly quoted card title independently of lexical ranking',async()=>{
 const gatewayKey=['ORBIT','FORGE','CODEX','SECRET'].join('_');
 const originalFetch=globalThis.fetch,originalEnv={origin:process.env.ORBIT_FORGE_CODEX_ORIGIN,gatewayValue:process.env[gatewayKey],loopback:process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP};
 process.env.ORBIT_FORGE_CODEX_ORIGIN='https://forge.test';process.env[gatewayKey]='x'.repeat(32);delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;
 let queryText='',queryParams:unknown[]=[];
 const named={id:'33333333-3333-4333-8333-333333333333',revision:4,title:'Corrigir flag incompatível do Codex CLI',description:'Ajuste do provider',list:'Concluído',archived:false,has_successful_run:true,rank:0};
 const db={one:async(sql:string)=>sql.includes('SELECT email FROM users')?{email:'actor@example.test'}:sql.includes('FROM boards b JOIN project_environments')?{id:'board-1',title:'Workspace',project_environment_id:'orbit',project_environment_name:'Workspace',closed_at:null}:sql.includes('FROM card_facets f')?{revision:1,content_hash:'a'.repeat(64),content:{objective:'Objetivo',expected_result:'Resultado esperado',acceptance_criteria:['Critério']},origin:'manual',provenance:{}}:{id:'list-1'},query:async(sql:string,params:unknown[])=>{queryText=sql;queryParams=params;return [named]}};
 const access={require:async()=>undefined,boardPermission:async()=>true};
 globalThis.fetch=async()=>new Response(JSON.stringify({summary:'Sem alterações',changes:[]}),{status:200,headers:{'content-type':'application/json'}});
 try{
  const service=new CodexIdeService(db as never,access as never,{isEnabled:()=>true} as never,{} as never);
  const result=await service.reconcileCards('actor',{environmentId:'orbit',prompt:'Valide o estado do cartão "Corrigir flag incompatível do Codex CLI"; as verificações desse código foram concluídas, apenas mantenha o conteúdo existente.'});
  assert.match(queryText,/lower\(trim\(c\.title\)\)=lower\(trim\(explicit_title\)\)/);
  assert.deepEqual(queryParams[3],['Corrigir flag incompatível do Codex CLI']);
  assert.equal(result.candidates[0]?.id,named.id);
  for(const quoted of ['“Corrigir flag incompatível do Codex CLI”','«Corrigir flag incompatível do Codex CLI»','”Corrigir flag incompatível do Codex CLI”']){
   await service.reconcileCards('actor',{environmentId:'orbit',prompt:`Verifique ${quoted}`});
   assert.deepEqual(queryParams[3],[named.title]);
  }
 }finally{
  globalThis.fetch=originalFetch;
  if(originalEnv.origin===undefined)delete process.env.ORBIT_FORGE_CODEX_ORIGIN;else process.env.ORBIT_FORGE_CODEX_ORIGIN=originalEnv.origin;
  if(originalEnv.gatewayValue===undefined)delete process.env[gatewayKey];else process.env[gatewayKey]=originalEnv.gatewayValue;
  if(originalEnv.loopback===undefined)delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;else process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP=originalEnv.loopback;
 }
});

test('complete plan validation rejects invalid, duplicate and absent cards before application',()=>{
 const card={id:'one',revision:2,developmentSnapshot:{revision:3,content_hash:'a'.repeat(64),origin:'manual',provenance:{},content:{objective:'Objetivo',expected_result:'Resultado',acceptance_criteria:['Critério'],description:'legado'}}};const candidates=new Map([[card.id,card]]);
 const update={type:'update_development',cardId:'one',expectedCardRevision:2,expectedDevelopmentRevision:3,expectedDevelopmentHash:'a'.repeat(64),patch:{objective:'Novo objetivo'},reason:'Pedido'};
 assert.equal(validateReconciliationChanges([update],candidates).size,1);
 for(const changes of [[{type:'create_development',content:card.developmentSnapshot.content,reason:'não permitido'}],[{...update},{...update}],[{...update,cardId:'missing'}],[{...update,patch:{description:'alterar a descrição do cartão'}}],[{...update,patch:{objective:''}}]])assert.throws(()=>validateReconciliationChanges(changes,candidates));
});

test('reconciliation rejects invalid and out-of-board exclusions before the gateway',async()=>{
 const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';let queries=0;
 const db={one:async()=>({id:'board',title:'Projeto',project_environment_id:'gastro',project_environment_name:'Gastro',closed_at:null}),query:async()=>{queries++;return []}};
 const service=new CodexIdeService(db as never,{require:async()=>undefined,boardPermission:async()=>true} as never,{isEnabled:()=>true} as never,{} as never);
 for(const ids of [['invalid'],[id,id.toUpperCase()],Array(9).fill(id)])await assert.rejects(()=>service.reconcileCards('actor',{environmentId:'gastro',prompt:'Agenda',excludeCardIds:ids}),{status:400});
 assert.equal(queries,0);
 await assert.rejects(()=>service.reconcileCards('actor',{environmentId:'gastro',prompt:'Agenda',excludeCardIds:[id]}),{status:409});assert.equal(queries,1);
});

test('reconcile run rejects simulation and requires verified current owned evidence',async()=>{
 const {assertRealReconciliationActor,reconcileCompletedRun}=await import('./codex-ide.controller');
 const {sealRunOutput}=await import('../../execution/workspace-run-repository');
 assert.throws(()=>assertRealReconciliationActor({'x-orbit-act-as':'x'}));
 assert.throws(()=>assertRealReconciliationActor({'x-orbit-profile-simulation':''}));
 const actor='actor',runId='run',cardId='card';
 const evidence={status:'available',truncated:false,files:[]};
 const run:{card_id:string;user_id:string;action:string;status:string;freshness:string;metadata:object;output:unknown}={card_id:cardId,user_id:actor,action:'implement-feature',status:'success',freshness:'current',metadata:{forge_remote:{}},output:sealRunOutput({fileScopeEvidence:evidence})};
 let calls=0;
 const executions={runDetail:async(id:string,user:string)=>{assert.equal(id,runId);assert.equal(user,actor);return run}};
 let saved:{environment_id:unknown;board_id:unknown;prompt_hash:unknown;execute_requested:boolean;status:string;result:Record<string,unknown>}|undefined;
 const db={one:async(sql:string,params:unknown[])=>{if(sql.includes('INSERT INTO codex_reconciliation_runs')){if(saved)return null;saved={environment_id:params[1],board_id:params[2],prompt_hash:params[4],execute_requested:false,status:'completed',result:JSON.parse(String(params[6])) as Record<string,unknown>};return {id:'reservation'}}if(sql.includes('FROM codex_reconciliation_runs'))return saved;return {title:'Título',description:'Descrição',environment_id:'env',board_id:'board'}}};
 const reconcile=async(body:unknown)=>{calls++;return body};
 for(const changes of [{user_id:'other'},{action:'review'},{status:'failed'},{status:'cancelled'},{freshness:'stale'},{output:{fileScopeEvidence:evidence}}]){
   const original={...run};Object.assign(run,changes);
   const blocked:unknown=await reconcileCompletedRun(actor,runId,executions as never,db as never,reconcile);
   assert.ok(blocked && typeof blocked==='object' && 'state' in blocked);assert.equal(blocked.state,'blocked');
   Object.assign(run,original);
 }
 assert.deepEqual(await reconcileCompletedRun(actor,runId,executions as never,db as never,reconcile),{state:'complete',impact:'no-impact',boardId:'board',cards:[]});
 assert.ok(saved);
 assert.deepEqual(await reconcileCompletedRun(actor,runId,executions as never,db as never,reconcile),{...saved.result,replayed:true});
 saved.board_id='other';await assert.rejects(()=>reconcileCompletedRun(actor,runId,executions as never,db as never,reconcile),{status:409});saved.board_id='board';
 assert.equal(calls,0);
 run.output=sealRunOutput({fileScopeEvidence:{...evidence,files:[{path:'src/a',status:'modified',content_status:'available',content:{before:'antes',after:'depois',redacted:false}}]}});
 const result:unknown=await reconcileCompletedRun(actor,runId,executions as never,db as never,reconcile);
 assert.ok(result && typeof result==='object');
 assert.ok('environmentId' in result && 'requestKey' in result && 'excludeCardIds' in result && 'execute' in result && 'prompt' in result);
 assert.ok(typeof result.prompt==='string');
 assert.equal(result.environmentId,'env');assert.equal(result.requestKey,runId);assert.deepEqual(result.excludeCardIds,[cardId]);assert.equal(result.execute,false);
 assert.match(result.prompt,/antes/);assert.match(result.prompt,/depois/);assert.equal(calls,1);
 const patch='@@ -1,1 +1,1 @@\n-old\n+new\n';
 run.output=sealRunOutput({fileScopeEvidence:{...evidence,version:2,files:[
  {path:'src/a',status:'modified',before:{mode:420,bytes:4,sha256:'before-hash'},after:{mode:420,bytes:4,sha256:'after-hash'},content_status:'available',content:{format:'complete_hunks',patch,redacted:false}},
  {path:'src/script',status:'modified',before:{mode:420,bytes:10,sha256:'same-hash'},after:{mode:493,bytes:10,sha256:'same-hash'},content_status:'available',content:{format:'complete_hunks',patch:'',redacted:false}},
 ]}});
 const v2:unknown=await reconcileCompletedRun(actor,runId,executions as never,db as never,reconcile);
 assert.ok(v2 && typeof v2==='object' && 'prompt' in v2 && typeof v2.prompt==='string');
 const changes=JSON.parse(v2.prompt.split('Alterações: ')[1].split('\nHunks completos')[0]) as Array<Record<string,unknown>>;
 assert.deepEqual(changes[0].content,{format:'complete_hunks',patch,redacted:false});
 assert.deepEqual(changes[1].before,{mode:420,bytes:10});assert.deepEqual(changes[1].after,{mode:493,bytes:10});
 assert.deepEqual(changes[1].content,{format:'complete_hunks',patch:'',redacted:false});assert.doesNotMatch(v2.prompt,/hash/);assert.equal(calls,2);
 db.one=async()=>null;
 const blocked:unknown=await reconcileCompletedRun(actor,runId,executions as never,db as never,reconcile);
 assert.ok(blocked && typeof blocked==='object' && 'state' in blocked);assert.equal(blocked.state,'blocked');assert.equal(calls,2);
});

test('post-run authorization precedes processing and saved results revalidate access',async()=>{
 const {authorizeReconciliationRun,readReconciliationRun}=await import('./codex-ide.controller');
 let called=false;
 await assert.rejects(()=>authorizeReconciliationRun('actor',{authorize:async(_actor:string,write?:boolean)=>{assert.equal(write,true);throw new Error('denied')}} as never,async()=>{called=true}),/denied/);
 assert.equal(called,false);
 const row={board_id:'board',status:'completed',updated_at:new Date('2026-01-01T00:00:00Z'),result:{cards:[{id:'card',title:'Salvo'}]}};
 const db={one:async(sql:string)=>{assert.match(sql,/updated_at/);return row}};let boardAllowed=true,cardAllowed=true;
 const access={boardPermission:async()=>boardAllowed};
 const executions={card:async()=>{if(!cardAllowed)throw new Error('card denied');return {board_id:'board'}}};
 assert.deepEqual(await readReconciliationRun('actor','run',db as never,access as never,executions as never),{...row.result,state:'complete'});
 row.status='applying';const originalNow=Date.now;
 try{
  Date.now=()=>row.updated_at.getTime()+179_999;
  assert.deepEqual(await readReconciliationRun('actor','run',db as never,access as never,executions as never),{...row.result,state:'pending'});
  Date.now=()=>row.updated_at.getTime()+180_000;
  const stale=await readReconciliationRun('actor','run',db as never,access as never,executions as never);
  assert.equal(stale.state,'blocked');assert.ok('persistedStatus' in stale&&'reason' in stale&&'cards' in stale);assert.equal(stale.persistedStatus,'applying');assert.match(String(stale.reason),/Revise o quadro/);assert.deepEqual(stale.cards,row.result.cards);
 }finally{Date.now=originalNow}
 row.status='partial';assert.equal((await readReconciliationRun('actor','run',db as never,access as never,executions as never)).state,'blocked');
 boardAllowed=false;await assert.rejects(()=>readReconciliationRun('actor','run',db as never,access as never,executions as never),{status:403});
 boardAllowed=true;cardAllowed=false;await assert.rejects(()=>readReconciliationRun('actor','run',db as never,access as never,executions as never),/card denied/);
});

test('post-run empty lexical search reviews a bounded board index before replanning',async()=>{
 const gatewayKey=['ORBIT','FORGE','CODEX','SECRET'].join('_');
 const originalFetch=globalThis.fetch, originalOrigin=process.env.ORBIT_FORGE_CODEX_ORIGIN, originalGatewayValue=process.env[gatewayKey], originalLoopback=process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;
 const source='11111111-1111-4111-8111-111111111111', related='22222222-2222-4222-8222-222222222222';
 const row={id:related,revision:2,title:'Demanda existente',description:'Detalhes',description_truncated:false,list:'Backlog',archived:false,has_successful_run:false};
 const calls:string[]=[];let reviews=0, inconclusive=false;
 process.env.ORBIT_FORGE_CODEX_ORIGIN='https://forge.test';process.env[gatewayKey]='x'.repeat(32);delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;
 globalThis.fetch=async input=>{const payload=await (input as Request).json() as Record<string,unknown>;const operation=String(payload.operation);calls.push(operation);assert.doesNotMatch(JSON.stringify(payload),new RegExp(source));
  const result=operation==='reconcile_cards'?{summary:'Plano',changes:[]}:(++reviews===1?{approved:false,missingCardIds:[related]}:{approved:!inconclusive,missingCardIds:[]});
  return new Response(JSON.stringify(result),{status:200,headers:{'content-type':'application/json'}});
 };
 const developmentSnapshot={revision:2,content_hash:'a'.repeat(64),content:{objective:'Objetivo',expected_result:'Resultado esperado',acceptance_criteria:['Critério']},origin:'manual',provenance:{}};
 const db={one:async(sql:string)=>sql.includes('SELECT email FROM users')?{email:'actor@example.test'}:sql.includes('FROM boards b JOIN project_environments')?{id:'board',title:'Quadro',project_environment_id:'gastro',project_environment_name:'Gastro',closed_at:null}:sql.includes('FROM card_facets f')?developmentSnapshot:sql.includes('SELECT EXISTS')?{present:true}:{id:'list'},query:async(sql:string,params:unknown[])=>{
  if(sql.includes('WHERE l.board_id=$1 AND c.id=ANY($2::uuid[])'))return [{id:source}];
  if(sql.includes('WITH RECURSIVE eligible'))return [];
  if(sql.includes('seed_lists')){assert.equal(params[0],'board');assert.deepEqual(params[3],[source]);assert.equal(params[4],true);assert.match(sql,/c\.archived_at IS NULL/);return [row]}
  if(sql.includes('c.id=ANY($1::uuid[])')){assert.equal(params[1],'board');assert.deepEqual(params[2],[source]);return [row]}
  throw new Error('Consulta inesperada');
 }};
 const service=new CodexIdeService(db as never,{require:async()=>undefined,boardPermission:async()=>true} as never,{isEnabled:()=>true} as never,{} as never);
 try{
  const result=await service.reconcileCards('actor',{environmentId:'gastro',prompt:'Alterar agenda',excludeCardIds:[source]});
  assert.deepEqual(calls,['reconcile_cards','review_reconciliation','reconcile_cards','review_reconciliation']);assert.equal(result.candidates[0].id,related);assert.equal(result.context.reviewed,true);assert.equal(result.context.indexMode,'board-wide-fallback');assert.equal(result.context.algorithm,'lexical-relational-review/2');assert.match(result.context.manifestHash,/^[a-f0-9]{64}$/);
  reviews=0;inconclusive=true;const pending=await service.reconcileCards('actor',{environmentId:'gastro',prompt:'Alterar agenda',excludeCardIds:[source]});assert.equal(pending.context.indexMode,'board-wide-fallback');assert.equal(pending.context.reviewed,false);assert.equal(postRunCoverageComplete(pending.truncated,pending.context),false);
  await assert.rejects(()=>service.reconcileCards('actor',{environmentId:'gastro',prompt:'Alterar agenda'}),/não encontrou cards relacionados/);
 }finally{globalThis.fetch=originalFetch;if(originalOrigin===undefined)delete process.env.ORBIT_FORGE_CODEX_ORIGIN;else process.env.ORBIT_FORGE_CODEX_ORIGIN=originalOrigin;if(originalGatewayValue===undefined)delete process.env[gatewayKey];else process.env[gatewayKey]=originalGatewayValue;if(originalLoopback===undefined)delete process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP;else process.env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP=originalLoopback}
});

test('facet batch enforces authority, bounds and replay without another Forge call',async()=>{
 const id='12345678-1234-1234-1234-123456789012',board='12345678-1234-1234-1234-123456789013';
 const row={id,source:'management',revision:1,content:{objective:'x'},content_hash:'a'.repeat(64),archived:true};
 const requests=new Map<string,{fingerprint:string;status:string;error:string|null}>();let calls=0;
 const query=async(sql:string,args:unknown[]=[])=>{
  if(sql.startsWith('INSERT INTO card_facet_proposal_requests')){const key=String(args[2]);if(requests.has(key))return {rows:[]};const entry={fingerprint:String(args[3]),status:'generating',error:null};requests.set(key,entry);return {rows:[entry]}}
  if(sql.startsWith('SELECT r.status'))return {rows:[requests.get(String(args[2]))]};
  if(sql.startsWith('UPDATE card_facet_proposal_requests')){const entry=requests.get(String(args[2]))!;entry.status='failed';entry.error=String(args[3]);return {rows:[entry]}}
  if(sql.includes('FROM cards c JOIN lists'))return {rows:[row]};return {rows:[]};
 };
 const db={one:async()=>row,pool:{connect:async()=>({query,release:()=>{}}),query}},access={isRoot:async()=>true,boardPermission:async()=>true};
 const body={environmentId:'prod',boardId:board,cardIds:[id],requestKey:'key'};
 const forge=async()=>{calls++;return {items:[{id,status:'insufficient',proposal:null}]}};
 const run=(b:Record<string,unknown>=body,a=access)=>generateFacetBackfillBatch('actor',b,db as never,a as never,forge);
 await assert.rejects(run(body,{...access,isRoot:async()=>false}),(e:HttpException)=>e.getStatus()===403);
 await assert.rejects(run(body,{...access,boardPermission:async()=>false}),(e:HttpException)=>e.getStatus()===403);
 await assert.rejects(run({...body,cardIds:Array(9).fill(id)}),(e:HttpException)=>e.getStatus()===400);
 await assert.rejects(run({...body,cardIds:[id,id]}),(e:HttpException)=>e.getStatus()===400);
 assert.deepEqual((await run()).items[0],{id,status:'insufficient',proposal:null,error:null});assert.deepEqual((await run()).items[0],{id,status:'insufficient',proposal:null,error:null});assert.equal(calls,1);assert.equal(requests.get('key:'+id)?.error,'facet_backfill_insufficient');assert.equal((await run({...body,requestKey:'retry'})).items[0]?.status,'insufficient');assert.equal(calls,2);assert.equal(row.archived,true);
 const failed=await generateFacetBackfillBatch('actor',{...body,requestKey:'provider'},db as never,access as never,async()=>{throw Error('provider')});assert.equal(failed.items[0]?.status,'failed');
 assert.equal((await run({...body,requestKey:'provider'})).items[0]?.status,'failed');assert.equal(calls,2);
});

test('facet backfill keeps valid and insufficient results separate in a mixed batch',async()=>{
 const ids=['12345678-1234-1234-1234-123456789012','12345678-1234-1234-1234-123456789013'],board='12345678-1234-1234-1234-123456789014';
 const rows=ids.map(id=>({id,source:'management',revision:1,content:{objective:'x'},content_hash:'a'.repeat(64),archived:false}));
 const requests=new Map<string,{fingerprint:string;status:string;error:string|null;proposal:unknown}>();let proposals=0,facetWrites=0;
 const proposal=validDevelopmentProposal();
 const query=async(sql:string,args:unknown[]=[])=>{
  if(sql.startsWith('INSERT INTO card_facet_proposal_requests')){const key=String(args[2]);if(requests.has(key))return {rows:[]};const entry={fingerprint:String(args[3]),status:'generating',error:null,proposal:null};requests.set(key,entry);return {rows:[entry]}}
  if(sql.startsWith('SELECT r.status'))return {rows:[requests.get(String(args[2]))]};
  if(sql.startsWith('UPDATE card_facet_proposal_requests')){const entry=requests.get(String(args[2]))!;entry.status=sql.includes("status='completed'")?'completed':'failed';if(entry.status==='completed')entry.proposal=proposal;else entry.error=String(args[3]);return {rows:[entry]}}
  if(sql.startsWith('WITH created')){proposals++;return {rows:[{id:'proposal'}]}};
  if(/(?:INSERT INTO|UPDATE) card_facets\b/.test(sql))facetWrites++;
  if(sql.includes('FROM cards c JOIN lists'))return {rows:[rows.find(row=>row.id===args[0])]};return {rows:[]};
 };
 const db={one:async(_sql:string,args:unknown[])=>rows.find(row=>row.id===args[0]),pool:{connect:async()=>({query,release:()=>{}}),query}},access={isRoot:async()=>true,boardPermission:async()=>true};
 const body={environmentId:'prod',boardId:board,cardIds:ids,requestKey:'mixed'};let calls=0;
 const forge=async()=>{calls++;return {items:[{id:ids[0],status:'proposed',proposal},{id:ids[1],status:'insufficient',proposal:null}]}};
 const run=()=>generateFacetBackfillBatch('actor',body,db as never,access as never,forge);
 const result=await run();assert.deepEqual(result.items.map(item=>item?.status),['completed','insufficient']);assert.equal(proposals,1);assert.equal(facetWrites,0);
 assert.deepEqual(await run(),result);assert.equal(calls,1);assert.equal(proposals,1);
 const retry=await generateFacetBackfillBatch('actor',{...body,cardIds:[ids[1]],requestKey:'retry'},db as never,access as never,async()=>({items:[{id:ids[1],status:'proposed',proposal}]}));
 assert.equal(retry.items[0]?.status,'completed');assert.equal(proposals,2);assert.equal(facetWrites,0);
});

test('backfill apply rejects invalid batches and unauthorized actors before transaction',async()=>{
 const id='00000000-0000-0000-0000-000000000001';
 const db={pool:{connect:async()=>{throw new Error('unexpected transaction')}}};
 const access={isRoot:async()=>true,boardPermission:async()=>true};
 const body={environmentId:'prod',boardId:id,proposalIds:[id]};
 const run=(value:Record<string,unknown>,a=access)=>applyFacetBackfillBatch('actor',value,db as never,a as never);
 await assert.rejects(run({...body,proposalIds:Array(9).fill(id)}),(e:HttpException)=>e.getStatus()===400);
 await assert.rejects(run({...body,proposalIds:[id,id]}),(e:HttpException)=>e.getStatus()===400);
 await assert.rejects(run({...body,extra:true}),(e:HttpException)=>e.getStatus()===400);
 await assert.rejects(run(body,{...access,isRoot:async()=>false}),(e:HttpException)=>e.getStatus()===403);
 await assert.rejects(run(body,{...access,boardPermission:async()=>false}),(e:HttpException)=>e.getStatus()===403);
});

test('backfill apply commits once, replays, obsoletes stale sources and rolls back failures',async()=>{
 const card='00000000-0000-0000-0000-000000000001',board='00000000-0000-0000-0000-000000000002',id='00000000-0000-0000-0000-000000000003';
 const hash='a'.repeat(64),empty='44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a';
 const proposal=validDevelopmentProposal({functional_summary:'Orientação',scope_impact:'Objetivo',delivered_result:'Resultado'});
 let state='proposed',revision=0,events:string[]=[],stale=false,fail=false;
 let snapshot={state,revision,events:[...events]};
 const query=async(sql:string,args:unknown[]=[])=>{
  if(sql==='BEGIN'){snapshot={state,revision,events:[...events]};return {rows:[]}}
  if(sql==='ROLLBACK'){({state,revision,events}=snapshot);return {rows:[]}}
  if(sql==='COMMIT')return {rows:[]};
  if(sql.startsWith('SELECT p.*,c.kind'))return {rows:[{card_id:card,state,kind:'normal',card_type_id:'business-management',source_facet:'management',destination_facet:'development',source_revision:1,destination_revision:0,source_hash:hash,destination_hash:empty,proposal,request_key:'key'}]};
  if(sql.startsWith('SELECT facet,revision,content FROM card_facet_revisions'))return {rows:revision?[{revision}]:[]};
  if(sql.startsWith('SELECT f.facet,f.revision,r.content_hash'))return {rows:[{facet:'management',revision:1,content_hash:stale?'b'.repeat(64):hash}]};
  if(sql.startsWith('SELECT id FROM cards'))return {rows:[{id:card}]};
  if(sql.startsWith('SELECT revision,content,actor_id'))return {rows:[]};
  if(sql.startsWith('SELECT revision,origin,content'))return {rows:[]};
  if(sql.startsWith('SELECT f.revision,r.content_hash'))return {rows:[{revision:1,content_hash:hash}]};
  if(sql.startsWith('INSERT INTO card_facets')){revision++;return {rows:[{facet:'development',revision,content:proposal}]}}
  if(sql.startsWith('WITH changed AS')){if(fail)throw new Error('transition failed');state=String(args[4]);events.push(state);return {rows:[{state}]}}
  throw new Error(`Unexpected SQL: ${sql}`);
 };
 const db={pool:{connect:async()=>({query,release:()=>{}})}},access={isRoot:async()=>true,boardPermission:async()=>true};
 const run=()=>applyFacetBackfillBatch('actor',{environmentId:'prod',boardId:board,proposalIds:[id]},db as never,access as never);
 assert.equal((await run()).items[0].status,'accepted');assert.equal(revision,1);assert.deepEqual(events,['accepted']);
 assert.equal((await run()).items[0].status,'accepted');assert.equal(revision,1);assert.deepEqual(events,['accepted']);
 state='proposed';revision=0;events=[];stale=true;assert.equal((await run()).items[0].status,'obsolete');assert.equal(revision,0);assert.deepEqual(events,['obsolete']);
 state='proposed';events=[];stale=false;fail=true;await assert.rejects(run(),/transition failed/);assert.equal(revision,0);assert.equal(state,'proposed');assert.deepEqual(events,[]);
});

test('Workspace rejects removed or incomplete Forge selections before planning reconciliation', async () => {
 const user='actor';
 let catalogReads=0;
 const db={
  one:async(sql:string)=>{assert.match(sql,/FROM boards b JOIN project_environments/);return {id:'board',title:'Quadro',project_environment_id:'forge',closed_at:null};},
  query:async()=>assert.fail('A seleção recusada não deve consultar candidatos nem gravar preferências.'),
 };
 const service=new CodexIdeService(db as never,{
  require:async()=>undefined,
  boardPermission:async()=>true,
 } as never,{isEnabled:()=>true} as never,{} as never);
 Object.assign(service,{
  forgeReconciliationModels:async(actor:string)=>{
   assert.equal(actor,user);
   catalogReads++;
   return {models:[{id:'available',efforts:['medium']}]};
  },
  requestReconciliation:async()=>assert.fail('A seleção recusada não deve chegar à reconciliação no Forge.'),
 });
 const request={environmentId:'forge',prompt:'Atualize a agenda'};
 for(const selection of [{model:'removed',effort:'medium'},{model:'available',effort:'high'}]){
  await assert.rejects(()=>service.reconcileCards(user,{...request,...selection}),
   (error:HttpException)=>error.getStatus()===409&&/Atualize as opções do Forge/.test(error.message));
 }
 await assert.rejects(()=>service.reconcileCards(user,{...request,model:'available'}),{status:400});
 assert.equal(catalogReads,2);
});
