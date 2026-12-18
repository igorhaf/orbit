import assert from "node:assert/strict";
import { test } from "node:test";
import { copyBoardWithCardsPlugin } from "./cards-board-copy";

test("Cards board copy persists shared board metadata and relationships in the host transaction",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];
  const tx={async query(sql:string,args?:unknown[]){
    calls.push({sql,args});
    const rows=sql.startsWith("INSERT INTO boards")?[{id:"copy"}]:[];
    return {rows};
  }};
  const copy=await copyBoardWithCardsPlugin(tx,{boardId:"source",ownerId:"owner",title:"Copy",source:{title:"Source",background:"blue",description:null,workspace_id:"workspace"},copyCardContent:async()=>{}});
  assert.equal(copy.id,"copy");
  assert.match(calls[0].sql,/INSERT INTO boards\(title,background,description,owner_id,workspace_id\)/);
  assert.deepEqual(calls[0].args,["Copy","blue",null,"owner","workspace"]);
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO board_members")));
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO board_media")));
});

test("Cards board copy preserves a source project environment",async()=>{
  let first:{sql:string;args?:unknown[]}|undefined;
  const tx={async query(sql:string,args?:unknown[]){if(!first)first={sql,args};return {rows:sql.startsWith("INSERT INTO boards")?[{id:"copy"}]:[]};}};
  await copyBoardWithCardsPlugin(tx,{boardId:"source",ownerId:"owner",title:"Copy",source:{title:"Source",background:"blue",description:null,workspace_id:"workspace",project_environment_id:"rumo"},copyCardContent:async()=>{}});
  assert.match(first?.sql||"",/project_environment_id/);
  assert.deepEqual(first?.args,["Copy","blue",null,"owner","workspace","rumo"]);
});

test("Cards board copy duplicates active lists/cards, resets completion, maps labels and invokes card-content adapter",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];let contentCopied=false;
  const tx={async query(sql:string,args?:unknown[]){
    calls.push({sql,args});
    if(sql.startsWith("INSERT INTO boards"))return {rows:[{id:"board-copy"}]};
    if(sql.startsWith("SELECT id,name,color FROM labels"))return {rows:[{id:"label-old",name:"Urgent",color:"red"}]};
    if(sql.startsWith("INSERT INTO labels"))return {rows:[{id:"label-new"}]};
    if(sql.startsWith("SELECT id,title,position,color,collapsed FROM lists"))return {rows:[{id:"list-old",title:"To do",position:0,color:"blue",collapsed:false}]};
    if(sql.startsWith("INSERT INTO lists"))return {rows:[{id:"list-new"}]};
    if(sql.startsWith("SELECT * FROM cards"))return {rows:[{id:"card-old",title:"Task",description:"desc",position:0,start_date:null,due_date:null,reminder_minutes:null,recurrence:null,kind:"task",target_board_id:null,link_url:null,mirror_source_id:null,mirror_expanded:false}]};
    if(sql.startsWith("INSERT INTO cards"))return {rows:[{id:"card-new"}]};
    if(sql.startsWith("SELECT label_id FROM card_labels"))return {rows:[{label_id:"label-old"}]};
    return {rows:[]};
  }};
  await copyBoardWithCardsPlugin(tx,{boardId:"board-source",ownerId:"owner",title:"Copy",source:{title:"Source",background:"blue",description:null,workspace_id:"workspace"},copyCardContent:async(from,to)=>{contentCopied=from==="card-old"&&to==="card-new";}});
  assert.equal(contentCopied,true);
  const cardInsert=calls.find(call=>call.sql.startsWith("INSERT INTO cards"));
  assert.equal(cardInsert?.args?.[8],false);
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO card_labels")&&call.args?.[1]==="label-new"));
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO card_assignees")));
});
