import assert from "node:assert/strict";
import {test} from "node:test";
import {HttpException} from "@nestjs/common";
import {RumoTaskCardsService} from "./rumo-task-cards";

const card="11111111-1111-4111-8111-111111111111";

function fixture(){
 let status="open";let occurrence:{generated_card_id:string|null;next_due_at:Date|null}|null=null;let created=0;
 const calls:string[]=[];
 const task={id:card,card_revision:7,list_id:"list",board_id:"board",title:"Lavar louça",description:"",due_date:new Date("2099-01-01T10:00:00.000Z"),start_date:null,reminder_minutes:30,recurrence:"daily",task_status:status,card_type_id:"rumo-task",position:0};
 const client={query:async(sql:string,args:unknown[]=[])=>{
   calls.push(sql);
   if(sql.includes("FOR UPDATE OF c"))return{rows:[{...task,task_status:status}]};
   if(sql.includes("FROM rumo_task_occurrences WHERE"))return{rows:occurrence?[occurrence]:[]};
   if(sql.includes("UPDATE card_plugin_layouts")){status="completed";return{rows:[]};}
   if(sql.includes("INSERT INTO cards(")){created++;return{rows:[{id:`generated-${created}`}]};}
   if(sql.includes("FROM checklists WHERE card_id"))return{rows:[]};
   if(sql.includes("INSERT INTO rumo_task_occurrences")){occurrence={generated_card_id:String(args[3]),next_due_at:args[2] as Date};return{rows:[]};}
   return{rows:[]};
 }};
 const db={one:async()=>({...task,task_status:status})};
 const recorded:string[]=[];const host={resolveCardBoard:async()=>"board",boardPermission:async()=>true,transaction:async(operation:(tx:typeof client)=>Promise<unknown>)=>{await client.query("BEGIN");const result=await operation(client);await client.query("COMMIT");return result},boardChanged(){},record:async(_actor:string,_board:string,_card:string,_kind:string,action:string)=>{recorded.push(action)}};
 const service=new RumoTaskCardsService(db as never,host as never);
 return{service,calls,recorded,created:()=>created};
}

test("completing a recurring task creates one owner-scoped next occurrence and resets custom task status",async()=>{
 const{service,calls,recorded,created}=fixture();
 const result=await service.complete(card,"owner",{expected_card_revision:7});
 assert.equal(result.status,"completed");assert.equal(result.next_card_id,"generated-1");
 assert.equal(new Date(result.next_due_at!).toISOString(),"2099-01-02T10:00:00.000Z");
 assert.ok(calls.some(sql=>sql.includes("jsonb_set(data,'{rumo-tasks-cards,status}','\"completed\"'")));
 assert.ok(calls.some(sql=>sql.includes("jsonb_set(data,'{rumo-tasks-cards,status}','\"open\"'")));
 assert.equal(calls.some(sql=>sql.includes("INSERT INTO card_assignees")),true);
 assert.equal(calls.some(sql=>sql.includes("INSERT INTO card_labels")),true);
 assert.equal(calls.some(sql=>sql.includes("INSERT INTO rumo_task_occurrences")),true);
 assert.deepEqual(recorded,["concluiu uma tarefa","criou a próxima ocorrência da tarefa"]);
 assert.equal(created(),1);
 const retry=await service.complete(card,"owner",{expected_card_revision:7});
 assert.equal(retry.idempotent,true);assert.equal(retry.next_card_id,"generated-1");assert.equal(created(),1);
});

test("task completion rejects stale revisions and unknown cards",async()=>{
 const{service}=fixture();
 await assert.rejects(()=>service.complete(card,"owner",{expected_card_revision:6}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===409);
 await assert.rejects(()=>service.complete("invalid","owner",{expected_card_revision:7}),(error:unknown)=>error instanceof HttpException&&error.getStatus()===400);
});

test("assistant task query reads a bounded pending-task set and filters inaccessible boards",async()=>{
 const boardChecks:Array<[string,string,string]>=[];
 const rows=[
  {id:"task-1",card_revision:1,list_id:"l1",board_id:"allowed",title:"Preparar reunião",description:"private",due_date:new Date("2026-12-17T12:00:00.000Z"),start_date:null,reminder_minutes:null,recurrence:null,task_status:"open",card_type_id:"rumo-task",position:1},
  {id:"task-2",card_revision:1,list_id:"l2",board_id:"denied",title:"Oculta",description:"private",due_date:new Date("2026-12-17T12:00:00.000Z"),start_date:null,reminder_minutes:null,recurrence:null,task_status:"open",card_type_id:"rumo-task",position:2},
 ];
 const db={query:async(sql:string,args:unknown[])=>{assert.match(sql,/LIMIT 100/);assert.equal(args.length,2);assert.match(sql,/card_type_id='rumo-task'/);return rows}};
 const host={boardPermission:async(board:string,_owner:string,permission:string)=>{boardChecks.push([board,_owner,permission]);return board==="allowed"}};
 const service=new RumoTaskCardsService(db as never,host as never);
 const result=await service.listForAssistant("owner","Quais tarefas tenho amanhã?");
 assert.equal(result.period,"amanhã");
 assert.deepEqual(result.tasks.map(task=>task.id),["task-1"]);
 assert.deepEqual(boardChecks,[['allowed','owner','boards.read'],['denied','owner','boards.read']]);
});
