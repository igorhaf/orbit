import assert from "node:assert/strict";
import { test } from "node:test";
import { HttpException } from "@nestjs/common";
import { assistantFailureMessage, promptAssistantActivityTitle, RumoAssistantService } from "./rumo-assistant";
import { resolveAssistantModel } from "./rumo-assistant-model";

const conversationId="11111111-1111-4111-8111-111111111111";

test("assistant activity title identifies a single message for exact token attribution",()=>{
  const first=promptAssistantActivityTitle(conversationId,"message-1");
  const second=promptAssistantActivityTitle(conversationId,"message-2");
  assert.notEqual(first,second);
  assert.match(first,/message-1$/);
});

test("assistant preserves sanitized provider failures without mislabeling them as permission denials",()=>{
  assert.equal(assistantFailureMessage(new HttpException("O Codex local não está autenticado. Execute codex login no servidor.",502)),"A autenticação Codex do runtime Rumo não está disponível.");
  assert.equal(assistantFailureMessage(new HttpException({message:"Calendário não autorizado."},403)),"Calendário não autorizado.");
  assert.equal(assistantFailureMessage(new Error("private provider detail")),"Não foi possível consultar os módulos ou gerar a resposta. Tente novamente.");
});

test("assistant model router uses only models and efforts from the live provider catalog",()=>{
  const catalog=[
    {id:"gpt-6.2-sol",name:"Sol",version:"GPT-6.2",reasoningEfforts:["medium","high"],defaultReasoningEffort:"medium",isDefault:true},
    {id:"gpt-6-luna",name:"Luna",version:"GPT-6",reasoningEfforts:["low","high"],defaultReasoningEffort:"high",isDefault:false},
  ];
  assert.deepEqual(resolveAssistantModel(catalog),{model:"gpt-6-luna",effort:"low",source:"preferred"});
  assert.deepEqual(resolveAssistantModel(catalog.slice(0,1)),{model:"gpt-6.2-sol",effort:"medium",source:"provider_default"});
  assert.throws(()=>resolveAssistantModel([]),/modelos utilizáveis/);
});

function serviceFixture(overrides:{one?:(sql:string,args:unknown[])=>Promise<unknown>;query?:(sql:string,args:unknown[])=>Promise<unknown[]>}={}){
  const dbCalls:Array<{sql:string;args:unknown[]}>=[];
  const db={
    one:async<T>(sql:string,args:unknown[]=[])=>{dbCalls.push({sql,args});const value=await overrides.one?.(sql,args);return (value??null) as T|null},
    query:async<T>(sql:string,args:unknown[]=[])=>{dbCalls.push({sql,args});return (await overrides.query?.(sql,args)||[]) as T[]},
  };
  const registry={isEnabled:()=>true,list:()=>[]};
  const access={isProfileSimulation:()=>false,require:async()=>undefined,has:async()=>true,effective:async()=>['*']};
  const instance=new RumoAssistantService(db as never,registry as never,access as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never);
  return{instance,dbCalls};
}

test('agent catalog discovers tools and effective permissions once across all domains',async()=>{
  let catalogReads=0,permissionReads=0,individualChecks=0;
  const tool=(id:string,permission:string)=>({id,name:id,description:'Consulta autorizada',keywords:['consulta'],readOnly:true as const,permissions:[permission],inputSchema:{type:'object'},execute:async()=>({})});
  const plugins={isEnabled:()=>true,list:()=>{catalogReads++;return [
    {id:'rumo-tasks-cards',capabilities:[{permissions:['plugin.rumo-tasks-cards.read']}],assistantTools:[tool('tasks','plugin.rumo-tasks-cards.read')]},
    {id:'rumo-nutrition',capabilities:[{permissions:['plugin.rumo-nutrition.read']}],assistantTools:[tool('nutrition','plugin.rumo-nutrition.read')]},
  ];}};
  const access={isProfileSimulation:()=>false,require:async()=>undefined,has:async()=>{individualChecks++;return false;},effective:async()=>{permissionReads++;return ['plugin.rumo-tasks-cards.read'];}};
  const ai={models:async()=>[]};
  const instance=new RumoAssistantService({} as never,plugins as never,access as never,ai as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never);
  const result=await instance.agents('actor');
  assert.equal(catalogReads,1);assert.equal(permissionReads,1);assert.equal(individualChecks,0);
  assert.deepEqual(result.tools.map(item=>[item.id,item.kind]),[['rumo-tasks-cards.tasks','general']]);
});

test("general assistant turn discovers an authorized read tool, enforces Luna Low and persists provider usage",async()=>{
  const dbCalls:Array<{sql:string;args:unknown[]}>=[];
  let messageWrites=0,toolOwner="";
  const requiredPermissions:string[]=[];
  const db={
    one:async<T>(sql:string,args:unknown[]=[])=>{
      dbCalls.push({sql,args});
      if(sql.includes("INSERT INTO prompt_conversations"))return{id:conversationId} as T;
      if(sql.includes("UPDATE prompt_messages SET status"))return {id:args[0]} as T;
      if(sql.includes("INSERT INTO prompt_messages"))return{id:messageWrites++===0?"user-message":"assistant-message",created_at:new Date("2026-12-17T12:00:00Z")} as T;
      if(sql.includes("ai_activity_events"))return{provider_input_tokens:12,provider_output_tokens:5} as T;
      if(sql.includes("FROM prompt_conversations"))return{id:conversationId,agent_id:"general",title:"Conversa",created_at:new Date(),updated_at:new Date()} as T;
      return null;
    },
    query:async<T>(sql:string,args:unknown[]=[])=>{dbCalls.push({sql,args});return[] as T[]},
  };
  const taskTool={id:"pending-tasks",name:"Tarefas pendentes",domain:"tasks",description:"Consulta tarefas em aberto.",keywords:["tarefas","pendentes","semana"],permissions:["plugin.rumo-tasks-cards.read"],readOnly:true as const,inputSchema:{type:"object",properties:{question:{type:"string"}},required:["question"],additionalProperties:false},async execute(_input:Record<string,unknown>,context:{userId:string}){toolOwner=context.userId;return{tasks:[]}}};
  const plugins={isEnabled:()=>true,list:()=>[{id:"rumo-tasks-cards",capabilities:[{permissions:["plugin.rumo-tasks-cards.read"]}],assistantTools:[taskTool]}]};
  const access={isProfileSimulation:()=>false,require:async(_owner:string,permission:string)=>{requiredPermissions.push(permission)},has:async()=>true,effective:async()=>['*']};
  const aiCalls:unknown[][]=[];
  const ai={models:async()=>[{id:"gpt-6-luna",name:"Luna",version:"GPT-6",reasoningEfforts:["low"],defaultReasoningEffort:"low",isDefault:true}],complete:async(...args:unknown[])=>{aiCalls.push(args);return"Você não tem tarefas pendentes nesta semana."}};
  const instance=new RumoAssistantService(db as never,plugins as never,access as never,ai as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never);
  const result=await instance.send("root-owner",{message:"Quais tarefas pendentes tenho esta semana?"});
  assert.equal(toolOwner,"root-owner");
  assert.ok(requiredPermissions.includes("plugin.rumo-assistant.write"));
  assert.ok(requiredPermissions.includes("plugin.rumo-tasks-cards.read"));
  assert.equal(aiCalls.length,1);
  assert.equal(aiCalls[0][1],"gpt-6-luna");
  assert.equal(aiCalls[0][2],"low");
  const activity=aiCalls[0][3] as {title:string;kind:string};
  assert.equal(activity.kind,"assistant");
  assert.match(activity.title,/assistant-message$/);
  assert.ok("provider_input_tokens" in result.assistant_message);
  assert.ok("provider_output_tokens" in result.assistant_message);
  assert.equal(result.assistant_message.provider_input_tokens,12);
  assert.equal(result.assistant_message.provider_output_tokens,5);
  const finish=dbCalls.find(call=>call.sql.includes("UPDATE prompt_messages SET status"));
  assert.ok(finish);
  assert.equal(finish.args[0],"assistant-message");
  assert.equal(finish.args[6],12);
  assert.equal(finish.args[7],5);
});

test("conversation lookup is owner-scoped and does not reveal whether another owner's ID exists",async()=>{
  const{instance,dbCalls}=serviceFixture({one:async()=>null});
  await assert.rejects(()=>instance.conversation("other-owner",conversationId),(error:unknown)=>error instanceof HttpException&&error.getStatus()===404);
  assert.equal(dbCalls.length,1);
  assert.match(dbCalls[0].sql,/WHERE id=\$1 AND owner_id=\$2/);
  assert.deepEqual(dbCalls[0].args,[conversationId,"other-owner"]);
});

test("sending to another owner's conversation returns 404 before reading history or persisting messages",async()=>{
  const{instance,dbCalls}=serviceFixture({one:async()=>null});
  await assert.rejects(()=>instance.send("other-owner",{conversationId,message:"Consulte minhas tarefas"}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===404);
  assert.equal(dbCalls.length,1);
  assert.match(dbCalls[0].sql,/WHERE id=\$1 AND owner_id=\$2/);
  assert.deepEqual(dbCalls[0].args,[conversationId,"other-owner"]);
});

test("Rumo assistant rejects action/tool payloads and supports only a user message",async()=>{
  const{instance,dbCalls}=serviceFixture();
  await assert.rejects(()=>instance.send("owner-1",{message:"Consulte tarefas",toolId:"cards.create",action:"write"}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===400);
  assert.equal(dbCalls.length,0);
});

test("profile simulation is rejected before conversation data is queried",async()=>{
  let reads=0;
  const simulated=new RumoAssistantService({one:async()=>{reads++;return null},query:async()=>{reads++;return []}} as never,{isEnabled:()=>true,list:()=>[]} as never,{isProfileSimulation:()=>true,require:async()=>undefined} as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never,{} as never);
  await assert.rejects(()=>simulated.conversations("actor-1"),(error:unknown)=>error instanceof HttpException&&error.getStatus()===403);
  assert.equal(reads,0);
});

test("general assistant history works on the base schema before specialized-agent migrations",async()=>{
  const{instance,dbCalls}=serviceFixture({query:async()=>[]});
  assert.deepEqual(await instance.conversations("owner-1"),[]);
  const listing=dbCalls.find(call=>call.sql.includes("FROM prompt_conversations c"));
  assert.ok(listing);
  assert.match(listing.sql,/COALESCE\(to_jsonb\(c\)->>'agent_id','general'\) AS agent_id/);
  assert.doesNotMatch(listing.sql,/c\.agent_id/);
});

test("conversation detail returns the latest bounded messages in chronological order",async()=>{
  const newestFirst=[
    {id:"message-3",role:"assistant",status:"success",content:"resposta recente",created_at:new Date("2026-12-17T12:00:00Z")},
    {id:"message-2",role:"user",status:"success",content:"pergunta recente",created_at:new Date("2026-12-17T11:59:00Z")},
    {id:"message-1",role:"assistant",status:"success",content:"resposta anterior",created_at:new Date("2026-12-16T12:00:00Z")},
  ];
  const{instance,dbCalls}=serviceFixture({one:async(sql)=>sql.includes("FROM prompt_conversations WHERE id=")?{id:conversationId,title:"Conversa",agent_id:"general",created_at:new Date(),updated_at:new Date()}:null,query:async(sql)=>sql.includes("FROM prompt_messages")?newestFirst:[]});
  const detail=await instance.conversation("owner-1",conversationId);
  assert.ok(detail);
  const messageQuery=dbCalls.find(call=>call.sql.includes("FROM prompt_messages"))!;
  assert.match(messageQuery.sql,/ORDER BY created_at DESC,id DESC LIMIT \$3/);
  assert.deepEqual(detail.messages.map(message=>message.id),["message-1","message-2","message-3"]);
});

test("specialized agents fail closed before persistence until their migrations are recorded",async()=>{
  const{instance,dbCalls}=serviceFixture({one:async(sql)=>sql.includes("schema_migrations")?{agentColumn:false,nutrition:false,finance:false}:null});
  await assert.rejects(()=>instance.send("owner-1",{message:"Consulte minha alimentação",agentId:"nutrition"}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===409);
  assert.equal(dbCalls.length,1);
  assert.match(dbCalls[0].sql,/schema_migrations/);
  assert.equal(dbCalls.some(call=>call.sql.includes("INSERT INTO prompt_conversations")),false);
});
