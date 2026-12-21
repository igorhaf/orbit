import * as resourceSecurity from './security';
import {knowledgeRecordAccess} from './knowledge-record-host';
import {createContextOperationObserver} from '../infrastructure/context-operation-observations';
import {contextCompilerPolicyFromHost} from './context-compiler-host';
import {createCardContextReader} from '../card-contexts';
import {knowledgeRuntime} from './knowledge-runtime';
import 'reflect-metadata';
import {composeExecutionHostOperations} from './host-adapters';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {HttpException} from '@nestjs/common';
import { canUseAiCodeDevelopment } from './runtime-code-policy';
import { orbitContextRuntime } from '../orbit-architecture';
const codeDevelopmentEnabled = canUseAiCodeDevelopment(orbitContextRuntime);
import {mkdtemp,mkdir,writeFile,symlink,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {parseMarkdown,parseYaml,ProjectRegistry,AgentRegistry,SkillRegistry,Project} from './project-registry';
import {ExecutorRegistry,PluginRegistry,filesystemPlugin} from './registries';
import {validateConfig} from './config';
import {emptyConfig,ExecutionInput} from './types';
import {safePath,noSecrets,scrub,redact,redactFileChanges,containsSecretText} from './security';
import {containsSecretText as policyContainsSecret,redactContext as policyRedact} from '../domain/execution-resource-policy';
import {Db} from '../db';
import {ContextBuilder} from './context-builder';

test('frontmatter supports lists and rejects malformed or duplicate YAML keys',()=>{
  assert.deepEqual(parseMarkdown('---\nid: developer\nskills:\n  - review\n---\nBody'),{metadata:{id:'developer',skills:['review']},body:'Body'});
  assert.equal(parseMarkdown('# Plain').body,'# Plain');
  assert.throws(()=>parseYaml('id: one\nid: two'));
  assert.throws(()=>parseMarkdown('---\nid: missing close'));
  assert.throws(()=>parseYaml('- list'));
});
test('configuration is optional, constrained and rejects secrets',()=>{
  assert.equal(validateConfig({}).enabled,false);
  assert.throws(()=>validateConfig({...emptyConfig(),permissions:['root']}));
  assert.throws(()=>validateConfig({...emptyConfig(),executor:'codex; rm -rf /'}));
  assert.throws(()=>validateConfig({...emptyConfig(),invented_workflow:'automatic'}),error=>error instanceof HttpException&&error.getStatus()===400&&error.message.includes('Campos fora da arquitetura'));
  assert.throws(()=>validateConfig({...emptyConfig(),context:{legacy_prompt:'invented'}}),/Campos fora da arquitetura/);
  assert.throws(()=>noSecrets({nested:{apiKey:'secret'}}));
  assert.deepEqual(scrub({token:'123',value:'Bearer abc.def.ghi'}),{token:'[REDACTED]',value:'Bearer [REDACTED]'});
  assert.ok(!redact('CLI error: {"access_token":"do-not-expose"}').includes('do-not-expose'));
  assert.equal(containsSecretText('ROTATION_TOKEN=private-value-123'),true);
  assert.equal(containsSecretText('A senha pode ser redefinida na tela de acesso.'),false);
  assert.equal(containsSecretText('Referência: [contexto](/board/11111111-1111-4111-8111-111111111111?card=22222222-2222-4222-8222-222222222222&token=33333333-3333-4333-8333-333333333333)'),false);
  assert.equal(containsSecretText('https://external.example/board/11111111-1111-4111-8111-111111111111?card=22222222-2222-4222-8222-222222222222&token=33333333-3333-4333-8333-333333333333'),true);
  assert.equal(containsSecretText('token=private-value-123456'),true);
  const environment={FIXTURE_TOKEN:'synthetic-marker-123',NORMAL_VALUE:'ordinary-marker-456',SHORT_KEY:'short'};
  assert.equal(policyContainsSecret('output synthetic-marker-123',environment),true);
  assert.equal(policyContainsSecret('output ordinary-marker-456 short',environment),false);
  assert.equal(policyRedact('synthetic-marker-123 ordinary-marker-456 short',environment),'[REDACTED] ordinary-marker-456 short');
  assert.equal(redact('PRIVATE_KEY="private-marker"').includes('private-marker'),false);
  assert.equal(redactFileChanges([{path:'config.ts',kind:'update',diff:'+API_TOKEN=private-marker'}])[0].diff,'+API_TOKEN=[REDACTED]');
});
test('resource registries build selected context and reject traversal and symlink escape',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-resources-'));
  try{
    for(const dir of ['agents','skills','rules','knowledge'])await mkdir(join(root,dir));
    await writeFile(join(root,'agents/developer.md'),'---\nid: developer\nskills: [review]\nrules: [coding]\npermissions: [filesystem.read]\n---\nAgent instructions');
    await writeFile(join(root,'skills/review.md'),'---\nid: review\n---\nReview instructions');
    await writeFile(join(root,'rules/coding.md'),'Mandatory rules');
    await writeFile(join(root,'knowledge/selected.md'),'Selected knowledge');
    await writeFile(join(root,'knowledge/unselected.md'),'MUST NOT LOAD');
    await writeFile(join(root,'context.txt'),'File context');await writeFile(join(root,'.env'),'DO NOT READ');
    await symlink('/etc',join(root,'escape'));
    const project:Project={id:'project',name:'Project',root,resourcesRoot:root,config:{permissions:['filesystem.read']},warnings:[],resources:[{id:'developer',name:'Developer',kind:'agents'},{id:'review',name:'Review',kind:'skills'},{id:'coding',name:'Coding',kind:'rules'},{id:'selected',name:'Selected',kind:'knowledge'}]};
    const registry=new ProjectRegistry({} as Db,undefined,knowledgeRecordAccess,resourceSecurity);
    assert.equal((await new AgentRegistry(registry).resolve(project,'developer')).body,'Agent instructions');
    assert.equal((await new SkillRegistry(registry).resolve(project,'review')).id,'review');
    const config={...emptyConfig(),agent:'developer',permissions:['filesystem.read'],context:{knowledge:['selected'],files:['context.txt']}};
    const built=await fixtureContextBuilder({query:async()=>[]} as unknown as Db,registry,knowledgeRuntime,async()=>null).build(project,config,{id:'id',title:'Task',description:'Description'},'user');
    assert.ok(built.prompt.includes('Selected knowledge'));assert.ok(built.prompt.includes('Mandatory rules'));assert.ok(!built.prompt.includes('MUST NOT LOAD'));assert.equal(built.resources.length,5);
    const defaults=await fixtureContextBuilder({query:async()=>[]} as unknown as Db,registry,knowledgeRuntime,async()=>null).build({...project,config:{...project.config,skills:['review']}},{...config,agent:null,skills:[]},{id:'id',title:'Task',description:'Description'},'user');
    assert.deepEqual(defaults.skills,['review']);
    assert.match(defaults.prompt,/CONTRATO OBRIGATÓRIO DE ARQUITETURA ORBIT/);
    assert.ok(defaults.prompt.includes('Review instructions'));
    const references=[{id:'parent',title:'Parent purpose',description:'Current acceptance criteria'},{id:'second',title:'Second context',description:'Supporting details'}];
    const linked=await fixtureContextBuilder({query:async()=>references,one:async()=>{throw new Error('Duplicate reference was loaded twice')}} as unknown as Db,registry,knowledgeRuntime,async()=>null).build(project,{...config,context:{...config.context,cards:['parent']}},{id:'id',title:'Task',description:'Description'},'user');
    assert.ok(linked.prompt.includes('Current acceptance criteria'));
    assert.ok(linked.prompt.includes('Supporting details'));
    assert.equal(linked.prompt.split('[[ORBIT_CONTEXTS]]').length,2);
    assert.match(linked.prompt,/apenas como base de referência/);
    assert.equal(linked.resources.filter(resource=>resource.kind==='card').length,2);
    await assert.rejects(()=>safePath(root,'../'));
    await assert.rejects(()=>safePath(root,'escape/passwd'));
    await assert.rejects(()=>safePath(root,'.env'));
    await assert.rejects(()=>fixtureContextBuilder({query:async()=>[]} as unknown as Db,registry,knowledgeRuntime,async()=>null).build(project,{...config,permissions:['filesystem.write']},{id:'id',title:'Task',description:''},'user'));
    await assert.rejects(()=>fixtureContextBuilder({query:async()=>[]} as unknown as Db,registry,knowledgeRuntime,async()=>null).build(project,{...config,permissions:['process.execute']},{id:'id',title:'Task',description:''},'user'),/Projeto não autoriza process\.execute/);
  }finally{await rm(root,{recursive:true,force:true})}
});
test('project resources support optional directories, yml files and actionable diagnostics', {skip: !codeDevelopmentEnabled && 'project agents and skills are unavailable in assistive-only runtimes'}, async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-project-registry-'));
  try{
    await mkdir(join(root,'.orbit'));await mkdir(join(root,'.orbit','agents'));await mkdir(join(root,'.orbit','skills'));
    await writeFile(join(root,'.orbit','orbit.yaml'),'agents: [developer]\nskills: [missing]\n');
    await writeFile(join(root,'.orbit','agents','developer.md'),'---\nid: developer\nname: Developer\nskills: [review]\n---\nAgent');
    await writeFile(join(root,'.orbit','skills','review.yml'),'id: review\nname: Review\n');
    const registry=new ProjectRegistry({one:async()=>({id:'project',name:'Project',local_path:root})} as unknown as Db,undefined,knowledgeRecordAccess,resourceSecurity),project=await registry.get('project','user');
    assert.equal(project.resources.find(resource=>resource.id==='developer')?.name,'Developer');
    assert.equal((await registry.document(project,'skills','review')).name,'Review');
    assert.ok(project.warnings.some(warning=>warning.includes('skills: recurso missing')));
    assert.ok(!project.warnings.some(warning=>warning.includes('rules')));
    await writeFile(join(root,'.orbit','agents','broken.md'),'---\nid: broken');
    const refreshed=await registry.get('project','user');assert.ok(refreshed.warnings.some(warning=>warning.includes('agents/broken')));
  }finally{await rm(root,{recursive:true,force:true})}
});
test('project skill prompts combine defaults, agent skills and card-specific skills', {skip: !codeDevelopmentEnabled && 'project agents and skills are unavailable in assistive-only runtimes'}, async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-project-skills-'));
  try{
    await mkdir(join(root,'.orbit','agents'),{recursive:true});await mkdir(join(root,'.orbit','skills'));
    await writeFile(join(root,'.orbit','orbit.yaml'),'skills: [shared]\nexecution:\n  agent: developer\n  skills: [execution]\n');
    await writeFile(join(root,'.orbit','agents','developer.md'),'---\nid: developer\nskills: [agent-skill, shared]\n---\nAgent');
    await writeFile(join(root,'.orbit','agents','qa.md'),'---\nid: qa\nskills: [card-agent]\n---\nQA agent');
    for(const id of ['shared','execution','agent-skill','card-specific','card-agent'])await writeFile(join(root,'.orbit','skills',`${id}.md`),`---\nid: ${id}\n---\nInstructions for ${id}`);
    const registry=new ProjectRegistry({one:async()=>({id:'project',name:'Project',local_path:root})} as unknown as Db,undefined,knowledgeRecordAccess,resourceSecurity);
    const result=await registry.skillPrompt('project','user',['card-specific','execution'],'qa');
    assert.deepEqual(result.skills,['shared','execution','card-specific','agent-skill','card-agent']);
    for(const skill of result.skills)assert.ok(result.text.includes(`Instructions for ${skill}`));
  }finally{await rm(root,{recursive:true,force:true})}
});
test('plugin and executor registries enforce schemas, capabilities and permissions',async()=>{
  const plugins=new PluginRegistry();plugins.register(filesystemPlugin());
  assert.throws(()=>plugins.validate({plugin:'filesystem',action:'read',config:{path:'file'}},[]));
  assert.throws(()=>plugins.validate({plugin:'filesystem',action:'read',config:{path:'file',command:'arbitrary'}},['filesystem.read']));
  assert.throws(()=>plugins.validate({plugin:'unknown',action:'read'},[]));
  const executors=new ExecutorRegistry();executors.register({id:'test',name:'Test',actions:[{id:'run',name:'Run',permissions:[]}],async execute(){return {summary:'ok',outputs:[{type:'json',value:{ok:true}}]}}});
  assert.throws(()=>executors.get('missing'));
  assert.equal((await executors.get('test').execute({} as ExecutionInput)).summary,'ok');
});

test('snapshot authorization binds the card identity and redacted title to its base revision',async()=>{
  const {matchesAuthorizedCardSnapshot}=await import('./execution.service');
  const card={id:'card',title:'Remover password: exemplo'};
  const snapshot={id:card.id,title:redact(card.title),card_revision:7};
  assert.equal(matchesAuthorizedCardSnapshot(snapshot,card,7,redact),true);
  assert.equal(matchesAuthorizedCardSnapshot(snapshot,card,8,redact),false);
  assert.equal(matchesAuthorizedCardSnapshot(snapshot,{...card,title:'Outro'},7,redact),false);
});

test('archived run history enforces board membership, kind and vault without allowing mutations', async()=>{
  const {CardExecutionService}=await import('./execution.service');
  const {FeaturesService}=await import('../features');
  const hasStatus=(status:number)=>(error:unknown)=>error instanceof HttpException && error.getStatus()===status;
  const id='11111111-1111-4111-8111-111111111111', cardId='22222222-2222-4222-8222-222222222222', boardId='33333333-3333-4333-8333-333333333333';
  for(const status of ['success','failed','cancelled'])for(const archived of ['card','list']){
    const stored={id,card_id:cardId,status,stage:'done',output:{summary:'stored',fileScopeEvidence:{status:'captured'}},freshness:'stale'};
    const logs=[{id:'1',stage:'done',message:'stored log',created_at:'2026-01-01'}], outputs=[{id:'output',value:{diff:'stored diff'}}];
    let vault=false, closed=false, kind='normal', syncReads=0;
    const db={one:async(sql:string, args?:unknown[])=>{
      if(sql.startsWith('SELECT card_id'))return {card_id:cardId};
      if(sql.startsWith('SELECT l.board_id'))return {board_id:boardId,card_archived:archived==='card'?new Date():null,list_archived:archived==='list'?new Date():null,kind};
      if(sql.startsWith('SELECT bm.role'))return args?.[1]==='member'?{role:'member',closed_at:closed?new Date():null}:null;
      if(sql.startsWith('SELECT id FROM vault_items'))return vault?{id:'vault'}:null;
      if(sql.startsWith('SELECT id,project_id')){syncReads++;return {...stored,project_id:'project',metadata:{forge_remote:{dispatch_digest:'digest'}}};}
      if(sql.startsWith('SELECT r.*'))return stored;
      if(sql.startsWith('SELECT * FROM card_execution_configs'))return null;
      throw new Error(sql);
    },query:async(sql:string)=>sql.includes('card_run_logs')?logs:sql.includes('SELECT r.id,r.agent')?[stored]:sql.includes('forge_remote')?[]:outputs};
    const service=Object.create(CardExecutionService.prototype) as InstanceType<typeof CardExecutionService>;
    Object.assign(service,{features:new FeaturesService(db as unknown as Db),db,hostOperations:composeExecutionHostOperations(db as unknown as Db)});
    const result=await service.runDetail(id,'member') as Awaited<ReturnType<typeof service.runDetail>> & {output:unknown;freshness:unknown};
    assert.equal(result.status,status);assert.deepEqual(result.output,stored.output);assert.equal(result.freshness,'stale');assert.deepEqual(result.logs,logs);assert.deepEqual(result.outputs,outputs);
    const details=await service.details(cardId,'member');
    assert.deepEqual(details.runs,[stored]);assert.deepEqual(details.outputs,outputs);assert.equal(details.result.freshness,'stale');assert.equal(details.result.summary,'stored');
    await assert.rejects(()=>service.details(cardId,'outsider'),hasStatus(404));
    closed=true;await assert.rejects(()=>service.details(cardId,'member'));closed=false;
    await assert.rejects(()=>service.runDetail(id,'outsider'),hasStatus(404));
    await assert.rejects(()=>service.enqueue(cardId,'member',{}),hasStatus(codeDevelopmentEnabled ? 409 : 403));
    await assert.rejects(()=>service.cancel(id,'member'),hasStatus(409));
    vault=true;await assert.rejects(()=>service.details(cardId,'member'),hasStatus(409));await assert.rejects(()=>service.runDetail(id,'member'),hasStatus(409));vault=false;
    kind='other';await assert.rejects(()=>service.details(cardId,'member'),hasStatus(409));await assert.rejects(()=>service.runDetail(id,'member'),hasStatus(409));
    assert.ok(syncReads<=1);
  }
});

test('product runtimes reject code execution before card, configuration or executor access',{skip:codeDevelopmentEnabled},async()=>{
  const {CardExecutionService}=await import('./execution.service');
  const service=Object.create(CardExecutionService.prototype) as InstanceType<typeof CardExecutionService>;
  Object.assign(service,{hostOperations:composeExecutionHostOperations({} as Db)});
  for(const dependency of ['card','config','db','projects','executors']){
    Object.defineProperty(service,dependency,{get:()=>assert.fail(`Touched ${dependency} before rejecting code execution`)});
  }
  await assert.rejects(service.enqueue('card','actor',{expected_development_facet_revision:2}),{status:403});
});

const development={
  revision:2,content_hash:'a'.repeat(64),origin:'manual',provenance:{},
  content:{objective:'Atualizar a API',expected_result:'A API aceita a revisão técnica',acceptance_criteria:['Revisões antigas retornam 409']},
};

test('enqueue rejects missing, incomplete or stale facets before config or project access',{skip:!codeDevelopmentEnabled},async()=>{
  const {CardExecutionService}=await import('./execution.service');
  const service=Object.create(CardExecutionService.prototype) as InstanceType<typeof CardExecutionService>;
  for(const row of [null,{...development,revision:3},{...development,content:{}},{...development,content:{...development.content,acceptance_criteria:[' ']}}]){
    const db={one:async(sql:string)=>{assert.match(sql,/f\.facet='development'/);return row}};
    Object.assign(service,{
      db,hostOperations:composeExecutionHostOperations(db as unknown as Db),
      card:async()=>({card_revision:1}),
      config:async()=>assert.fail('Config accessed before facet validation'),
    });
    await assert.rejects(service.enqueue('card','user',{expected_development_facet_revision:2}),{status:409});
  }
  await assert.rejects(service.enqueue('card','user',{}),{status:400});
});

test('enqueue replay binds the original actor, mode and technical revision',{skip:!codeDevelopmentEnabled},async()=>{
  const {CardExecutionService}=await import('./execution.service');
  const service=Object.create(CardExecutionService.prototype) as InstanceType<typeof CardExecutionService>;
  const db={one:async(sql:string)=>{assert.match(sql,/FROM card_runs/);return {id:'original',status:'success',user_id:'actor',card_revision:3,facet_revision:'2',workspace_mode:null}}};
  Object.assign(service,{
    db,hostOperations:composeExecutionHostOperations(db as unknown as Db),
    card:async()=>({card_revision:4}),
  });
  const request={request_key:'same',expected_development_facet_revision:2,expected_card_revision:3};
  assert.deepEqual(await service.enqueue('card','actor',request),{id:'original',status:'success'});
  await assert.rejects(service.enqueue('card','other',request),{status:409});
  await assert.rejects(service.enqueue('card','actor',{...request,expected_development_facet_revision:3}),{status:409});
  await assert.rejects(service.enqueue('card','actor',{...request,model:'gpt-6.2-codex'}),{status:409});
});

test('repository locks the card, checks current facet hash and persists only the technical snapshot',async()=>{
  const {RunRepository}=await import('./run-repository');
  const repository=new RunRepository({} as Db);
  const card={id:'card',title:'Título',description:'Descrição legada de Gestão',card_revision:5};
  let current=development;
  let inserted=0;
  let previous:unknown;
  let locked=false;
  const client={query:async(sql:string,params:unknown[])=>{
    if(sql.startsWith('SELECT * FROM card_runs'))return {rows:previous?[previous]:[]};
    if(sql.includes('FOR UPDATE')){locked=true;return {rows:[{card_revision:5}]};}
    if(sql.includes('FROM card_facets')){assert.ok(locked);return {rows:[current]};}
    if(sql.startsWith('INSERT INTO card_runs')){
      inserted++;
      const input=JSON.parse(String(params[6]));
      assert.deepEqual(input.development_facet,development);
      assert.equal(input.card.card_revision,5);
      assert.doesNotMatch(JSON.stringify(input),/Descrição legada/);
      previous={id:'run',input};
      return {rows:[previous]};
    }
    return {rows:[],rowCount:0};
  }} as never;
  current={...development,content_hash:'b'.repeat(64)};
  await assert.rejects(repository.enqueue(client,card,'actor',emptyConfig(),'key',development),{status:409});
  assert.equal(inserted,0);
  current=development;
  const first=await repository.enqueue(client,card,'actor',emptyConfig(),'key',development);
  assert.deepEqual(await repository.enqueue(client,card,'actor',emptyConfig(),'key',development),first);
  assert.equal(inserted,1);
});

test('Forge authorization rejects altered identity and current facet drift even with a matching dispatch digest',{skip:!codeDevelopmentEnabled},async()=>{
  const {CardExecutionService}=await import('./execution.service');
  const service=Object.create(CardExecutionService.prototype) as InstanceType<typeof CardExecutionService>;
  const uuid='10000000-0000-4000-8000-000000000001',digest='c'.repeat(64);
  const payload={operation:'authorize_run',actorId:uuid,sourceRunId:uuid,sourceCardId:uuid,sourceProjectId:uuid,cardRevision:7,
    developmentFacetRevision:2,developmentFacetHash:development.content_hash,contextManifestId:uuid,contextManifestHash:digest,promptHash:digest,dispatchDigest:digest};
  const stored={status:'queued',card_revision:7,metadata:{forge_remote:{dispatch_digest:digest,context_manifest_hash:digest,context_manifest_id:uuid,prompt_hash:digest,
    development_facet_revision:development.revision,development_facet_hash:development.content_hash}},input:{context_manifest_id:uuid,development_facet:development}};
  const db={one:async(sql:string)=>sql.includes('FROM card_facets')?{...development,revision:3}:stored};
  Object.assign(service,{
    plugins:{isEnabled:()=>true},features:{cardBoard:async()=>uuid},card:async()=>({id:uuid,card_revision:7}),
    db,hostOperations:composeExecutionHostOperations(db as unknown as Db),
    config:async()=>assert.fail('Stale runs must fail before context reconstruction'),
  });
  await assert.rejects(service.authorizeForgeRun({...payload,developmentFacetHash:'b'.repeat(64)}),{status:409});
  await assert.rejects(service.authorizeForgeRun(payload),{status:409});
});

test('optional execution snapshots are captured transactionally and require their contributor for verification',async()=>{
  const {CardExecutionService}=await import('./execution.service');
  const service=Object.create(CardExecutionService.prototype) as InstanceType<typeof CardExecutionService>;
  const calls:string[]=[];
  Object.assign(service,{snapshotContributors:[{id:'dependency_graph',capture:async()=>({revision:2}),verify:async(_card:string,value:unknown)=>{
    assert.deepEqual(value,{revision:2});calls.push('verified');
  }}]});
  const client={query:async(sql:string,params:unknown[])=>{calls.push(sql);if(sql.startsWith('UPDATE card_runs'))assert.deepEqual(JSON.parse(String(params[1])),{dependency_graph:{revision:2}});return {rows:[]}}};
  const methods=service as unknown as {captureExecutionSnapshots:(client:unknown,runId:string,cardId:string)=>Promise<void>;verifyExecutionSnapshots:(cardId:string,snapshots:Record<string,unknown>)=>Promise<void>};
  await methods.captureExecutionSnapshots(client,'run','card');
  assert.ok(calls.some(sql=>sql.startsWith('UPDATE card_runs')));
  await methods.verifyExecutionSnapshots('card',{dependency_graph:{revision:2}});
  assert.ok(calls.includes('verified'));
  await assert.rejects(methods.verifyExecutionSnapshots('card',{missing:{revision:1}}),{status:409});
});


test('the execution service accepts an authorized host executor composition',async()=>{
  const {CardExecutionService}=await import('./execution.service');
  const executors=new ExecutorRegistry();
  executors.register({id:'fixture',name:'Fixture',actions:[],async execute(){return {summary:'ok',outputs:[]}}});
  const plugins=new PluginRegistry();
  const host=composeExecutionHostOperations({} as Db);
  const service=new CardExecutionService({} as Db,{} as never,{} as never,{} as never,plugins,host,undefined,undefined,undefined,undefined,undefined,(registered)=>{assert.equal(registered,plugins);return executors;});
  assert.equal(service.executors,executors);
  assert.equal(service.runs,host.runs);assert.equal(service.workspaceRuns,host.workspaceRuns);
  assert.ok(plugins.list().some(plugin=>plugin.id==='filesystem'));
});

function fixtureContextBuilder(db:ConstructorParameters<typeof ContextBuilder>[0],registry:ConstructorParameters<typeof ContextBuilder>[1],knowledge:ConstructorParameters<typeof ContextBuilder>[2],memory:ConstructorParameters<typeof ContextBuilder>[3]){
  return new ContextBuilder(db,registry,knowledge,memory,createCardContextReader(db),contextCompilerPolicyFromHost,createContextOperationObserver(db),resourceSecurity);
}
