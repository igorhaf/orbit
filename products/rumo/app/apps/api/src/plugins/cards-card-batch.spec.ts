import assert from "node:assert/strict";
import { test } from "node:test";
import { copyCardsWithCardsPlugin,mergeCardsWithCardsPlugin,undoCardMergeWithCardsPlugin } from "./cards-card-batch";

test("Cards batch copy retains host access, optional content flags and deterministic insertion",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];let authorized=false;let contentCopied=false;let labelsCopied=false;
  const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});
    if(sql.startsWith("SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY"))return {rows:[{id:"existing"}]};
    if(sql.startsWith("SELECT c.*,l.board_id FROM cards"))return {rows:[{id:"source",list_id:"source-list",kind:"normal",title:"Task",description:"Description",position:2,start_date:"date",due_date:"due",reminder_minutes:5,recurrence:"daily",target_board_id:null,link_url:null}]};
    if(sql.startsWith("INSERT INTO cards"))return {rows:[{id:"copy"}]};
    return {rows:[],rowCount:0};
  }};
  const result=await copyCardsWithCardsPlugin(tx,{ids:["source"],targetListId:"target-list",targetBoardId:"target-board",include:{description:false,dates:false,checklists:false,labels:true,members:true,comments:true},resolvePosition:count=>count,authorizeSourceList:async listId=>{authorized=listId==="source-list";},copyCardContent:async(_source,_target,checklists)=>{contentCopied=!checklists;},copyLabels:async()=>{labelsCopied=true;}});
  assert.deepEqual(result,{ok:true,ids:["copy"]});assert.equal(authorized,true);assert.equal(contentCopied,true);assert.equal(labelsCopied,true);
  const insert=calls.find(call=>call.sql.startsWith("INSERT INTO cards"));assert.equal(insert?.args?.[2],"");assert.equal(insert?.args?.[4],null);assert.equal(insert?.args?.[8],false);
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO comments")));
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO card_assignees")));
});

test("Cards batch copy reports missing source cards for the host to translate",async()=>{
  const tx={async query(sql:string){return {rows:sql.startsWith("SELECT id FROM cards")?[{id:"current"}]:[]};}};
  const result=await copyCardsWithCardsPlugin(tx,{ids:["missing"],targetListId:"target",targetBoardId:"board",include:{},resolvePosition:count=>count,authorizeSourceList:async()=>{},copyCardContent:async()=>{},copyLabels:async()=>{}});
  assert.deepEqual(result,{ok:false,reason:"missing-source"});
});

test("Cards merge creates one combined description, archives sources and writes its ledger",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];let copied=false;let labels=false;
  const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});if(sql.startsWith("INSERT INTO cards("))return {rows:[{id:"merged"}]};if(sql.startsWith("INSERT INTO card_merges"))return {rows:[{id:"merge"}]};return {rows:[]};}};
  const result=await mergeCardsWithCardsPlugin(tx,{userId:"user",targetListId:"list",targetBoardId:"board",ids:["one","two"],sources:[{id:"one",title:"One",description:"A"},{id:"two",title:"Two",description:null}],title:"Combined",copyCardContent:async()=>{copied=true;},copyLabels:async()=>{labels=true;}});
  assert.deepEqual(result,{id:"merge",card_id:"merged"});assert.equal(copied,true);assert.equal(labels,true);
  assert.deepEqual(calls[0].args,["list","Combined","## One\nA\n\n## Two\n"]);
  assert.ok(calls.some(call=>call.sql.startsWith("UPDATE cards SET archived_at")));
});

test("Cards merge undo restores sources and removes merged card and ledger timestamp",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});return {rows:[]};}};
  await undoCardMergeWithCardsPlugin(tx,{mergeId:"merge",mergedCardId:"merged",sourceIds:["one","two"]});
  assert.equal(calls.length,3);assert.deepEqual(calls[0].args,[["one","two"]]);
  assert.ok(calls[1].sql.startsWith("DELETE FROM cards"));assert.ok(calls[2].sql.startsWith("UPDATE card_merges"));
});
