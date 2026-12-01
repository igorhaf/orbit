import {HttpException,Inject,Injectable,OnModuleDestroy} from '@nestjs/common';
import {mkdir,symlink,readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {Db} from '../../db';
import {AccessService} from '../../access/access';
import {PluginRegistry} from '../../execution/registries';
import {ProjectRegistry} from '../../execution/project-registry';
import {prepareOrbitCodexHome} from '../../codex-home';
import {CodexTransport,type RpcMessage} from './transport';
import {orbitArchitecturePrompt,orbitContextRuntime} from '../../orbit-architecture';
import {redact} from '../../execution/security';
import {CardExecutionService} from '../../execution/execution.service';
import {WorkspaceRunInput,validateWorkspaceRunInput} from '../../execution/workspace-run-repository';
import {authorizeWorkspaceRun} from '../../execution/forge-run-service-client';
type Payload=Record<string,unknown>;
type Session={id:string;projectId:string;title:string;createdAt:string};
type HistoryTurn={id:string;status:string;items:Payload[]};
type Connection={
 rpc:CodexTransport;sequence:number;loaded:Set<string>;active:Map<string,string>;starting:Set<string>;
 touched:number;partials:Map<string,Map<string,string>>;history:Map<string,HistoryTurn[]>;home:string;writes:Promise<void>;
};
const sessionIdPattern=/^[a-zA-Z0-9_-]{1,200}$/;
function fail(message:string,status=400):never{throw new HttpException({message},status)}
@Injectable()
export class CodexIdeService implements OnModuleDestroy{
 private connections=new Map<string,Promise<Connection>>();
 private cleanup=setInterval(()=>{for(const [user,pending]of this.connections)void pending.then(c=>{if(!this.plugins.isEnabled('ai')||(Date.now()-c.touched>30*60_000&&!c.active.size)){c.rpc.close();this.connections.delete(user)}}).catch(()=>undefined)},5_000);
 constructor(@Inject(Db)private db:Db,@Inject(AccessService)private access:AccessService,@Inject(PluginRegistry)private plugins:PluginRegistry,@Inject(ProjectRegistry)private projects:ProjectRegistry,@Inject(CardExecutionService)private executions:CardExecutionService){this.cleanup.unref()}
 async onModuleDestroy(){clearInterval(this.cleanup);for(const pending of this.connections.values())try{(await pending).rpc.close()}catch{/* already closed */}}
 async sessions(user:string){const row=await this.db.one<{sessions:Record<string,Session>}>('SELECT preferences->\'forgePlanningSessions\' AS sessions FROM users WHERE id=$1',[user]);return Object.values(row?.sessions||{}).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))}
 async owner(user:string,id:string){const session=(await this.sessions(user)).find(s=>s.id===id);if(!session)fail('Conversa não encontrada.',404);await this.projects.get(session!.projectId,user);return session!}
 private async save(user:string,session:Session){await this.db.query(`UPDATE users SET preferences=jsonb_set(COALESCE(preferences,'{}'::jsonb),'{forgePlanningSessions}',COALESCE(preferences->'forgePlanningSessions','{}'::jsonb)||$2::jsonb) WHERE id=$1`,[user,JSON.stringify({[session.id]:session})])}
 private async connection(user:string):Promise<Connection>{let pending=this.connections.get(user);if(!pending){if(this.connections.size>=8)fail('Limite de painéis simultâneos atingido. Tente novamente mais tarde.',429);pending=this.connect(user);this.connections.set(user,pending);pending.catch(()=>this.connections.delete(user))}const c=await pending;if(c.rpc.isClosed){this.connections.delete(user);return this.connection(user)}c.touched=Date.now();return c}
 private async connect(user:string){
  const base=await prepareOrbitCodexHome(),home=join(base,'forge-planning',user);
  await mkdir(home,{recursive:true,mode:0o700});
  try{await symlink(join(base,'auth.json'),join(home,'auth.json'));}
  catch(error){if((error as NodeJS.ErrnoException).code!=='EEXIST')throw error;}

  const c:Connection={
   rpc:null as unknown as CodexTransport,sequence:0,loaded:new Set(),active:new Map(),starting:new Set(),
   touched:Date.now(),partials:new Map(),history:new Map(),home,writes:Promise.resolve(),
  };
  c.rpc=new CodexTransport(home,event=>this.recordEvent(c,event));
  try{await c.rpc.initialize();return c;}
  catch(error){c.rpc.close();throw error;}
 }

 private recordEvent(c:Connection,event:RpcMessage){
  if(event.id!==undefined){
   // Planning never grants an app-server request for approval or user input.
   c.rpc.send({id:event.id,error:{message:'Operação indisponível no planejamento.'}});
   return;
  }
  const {threadId,turnId,item,turn,itemId,delta}=event.params||{};
  if(typeof threadId!=='string'||!sessionIdPattern.test(threadId)||!c.loaded.has(threadId))return;
  let turns=c.history.get(threadId);
  if(!turns){turns=[];c.history.set(threadId,turns);}
  if(event.method==='item/agentMessage/delta'&&typeof itemId==='string'&&typeof delta==='string'){
   let partials=c.partials.get(threadId);
   if(!partials){partials=new Map();c.partials.set(threadId,partials);}
   partials.set(itemId,((partials.get(itemId)||'')+delta).slice(-300_000));
  }
  if((event.method==='turn/started'||event.method==='turn/completed')&&turn&&typeof turn==='object'){
   const detail=turn as HistoryTurn;
   if(event.method==='turn/started')c.active.set(threadId,detail.id);
   else {c.active.delete(threadId);c.partials.delete(threadId);}
   const previous=turns.find(entry=>entry.id===detail.id);
   if(previous)previous.status=detail.status;
   else turns.push({id:detail.id,status:detail.status,items:[]});
  }
  if(event.method==='item/completed'&&item&&typeof item==='object'){
   const detail=item as Payload;
   c.partials.get(threadId)?.delete(String(detail.id));
   const current=turns.find(entry=>entry.id===turnId);
   if(current&&['userMessage','agentMessage','plan'].includes(String(detail.type))){
    const index=current.items.findIndex(entry=>entry.id===detail.id);
    if(index<0)current.items.push(detail);
    else current.items[index]=detail;
   }
  }
  if(event.method==='turn/completed'||event.method==='item/completed'){
   const serialized=JSON.stringify(turns);
   const target=join(c.home,threadId+'.json');
   c.writes=c.writes.then(async()=>{
    await writeFile(target+'.tmp',serialized,{mode:0o600});
    await rename(target+'.tmp',target);
   }).catch(()=>undefined);
  }
  ++c.sequence;
 }

 private async load(user:string,id:string,c:Connection){
  if(!c.history.has(id)){
   try{c.history.set(id,JSON.parse(await readFile(join(c.home,id+'.json'),'utf8')) as HistoryTurn[]);}
   catch{c.history.set(id,[]);}
  }
  if(c.loaded.has(id))return;
  const session=await this.owner(user,id);
  const project=await this.projects.get(session.projectId,user);
  await c.rpc.call('thread/resume',{threadId:id,cwd:project.root,approvalPolicy:'never',sandbox:'read-only'});
  c.loaded.add(id);
 }

 async gateway(payload:Payload){
  const {actorId, projectId, operation, sessionId, text}=payload;
  if(operation==='plugin_catalog'){
   if(Object.keys(payload).some(key=>!['actorId','operation'].includes(key)))fail('Operação inválida.');
   const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
   if(typeof actorId!=='string'||!uuid.test(actorId))fail('Identidade inválida.');
   if(orbitContextRuntime!=='dev')fail('Catálogo disponível apenas pelo Forge.',403);
   await this.access.account(actorId);
   await this.access.require(actorId,'plugins.read');
   return {plugins:this.plugins.catalog().map(plugin=>({
    id:plugin.id,name:plugin.name,version:plugin.version,description:plugin.description,
    dependencies:plugin.dependencies||[],parentPlugin:plugin.parentPlugin||null,
   }))};
  }
  if(Object.keys(payload).some(key=>!['actorId','projectId','operation','sessionId','text','after','run','sourceRunId'].includes(key)))fail('Operação inválida.');
  const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  if(typeof actorId!=='string'||!uuid.test(actorId)||typeof projectId!=='string'||!uuid.test(projectId))fail('Identidade inválida.');
  if(orbitContextRuntime!=='dev'||!this.plugins.isEnabled('ai'))fail('Planejamento indisponível.',503);
  await this.access.account(actorId);
  if(operation==='run_enqueue'||operation==='run_read'||operation==='run_cancel'){
   const expected=operation==='run_enqueue'?['actorId','projectId','operation','run']:['actorId','projectId','operation','sourceRunId'];
   if(Object.keys(payload).some(key=>!expected.includes(key)))fail('Operação de execução inválida.');
   if(operation==='run_read')await this.access.require(actorId,'ai.read');else await this.access.require(actorId,'ai.write');
   await this.access.require(actorId,'projects.read');
   if(typeof projectId!=='string'||!uuid.test(projectId))fail('Projeto inválido.');
   const target=await this.mappedProject(projectId,actorId);
   if(operation==='run_enqueue'){
    let input:WorkspaceRunInput;try{input=validateWorkspaceRunInput(payload.run)}catch{fail('Snapshot de execução inválido.');}
    if(input!.actorId!==actorId||input!.sourceProjectId!==projectId)fail('Identidade da execução divergente.',403);
    await authorizeWorkspaceRun({operation:'authorize_run',actorId,sourceRunId:input!.sourceRunId,sourceCardId:input!.sourceCardId,sourceProjectId:input!.sourceProjectId,cardRevision:input!.cardRevision,contextManifestId:input!.contextManifestId,contextManifestHash:input!.contextManifestHash,promptHash:input!.promptHash,dispatchDigest:input!.dispatchDigest});
    return this.executions.acceptWorkspaceRun(input!,target);
   }
   if(typeof payload.sourceRunId!=='string'||!uuid.test(payload.sourceRunId))fail('Execução inválida.');
   const remote=operation==='run_read'?await this.executions.workspaceRunDetail(actorId,payload.sourceRunId,target):await this.executions.cancelWorkspaceRun(actorId,payload.sourceRunId,target);
   if(!remote)fail('Execução não encontrada.',404);
   return remote;
  }
  if(operation!=='read')await this.access.require(actorId,'ai.write');
  await this.access.require(actorId,'projects.read');
  const target=await this.mappedProject(projectId,actorId);
  if(operation==='create'){
   const result=await this.create(actorId,{projectId:target});
   return {...result,projectId};
  }
  if(typeof sessionId!=='string'||!sessionIdPattern.test(sessionId))fail('Conversa inválida.');
  if((await this.owner(actorId,sessionId)).projectId!==target)fail('Conversa fora do projeto.',403);
  if(operation==='turn'){
   if(typeof text!=='string'||!text.trim()||text.length>40_000)fail('Informe uma solicitação com até 40 mil caracteres.');
   await this.turn(actorId,sessionId,text);
   return {ok:true};
  }
  if(operation==='interrupt')return this.action(actorId,sessionId,{action:'interrupt'});
  if(operation==='read'){
   const result=await this.read(actorId,sessionId);
   return {thread:{id:sessionId,turns:result.thread.turns.map(turn=>({
    id:turn.id,status:turn.status,items:turn.items.flatMap((item):Payload[]=>{
     if(item.type==='agentMessage'||item.type==='plan')return [{id:item.id,type:item.type,text:typeof item.text==='string'?redact(item.text):''}];
     if(item.type==='userMessage'&&Array.isArray(item.content))return [{id:item.id,type:item.type,content:item.content.filter(part=>part?.type==='text').map(part=>({type:'text',text:redact(String(part.text||''))}))}];
     return [];
    }),
   }))},cursor:result.cursor,activeTurnId:result.activeTurnId,partials:result.partials.map(part=>({...part,text:redact(part.text)}))};
  }
  return fail('Operação inválida.');
 }
 private async mappedProject(projectId:string,actorId:string){
  const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  const configured=process.env.ORBIT_FORGE_CODEX_PROJECT_MAP;if(!configured)fail('Mapeamento indisponível.',503);
  let map:Record<string,unknown>;try{map=JSON.parse(configured)}catch{fail('Mapeamento inválido.',503)}
  const target=map&&Object.hasOwn(map,projectId)?map[projectId]:undefined;
  if(typeof target!=='string'||!uuid.test(target))fail('Projeto sem mapeamento.',403);
  await this.projects.get(target,actorId);return target;
 }
 private async create(user:string,body:{projectId:string}){
  if((await this.sessions(user)).length>=100)fail('Limite de 100 conversas atingido.');
  const project=await this.projects.get(body.projectId,user),c=await this.connection(user);
  const result=await c.rpc.call<{thread:{id:string}}>('thread/start',{
   cwd:project.root,approvalPolicy:'never',sandbox:'read-only',developerInstructions:orbitArchitecturePrompt,experimentalRawEvents:false,
  });
  if(!sessionIdPattern.test(result.thread.id))fail('Identificador de conversa inválido.',502);
  const session:Session={id:result.thread.id,projectId:project.id,title:'Nova conversa',createdAt:new Date().toISOString()};
  await this.save(user,session);
  c.loaded.add(session.id);
  return session;
 }

 private async read(user:string,id:string){
  const c=await this.connection(user);
  // A read never resumes an app-server thread. Persisted history is the fallback
  // for the display after the Forge process exits.
  if(!c.history.has(id)){
   try{c.history.set(id,JSON.parse(await readFile(join(c.home,id+'.json'),'utf8')) as HistoryTurn[]);}
   catch{c.history.set(id,[]);}
  }
  return {thread:{turns:c.history.get(id)||[]},cursor:c.sequence,activeTurnId:c.active.get(id)||null,
   partials:[...(c.partials.get(id)||new Map<string,string>())].map(([id,text])=>({id,text}))};
 }
 private async turn(user:string,id:string,text:string){
  const session=await this.owner(user,id),c=await this.connection(user);
  if(c.active.has(id)||c.starting.has(id))fail('Aguarde ou interrompa o planejamento atual.',409);
  c.starting.add(id);
  try{
   const project=await this.projects.get(session.projectId,user);
   await this.load(user,id,c);
   await c.rpc.call('turn/start',{
    threadId:id,input:[{type:'text',text:'MODO PLANEJAMENTO: analise e apresente um plano.\n'+text,text_elements:[]}],
    cwd:project.root,approvalPolicy:'never',sandboxPolicy:{type:'readOnly',networkAccess:false},
   });
  }finally{c.starting.delete(id);}
 }
 private async action(user:string,id:string,body:Payload){
  if(body.action!=='interrupt')fail('Ação indisponível.',403);
  const c=await this.connection(user),turnId=c.active.get(id);
  if(!turnId)return {ok:true};
  await c.rpc.call('turn/interrupt',{threadId:id,turnId});
  return {ok:true};
 }
}
