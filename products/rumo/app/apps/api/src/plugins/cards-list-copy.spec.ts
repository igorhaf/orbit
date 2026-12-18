import assert from "node:assert/strict";
import { test } from "node:test";
import { copyListWithCardsPlugin } from "./cards-list-copy";

test("Cards list copy copies active cards, resets completion and preserves labels/content adapter",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];let contentCopied=false;
  const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});
    if(sql.startsWith("SELECT * FROM lists"))return {rows:[{id:"source-list",title:"Source list",color:"blue",collapsed:false}]};
    if(sql.startsWith("SELECT count(*)"))return {rows:[{count:1}]};
    if(sql.startsWith("INSERT INTO lists"))return {rows:[{id:"copy-list"}]};
    if(sql.startsWith("SELECT * FROM cards"))return {rows:[{id:"source-card",title:"Task",description:"details",position:0,start_date:null,due_date:null,reminder_minutes:null,recurrence:null,kind:"normal",target_board_id:null,link_url:null,mirror_source_id:null,mirror_expanded:false}]};
    if(sql.startsWith("INSERT INTO cards"))return {rows:[{id:"copy-card"}]};
    if(sql.startsWith("SELECT l.name,l.color"))return {rows:[{name:"Urgent",color:"red"}]};
    if(sql.startsWith("SELECT id FROM labels"))return {rows:[]};
    if(sql.startsWith("INSERT INTO labels"))return {rows:[{id:"copy-label"}]};
    return {rows:[]};
  }};
  const result=await copyListWithCardsPlugin(tx,{listId:"source-list",targetBoardId:"board",title:"Copy",resolvePosition:count=>count,copyCardContent:async(source,target)=>{contentCopied=source==="source-card"&&target==="copy-card";}});
  assert.equal(result?.sourceTitle,"Source list");assert.equal(contentCopied,true);
  const cardInsert=calls.find(call=>call.sql.startsWith("INSERT INTO cards"));assert.equal(cardInsert?.args?.[8],false);
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO card_labels")&&call.args?.[1]==="copy-label"));
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO card_assignees")));
});

test("Cards list copy reports a missing source to the host for its domain error",async()=>{
  const tx={async query(){return {rows:[] as Record<string,unknown>[]};}};
  assert.equal(await copyListWithCardsPlugin(tx,{listId:"missing",targetBoardId:"board",title:"Copy",resolvePosition:count=>count,copyCardContent:async()=>{}}),null);
});
