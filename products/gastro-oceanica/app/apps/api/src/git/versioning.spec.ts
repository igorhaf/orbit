import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {assertTagAvailable,cardCommitMessage,createVersionManifest,formalTagName,formalVersionTagMessage,verifyVersionManifest} from './versioning';
import {DeliveryGitService} from '../delivery/git-service';
import {CommandExecutorRegistry} from '../delivery/executors';
import type {Db} from '../db';

const cardId='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',projectId='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',repositoryId='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const git=(cwd:string,...args:string[])=>execFileSync('git',['-C',cwd,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();

test('GVM composes stable Card commit subject and provenance trailers',()=>{
  const result=cardCommitMessage({cardId,cardCode:'CARD-09909',title:'Corrigir agenda',revision:3,executionId:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',projectId,repositoryId,componentIds:['workspace','workspace'],baseline:'a'.repeat(40)});
  assert.equal(result.subject,'[CARD][09909] - Corrigir agenda');
  const isolated=cardCommitMessage({cardId,cardCode:'DEV12AB-CARD-100001',title:'Entrega',revision:1,projectId,repositoryId,baseline:'a'.repeat(40)});
  assert.equal(isolated.subject,'[CARD][DEV12AB-100001] - Entrega');
  assert.match(isolated.body,/^Card: DEV12AB-100001$/m);
  assert.match(result.body,/^Card: 09909$/m);
  assert.match(result.body,/^Card-Version: 3$/m);
  assert.match(result.body,/^Execution: dddddddd-dddd-4ddd-8ddd-dddddddddddd$/m);
  assert.match(result.body,/^Baseline: a{40}$/m);
  assert.match(result.body,/^Component: workspace$/m);
  assert.throws(()=>cardCommitMessage({cardId,cardCode:'CARD-09909',title:'Card',revision:0,projectId,repositoryId,baseline:'a'.repeat(40)}),/Revisão/);
});

test('formal tags are namespaced, immutable, annotated and carry a non-self-referential manifest',()=>{
  const tag=formalTagName('plugin/cards','1.2.0');
  assert.equal(tag,'plugin/cards/1.2.0');
  assert.throws(()=>assertTagAvailable(tag,['refs/tags/'+tag]),/imutável/);
  assert.throws(()=>formalTagName('plugin/cards','latest'),/SemVer/);
  const manifest=createVersionManifest({schema:'orbit.gvm.version-manifest/1',component:'plugin/cards',version:'1.2.0',repositoryId,commit:'e'.repeat(40),branch:'feature/G05',files:['src/cards.ts']});
  assert.equal(verifyVersionManifest(manifest),true);
  assert.equal('manifestSha256' in manifest.payload,false);
  assert.match(formalVersionTagMessage(manifest),new RegExp(`Manifest-SHA256: ${manifest.manifestSha256}`));
  assert.equal(verifyVersionManifest({...manifest,payload:{...manifest.payload,version:'1.2.1'}}),false);
});

test('DeliveryGitService creates formal SemVer tags as annotated Git objects',async t=>{
  const root=mkdtempSync(join(tmpdir(),'orbit-gvm-service-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  git(root,'init','--quiet','-b','main');git(root,'config','user.name','Orbita GVM Test');git(root,'config','user.email','orbit-gvm@example.invalid');
  writeFileSync(join(root,'README.md'),'fixture\n');git(root,'add','README.md');git(root,'commit','--quiet','-m','chore: fixture');
  const repository={id:repositoryId,project_id:projectId,relative_path:'.',branches:['main'],local_path:root};
  let receiptParams:unknown[]|null=null,receiptStored:{id:string;manifest_sha256:string;result_sha:string}|null=null,failFirstReceipt=true;
  const db={one:async(sql:string,params:unknown[]=[]):Promise<unknown>=>{
    if(sql.includes('FROM git_repositories'))return repository;
    if(sql.includes('to_regclass'))return {present:true};
    if(sql.includes('FROM card_runs'))return {card_revision:2};
    if(sql.includes('FROM workspace_delivery_refs'))return receiptStored;
    if(sql.includes('INSERT INTO workspace_delivery_refs')){receiptParams=params;if(failFirstReceipt){failFirstReceipt=false;return null}receiptStored={id:'11111111-1111-4111-8111-111111111111',manifest_sha256:String(params[9]),result_sha:String(params[7])};return {id:receiptStored.id}}
    return null;
  },query:async()=>[]} as unknown as Db;
  const executors=new CommandExecutorRegistry();
  executors.register({id:'local',execute:async input=>{
    try{return {success:true,exitCode:0,stdout:execFileSync(input.file??'git',input.args??[],{cwd:input.cwd,encoding:'utf8'}),stderr:'',startedAt:new Date().toISOString(),finishedAt:new Date().toISOString(),duration:0}}
    catch(error){const failure=error as {status?:number;stdout?:string;stderr?:string};return {success:false,exitCode:failure.status??1,stdout:String(failure.stdout??''),stderr:String(failure.stderr??''),startedAt:new Date().toISOString(),finishedAt:new Date().toISOString(),duration:0}}
  }});
  const service=new DeliveryGitService(db,executors,{} as never);
  await assert.rejects(()=>service.operation('git.tag',{repositoryId,tag:'workspace/1.0.0'},{userId:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',projectId,runId:'ffffffff-ffff-4fff-8fff-ffffffffffff',cardId,context:{values:{},steps:{}},timeoutMs:5000}),/recibo de indexação/);
  assert.equal(git(root,'cat-file','-t','refs/tags/workspace/1.0.0'),'tag');
  const annotation=git(root,'for-each-ref','--format=%(contents)','refs/tags/workspace/1.0.0');
  assert.match(annotation,/^Component: workspace$/m);
  assert.match(annotation,/^Manifest-SHA256: [a-f0-9]{64}$/m);
  assert.match(annotation,/^Manifest-JSON: \{/m);
  assert.ok(receiptParams);
  assert.equal(receiptParams?.[8],'refs/tags/workspace/1.0.0');
  assert.match(String(receiptParams?.[9]),/^[a-f0-9]{64}$/);
  const recovered=await service.operation('git.tag',{repositoryId,tag:'workspace/1.0.0'},{userId:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',projectId,runId:'ffffffff-ffff-4fff-8fff-ffffffffffff',cardId,context:{values:{},steps:{}},timeoutMs:5000});
  assert.match(recovered.stdout,/Delivery-Receipt: 11111111-1111-4111-8111-111111111111/);
  const repeated=await service.operation('git.tag',{repositoryId,tag:'workspace/1.0.0'},{userId:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',projectId,runId:'ffffffff-ffff-4fff-8fff-ffffffffffff',cardId,context:{values:{},steps:{}},timeoutMs:5000});
  assert.match(repeated.stdout,/Delivery-Receipt: 11111111-1111-4111-8111-111111111111/);
});

test('T12 fixture traces two Card revisions, formal tags and a no-change execution',t=>{
  const root=mkdtempSync(join(tmpdir(),'orbit-gvm-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  git(root,'init','--quiet','-b','main');
  git(root,'config','user.name','Orbita GVM Test');git(root,'config','user.email','orbit-gvm@example.invalid');
  writeFileSync(join(root,'feature.txt'),'base\n');git(root,'add','feature.txt');git(root,'commit','--quiet','-m','chore: fixture baseline');
  const baseline=git(root,'rev-parse','HEAD');
  writeFileSync(join(root,'feature.txt'),'version one\n');git(root,'add','feature.txt');
  const firstMessage=cardCommitMessage({cardId,cardCode:'CARD-09909',title:'Entrega da versão um',revision:1,projectId,repositoryId,baseline});
  git(root,'commit','--quiet','-m',firstMessage.subject,'-m',firstMessage.body);
  const first=git(root,'rev-parse','HEAD'),firstTag=formalTagName('workspace','1.0.0');
  const firstManifest=createVersionManifest({schema:'orbit.gvm.version-manifest/1',component:'workspace',version:'1.0.0',repositoryId,branch:'main',commit:first,files:['feature.txt'],cards:[{code:'09909',revision:1}]});
  git(root,'tag','--annotate',firstTag,'--message',formalVersionTagMessage(firstManifest),first);
  writeFileSync(join(root,'feature.txt'),'version two\n');git(root,'add','feature.txt');
  const secondMessage=cardCommitMessage({cardId,cardCode:'CARD-09909',title:'Entrega da versão dois',revision:2,projectId,repositoryId,baseline:first});
  git(root,'commit','--quiet','-m',secondMessage.subject,'-m',secondMessage.body);
  const second=git(root,'rev-parse','HEAD'),secondTag=formalTagName('workspace','1.1.0');
  const secondManifest=createVersionManifest({schema:'orbit.gvm.version-manifest/1',component:'workspace',version:'1.1.0',repositoryId,branch:'main',commit:second,files:['feature.txt'],cards:[{code:'09909',revision:2}]});
  git(root,'tag','--annotate',secondTag,'--message',formalVersionTagMessage(secondManifest),second);
  assert.equal(git(root,'rev-parse',`${firstTag}^{}`),first);
  assert.equal(git(root,'rev-parse',`${secondTag}^{}`),second);
  assert.equal(git(root,'rev-list','--count','HEAD'), '3');
  assert.equal(git(root,'status','--porcelain'),'');
  assert.throws(()=>assertTagAvailable(firstTag,git(root,'tag','--list').split('\n')),/imutável/);
  assert.equal(verifyVersionManifest(firstManifest),true);assert.equal(verifyVersionManifest(secondManifest),true);
  assert.match(git(root,'for-each-ref','--format=%(contents)','refs/tags/'+secondTag),new RegExp(secondManifest.manifestSha256));
});
