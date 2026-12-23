import * as resourceSecurity from './security';
import {knowledgeRecordAccess} from './knowledge-record-host';
import {createContextOperationObserver} from '../infrastructure/context-operation-observations';
import {contextCompilerPolicyFromHost} from './context-compiler-host';
import {createCardContextReader} from '../card-contexts';
import {knowledgeRuntime} from './knowledge-runtime';
import {createOperationalMemoryReader} from './operational-memory';
import 'reflect-metadata';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Db} from '../db';
import {ProjectRegistry} from './project-registry';
import {ContextBuilder} from './context-builder';
import {CardExecutionService} from './execution.service';
import {emptyConfig} from './types';
import {hashContextValue} from './context-manifest';
import {defaultContextCompilerPolicy} from './context-compiler';

import {orbitContextRuntime} from '../orbit-architecture';
import {canUseAiCodeDevelopment} from '../domain/runtime-capabilities';

const development=canUseAiCodeDevelopment(orbitContextRuntime);
const fixtureConfig=(development?'skills: [selected]\n':'')+'permissions: [filesystem.read]\n';
const skillDenial=development?/filesystem.write/:/não encontrado/;

async function fixture(){
  const root=await mkdtemp(join(tmpdir(),'orbit-context-registry-'));
  await mkdir(join(root,'.orbit/skills'),{recursive:true});
  await writeFile(join(root,'.orbit/orbit.yaml'),fixtureConfig);
  await writeFile(join(root,'.orbit/skills/selected.md'),'---\nid: selected\n---\nUse selected content');
  await writeFile(join(root,'.orbit/skills/unrelated.md'),'Unrelated content');
  await writeFile(join(root,'reference.txt'),'Reference content');
  const db={one:async(sql:string)=>sql.includes('ai_projects')?{id:'project',name:'Project',local_path:root}:null,query:async()=>[]} as unknown as Db;
  const registry=new ProjectRegistry(db,undefined,knowledgeRecordAccess,resourceSecurity);
  const project=await registry.get('project','actor');
  const config={...emptyConfig(),permissions:['filesystem.read'],context:{files:['reference.txt'],include_agents_md:true}};
  const card={id:'card',title:'Task',description:'Description',card_revision:1,workspace_id:'workspace'};
  return {root,db,registry,project,config,card,builder:new ContextBuilder(db,registry,knowledgeRuntime,createOperationalMemoryReader(db),createCardContextReader(db),contextCompilerPolicyFromHost,createContextOperationObserver(db),resourceSecurity),cleanup:()=>rm(root,{recursive:true,force:true})};
}

test('compiled builder preserves mandatory material beyond legacy redaction limits and blocks insufficient budget',async()=>{
  const f=await fixture();try{
    const card={...f.card,description:'x'.repeat(65000)+'MANDATORY-TAIL-MUST-SURVIVE'};
    const policy=defaultContextCompilerPolicy({maxEstimatedTokens:140000});
    const built=await f.builder.build(f.project,f.config,card,'actor',{workspaceId:'workspace',compilerPolicy:policy});
    assert.ok(built.prompt.includes('MANDATORY-TAIL-MUST-SURVIVE'));assert.equal(built.compilation?.status,'ready');
    assert.equal(built.compilation?.compiledHash,built.configuration.contextCompilation&&(built.configuration.contextCompilation as {compiledHash:string}).compiledHash);
    await assert.rejects(()=>f.builder.build(f.project,f.config,card,'actor',{workspaceId:'workspace',compilerPolicy:defaultContextCompilerPolicy({maxEstimatedTokens:30000})}),/orçamento/);
    await assert.rejects(()=>f.builder.build(f.project,f.config,card,'actor',{workspaceId:'workspace',compilerPolicy:null}),/60 KB/);
  }finally{await f.cleanup()}
});

test('registry identifies only incorporated resources and explicit optional omissions',async()=>{
  const f=await fixture();try{
    const built=await f.builder.build(f.project,f.config,f.card,'actor');
    assert.equal(built.sources.some(source=>source.id==='document:skills/selected'),development);
    assert.ok(!built.sources.some(source=>source.id.includes('unrelated')));
    assert.deepEqual(built.sources.filter(source=>source.type==='instructions').map(source=>[source.logicalPath,source.availability,source.required]),[['.orbit/AGENTS.md','missing',false],['AGENTS.md','missing',false]]);
    const missing=built.sources.filter(source=>source.availability==='missing');
    const observedMissing=await f.registry.observeSelection(f.project,'actor',missing,{workspaceId:'workspace'});
    assert.deepEqual(observedMissing.map(source=>source.provenance),missing.map(source=>source.provenance));
    assert.equal(built.sources.find(source=>source.type==='demand')?.version,'1');
    assert.ok(built.sources.every(source=>source.scope.workspaceId==='workspace'&&source.scope.actorId==='actor'));
  }finally{await f.cleanup()}
});

test('project catalog observes each document once, retains versions and filters unauthorized references',async()=>{
  const f=await fixture();try{
    for(const directory of ['agents','rules','knowledge'])await mkdir(join(f.root,'.orbit',directory));
    for(const id of ['developer','reviewer','tester'])await writeFile(join(f.root,'.orbit/agents',id+'.md'),'---\nskills: [selected]\nrules: [private]\n---\nAgent body');
    await writeFile(join(f.root,'.orbit/agents/developer.md'),'---\nexecutor: codex\naction: implement-feature\nskills: [selected]\nrules: [private]\npermissions: [filesystem.read]\nresponsibility: Implement the approved demand\ncompetencies: [TypeScript, testing]\ncapabilities: [implementation]\nvalidation_criteria: [Run affected checks]\n---\nAgent body');
    await writeFile(join(f.root,'.orbit/rules/private.md'),'---\npermissions: [filesystem.write]\n---\nPRIVATE RULE BODY');
    await writeFile(join(f.root,'.orbit/knowledge/guide.md'),'Guide body');
    const reads:string[]=[];
    const original=f.registry.document.bind(f.registry);
    f.registry.document=async(project,kind,id)=>{reads.push(`${kind}/${id}`);return original(project,kind,id)};
    const project=await f.registry.get('project','actor');
    if(!development){
      assert.deepEqual(reads,[]);
      assert.deepEqual(project.resources,[]);
      assert.deepEqual(f.registry.contextCatalog(project,'actor',['filesystem.read'],{workspaceId:'workspace'}).resources,[]);
      return;
    }
    assert.equal(reads.length,7);
    assert.equal(new Set(reads).size,7);
    const catalog=f.registry.contextCatalog(project,'actor',['filesystem.read'],{workspaceId:'workspace'});
    assert.equal(catalog.resources.length,6);
    assert.equal(catalog.resources.some(item=>item.resource.id==='private'),false);
    const developer=catalog.resources.find(item=>item.resource.id==='developer')!;
    assert.deepEqual(developer.reference.dependencies,['document:skills/selected']);
    assert.deepEqual(developer.resource.agentProfile,{responsibility:'Implement the approved demand',competencies:['TypeScript','testing'],capabilities:['implementation'],validationCriteria:['Run affected checks'],executor:'codex',action:'implement-feature',permissions:['filesystem.read']});
    assert.equal(catalog.resources.find(item=>item.resource.id==='reviewer')?.resource.agentProfile?.responsibility,null);
    assert.equal(developer.reference.scope.workspaceId,'workspace');
    assert.match(developer.reference.version,/^sha256:[a-f0-9]{64}$/);
    assert.doesNotMatch(JSON.stringify(catalog),/PRIVATE RULE BODY|Agent body|Guide body/);
    assert.equal(f.registry.contextCatalog(project,'actor',['filesystem.read'],{workspaceId:'workspace'}).catalogHash,catalog.catalogHash);
    if(!development){
      assert.deepEqual(reads,[]);
      assert.deepEqual(project.resources,[]);
      assert.deepEqual(f.registry.contextCatalog(project,'actor',['filesystem.read'],{workspaceId:'workspace'}).resources,[]);
      return;
    }
    assert.equal(reads.length,7);
    assert.throws(()=>f.registry.contextCatalog(project,'another-actor',['filesystem.read']),/escopo/);
    assert.equal(f.registry.contextCatalog(project,'actor',[]).resources.length,0);
    const observations:unknown[][]=[];
    const observer=createContextOperationObserver({query:async(_sql,params)=>{observations.push(params??[]);return [];}});
    const service:CardExecutionService=Object.assign(Object.create(CardExecutionService.prototype),{
      hostOperations:{contextObservations:observer},projects:f.registry,features:{access:{effective:async()=>['filesystem.read']}},
      plugins:{discover:()=>[],isEnabled:()=>true},
      executors:{catalog:()=>[{id:'codex',name:'Codex',actions:[{id:'implement-feature',name:'Implement',permissions:['filesystem.read']},{id:'review-code',name:'Review',permissions:['filesystem.read']},{id:'write',name:'Write',permissions:['filesystem.write']}]}]},
    });
    const executableCatalog=await service.catalog('actor','00000000-0000-4000-8000-000000000001');
    assert.equal(observations.length,1);
    assert.equal(observations[0][1],'pcr');
    assert.equal(observations[0][9],6);
    const selected=executableCatalog.project?.resources.find(resource=>resource.id==='developer');
    assert.ok(selected&&'authorizedActions' in selected);
    assert.deepEqual(selected.authorizedActions,[{executor:'codex',action:'implement-feature',permissions:['filesystem.read']}]);
    await writeFile(join(f.root,'.orbit/knowledge/guide.md'),'Revised guide');
    const updated=await f.registry.get('project','actor');
    assert.notEqual(f.registry.contextCatalog(updated,'actor',['filesystem.read'],{workspaceId:'workspace'}).catalogHash,catalog.catalogHash);
    await writeFile(join(f.root,'.orbit/agents/developer.md'),'---\nvalidation_criteria: false\n---\nInvalid profile');
    const invalid=await f.registry.get('project','actor');
    assert.ok(invalid.warnings.some(warning=>warning.includes('validation_criteria')));
    assert.equal(f.registry.contextCatalog(invalid,'actor',['filesystem.read']).resources.some(item=>item.resource.id==='developer'),false);
  }finally{await f.cleanup()}
});

test('card context revalidation uses one authorized query for all selected cards',async()=>{
  const f=await fixture();try{
    const ids=['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003'];
    let calls=0;
    f.db.query=async(sql,params)=>{
      calls++;
      assert.match(sql,/authorized_board_members/);assert.match(sql,/vault_items/);assert.deepEqual(params,[ids,'actor']);
      return [{id:ids[0],title:'Current',description:'Reference',card_revision:2,workspace_id:'workspace'},{id:ids[1],title:'Other',description:'Private',card_revision:3,workspace_id:'another-workspace'}] as never;
    };
    const sources=ids.map(id=>f.registry.contextSource(f.project,'actor',{workspaceId:'workspace'},{id:'card:'+id,type:'related_card',origin:'linked_card',resourceId:id,version:'1',contentHash:hashContextValue({title:'Old',description:'Reference'}),availability:'available',required:true,selectionReason:'linked_card',dependencies:[],trust:'documental'}));
    const observed=await f.registry.revalidateSelection(f.project,'actor',sources,{workspaceId:'workspace'});
    assert.equal(calls,1);assert.deepEqual(observed.map(item=>item.availability),['available','unavailable','unavailable']);
    assert.equal(observed[0].version,'2');assert.equal(observed[1].contentHash,null);assert.equal(observed[2].contentHash,null);
  }finally{await f.cleanup()}
});

test('explicit rule and knowledge selections enforce their declared permissions',async()=>{
  const f=await fixture();try{
    for(const kind of ['rules','knowledge']){
      await mkdir(join(f.root,'.orbit',kind));
      await writeFile(join(f.root,'.orbit',kind,'restricted.md'),'---\npermissions: [filesystem.write]\n---\nRestricted content');
    }
    const project=await f.registry.get('project','actor');
    for(const kind of ['rules','knowledge'])await assert.rejects(()=>f.builder.build(project,{...f.config,context:{...f.config.context,[kind]:['restricted']}},f.card,'actor'),development?/exige filesystem.write/:/não encontrado/);
  }finally{await f.cleanup()}
});

test('changes to unselected documents do not change selected source semantics',async()=>{
  const f=await fixture();try{
    const first=await f.builder.build(f.project,f.config,f.card,'actor');
    await writeFile(join(f.root,'.orbit/skills/unrelated.md'),'---\nid: malformed\nskills: [unclosed\n---\nChanged unrelated content');
    const reloaded=await f.registry.get('project','actor');
    assert.equal(reloaded.warnings.length>0,development);
    const second=await f.builder.build(reloaded,f.config,f.card,'actor');
    const semantic=(value:typeof first)=>value.sources.map(source=>Object.fromEntries(Object.entries(source).filter(([key])=>key!=='observedAt')));
    assert.equal(hashContextValue(semantic(first)),hashContextValue(semantic(second)));
  }finally{await f.cleanup()}
});

test('selected source changes and removal are observable without reviving history',async()=>{
  const f=await fixture();try{
    const built=await f.builder.build(f.project,f.config,f.card,'actor');
    const before=built.sources.find(source=>source.id==='file:reference.txt')!;
    await writeFile(join(f.root,'reference.txt'),'Changed selected content');
    const changed=await f.registry.revalidateSelection(f.project,'actor',[before],{workspaceId:'workspace'});
    assert.notEqual(changed[0].contentHash,before.contentHash);
    await rm(join(f.root,'reference.txt'));
    const missing=await f.registry.revalidateSelection(f.project,'actor',[before],{workspaceId:'workspace'});
    assert.equal(missing[0].availability,'missing');assert.equal(missing[0].contentHash,null);
    assert.equal(before.availability,'available');
  }finally{await f.cleanup()}
});

test('configuration changes after registry resolution fail preparation closed',async()=>{
  const f=await fixture();try{
    await writeFile(join(f.root,'.orbit/orbit.yaml'),'skills: []\n');
    await assert.rejects(()=>f.builder.build(f.project,f.config,f.card,'actor'),/configuração.*mudou/);
  }finally{await f.cleanup()}
});

test('a selected file changed during composition fails preparation closed',async()=>{
  const f=await fixture();try{
    const original=f.registry.assertSelectionUnchanged.bind(f.registry);
    f.registry.assertSelectionUnchanged=async(...args)=>{await writeFile(join(f.root,'reference.txt'),'Concurrent update');return original(...args)};
    await assert.rejects(()=>f.builder.build(f.project,f.config,f.card,'actor'),/fonte selecionada mudou/);
  }finally{await f.cleanup()}
});

test('selected source revalidation rejects actor and runtime substitution',async()=>{
  const f=await fixture();try{
    const built=await f.builder.build(f.project,f.config,f.card,'actor');
    const source=built.sources.find(item=>item.id==='file:reference.txt')!;
    await assert.rejects(()=>f.registry.revalidateSelection(f.project,'actor',[{...source,scope:{...source.scope,runtimeId:'another-product'}}],{workspaceId:'workspace'}),/Escopo/);
    await assert.rejects(()=>f.registry.revalidateSelection(f.project,'another-actor',[source],{workspaceId:'workspace'}),/Escopo/);
  }finally{await f.cleanup()}
});

test('skill prompt provenance follows the actual selected bodies and selection agents',async()=>{
  const f=await fixture();try{
    await mkdir(join(f.root,'.orbit/agents'));
    await writeFile(join(f.root,'.orbit/agents/developer.md'),'---\nskills: [selected]\n---\nAgent body is not in skill prompt');
    const project=await f.registry.get('project','actor');
    if(!development){
      assert.equal(project.resources.length,0);
      await assert.rejects(f.registry.skillPrompt('project','actor',['selected'],'developer',{workspaceId:'workspace'},project),/não encontrado/);
      return;
    }
    const built=await f.registry.skillPrompt('project','actor',[],'developer',{workspaceId:'workspace'},project);
    assert.match(built.text,/Use selected content/);assert.doesNotMatch(built.text,/Agent body/);
    assert.ok(built.sources.some(source=>source.id==='document:agents/developer'&&source.provenance?.selectionOnly===true));
    const principal=await f.registry.skillPrompt('project','actor',[],'developer',{workspaceId:'workspace'},project,'developer');
    assert.match(principal.text,/Agente principal do projeto: developer/);
    assert.ok(principal.sources.some(source=>source.id==='document:agents/developer'&&source.selectionReason==='principal_agent'&&source.provenance?.selectionOnly!==true));
    assert.equal(built.sources.find(source=>source.id==='document:skills/selected')?.availability,'available');
  }finally{await f.cleanup()}
});

test('approved checkout reads its own files and binds authorization to the origin',async()=>{
  const f=await fixture();const checkout=await mkdtemp(join(tmpdir(),'orbit-context-approved-'));
  try{
    await mkdir(join(checkout,'.orbit/skills'),{recursive:true});
    await writeFile(join(checkout,'.orbit/orbit.yaml'),fixtureConfig);
    await writeFile(join(checkout,'.orbit/skills/selected.md'),'---\nid: selected\n---\nCheckout selected content');
    await writeFile(join(checkout,'reference.txt'),'Checkout reference');
    const project={...f.project,root:checkout,resourcesRoot:join(checkout,'.orbit'),authorizationRoot:f.root};
    const built=await f.builder.build(project,f.config,f.card,'actor');
    assert.match(built.prompt,/Checkout reference/);assert.equal(built.prompt.includes('Checkout selected content'),development);
    const file=built.sources.find(source=>source.id==='file:reference.txt')!;
    assert.equal((await f.registry.revalidateSelection(project,'actor',[file],{workspaceId:'workspace'}))[0].contentHash,file.contentHash);
    await assert.rejects(()=>f.registry.revalidateSelection({...project,authorizationRoot:undefined},'actor',[file],{workspaceId:'workspace'}),/sem acesso/);
  }finally{await f.cleanup();await rm(checkout,{recursive:true,force:true})}
});

test('related card revisions are captured and concurrent revision changes fail closed',async()=>{
  const f=await fixture();try{
    const related={id:'related',title:'Related',description:'Shared reference',url_token:'selection',workspace_id:'workspace',card_revision:4};
    let current={...related};
    const db={query:async()=>[{...related}],one:async()=>({...current})} as unknown as Db;
    const builder=new ContextBuilder(db,f.registry,knowledgeRuntime,createOperationalMemoryReader(db),createCardContextReader(db),contextCompilerPolicyFromHost,createContextOperationObserver(db),resourceSecurity);
    const first=await builder.build(f.project,f.config,f.card,'actor');
    assert.equal(first.sources.find(source=>source.id==='card:related')?.version,'4');
    current={...related,card_revision:5};
    await assert.rejects(()=>builder.build(f.project,f.config,f.card,'actor'),/cartão relacionado mudou/);
    assert.equal(first.sources.find(source=>source.id==='card:related')?.version,'4');
  }finally{await f.cleanup()}
});

test('selected related cards cannot cross the authorized workspace',async()=>{
  const f=await fixture();try{
    const db={query:async()=>[{id:'related',title:'Private',description:'Private reference',url_token:'selection',workspace_id:'another-workspace',card_revision:1}]} as unknown as Db;
    await assert.rejects(()=>new ContextBuilder(db,f.registry,knowledgeRuntime,createOperationalMemoryReader(db),createCardContextReader(db),contextCompilerPolicyFromHost,createContextOperationObserver(db),resourceSecurity).build(f.project,f.config,f.card,'actor'),/fora do workspace autorizado/);
  }finally{await f.cleanup()}
});

test('resolved default executor has the same effective configuration fingerprint as explicit selection',async()=>{const f=await fixture();try{const first=await f.builder.build(f.project,{...f.config,executor:null},f.card,'actor');const second=await f.builder.build(f.project,{...f.config,executor:first.executor},f.card,'actor');assert.equal(first.configuration.executionConfigHash,second.configuration.executionConfigHash);assert.equal(first.prompt,second.prompt);}finally{await f.cleanup()}});


test('plugin determinístico preserva permissões de leitura sem herdar skills de implementação',async()=>{
  const f=await fixture();try{
    await writeFile(join(f.root,'.orbit/skills/selected.md'),'---\nid: selected\npermissions: [filesystem.write]\n---\nImplementação');
    const config={...f.config,executor:'plugin',action:'execute'};
    const context=await f.builder.build(f.project,config,f.card,'actor');
    assert.equal(context.executor,'plugin');
    assert.ok(!context.resources.some(source=>source.kind==='skill'));
    await assert.rejects(f.builder.build(f.project,{...config,skills:['selected']},f.card,'actor'),skillDenial);
    await assert.rejects(f.builder.build(f.project,{...config,executor:'codex',...(!development?{skills:['selected']}:{})},f.card,'actor'),skillDenial);
  }finally{await f.cleanup()}
});


test('análise de leitura omite skills gerais sem permissão e mantém obrigatórias as escolhas explícitas',async()=>{
  const f=await fixture();try{
    await writeFile(join(f.root,'.orbit/skills/selected.md'),'---\nid: selected\npermissions: [filesystem.write]\n---\nImplementação');
    const config={...f.config,executor:'codex',action:'review-code',skills:[]};
    const context=await f.builder.build(f.project,config,f.card,'actor');
    assert.deepEqual(context.skills,[]);
    assert.deepEqual(context.configuration.omittedDefaultSkills,development?[{id:'selected',missingPermissions:['filesystem.write']}]:undefined);
    assert.ok(!context.sources.some(source=>source.id==='document:skills/selected'));
    await assert.rejects(f.builder.build(f.project,{...config,skills:['selected']},f.card,'actor'),skillDenial);
    await assert.rejects(f.builder.build({...f.project,config:{...f.project.config,execution:{skills:['selected']}}},config,f.card,'actor'),skillDenial);
  }finally{await f.cleanup()}
});
