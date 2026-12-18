import assert from "node:assert/strict";
import { test } from "node:test";
import { archiveAllCardsWithCardsPlugin,createMirrorCardWithCardsPlugin,deleteArchivedCardWithCardsPlugin,getArchivedListsWithCardsPlugin,moveAllCardsWithCardsPlugin,moveCardsWithCardsPlugin,setCardTemplateWithCardsPlugin,sortCardsWithCardsPlugin } from "./cards-card-mutation";

test("Cards move preserves authorization callback, cross-board data, and deterministic order",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];let authorized=false;let labelsCopied=false;
  const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});
    if(sql.startsWith("SELECT c.id,c.list_id"))return {rows:[{id:"card",list_id:"source-list",kind:"normal",board_id:"source-board"}]};
    if(sql.startsWith("SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL"))return {rows:[{id:"existing"}]};
    if(sql.startsWith("SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY"))return {rows:[]};
    return {rows:[]};
  }};
  const moved=await moveCardsWithCardsPlugin(tx,{ids:["card"],targetListId:"target-list",targetBoardId:"target-board",resolvePosition:count=>count,validateSourceLists:async rows=>{authorized=rows[0]?.board_id==="source-board";},copyLabels:async()=>{labelsCopied=true;}});
  assert.deepEqual(moved,{ids:["card"],board_id:"target-board"});assert.equal(authorized,true);assert.equal(labelsCopied,true);
  assert.ok(calls.some(call=>call.sql.startsWith("DELETE FROM card_assignees")));
  assert.ok(calls.some(call=>call.sql.startsWith("UPDATE notifications")));
  assert.ok(calls.some(call=>call.sql.startsWith("UPDATE cards SET position")));
});

test("Cards permanent delete cancels queued work and refuses active runs",async()=>{
  const calls:string[]=[];const tx={async query(sql:string){calls.push(sql);return {rows:sql.startsWith("SELECT EXISTS")?[{active:true}]:[]};}};
  assert.equal(await deleteArchivedCardWithCardsPlugin(tx,"card"),false);
  assert.equal(calls.some(sql=>sql.startsWith("DELETE FROM cards")),false);
  assert.ok(calls.some(sql=>sql.includes("status='queued'")));
});

test("Cards permanent delete removes an archived card when no execution is active",async()=>{
  let deleted=false;const tx={async query(sql:string){if(sql.startsWith("DELETE FROM cards"))deleted=true;return {rows:sql.startsWith("SELECT EXISTS")?[{active:false}]:[]};}};
  assert.equal(await deleteArchivedCardWithCardsPlugin(tx,"card"),true);assert.equal(deleted,true);
});

test("Cards move all reindexes from the destination tail in stable order",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});return {rows:[],rowCount:2};}};
  assert.equal(await moveAllCardsWithCardsPlugin(tx,"source","target"),2);
  assert.equal(calls[0].args?.[0],"target");assert.match(calls[1].sql,/row_number\(\) OVER \(ORDER BY position,created_at\)/);assert.deepEqual(calls[1].args,["source","target",0]);
});

test("Cards archive all affects only active cards and returns the affected count",async()=>{
  let query="";const host={async query(sql:string){query=sql;return {rowCount:3};}};
  assert.equal(await archiveAllCardsWithCardsPlugin(host,"list"),3);assert.match(query,/archived_at IS NULL/);
});

test("Cards archive list and template persistence share their generic SQL",async()=>{
  let query="";const host={async query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string){query=sql;return [{id:"list"}] as unknown as T[];},async one<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]){query=sql;return {id:"card",kind:args?.[1]} as unknown as T|null;}};
  assert.deepEqual(await getArchivedListsWithCardsPlugin(host,"board"),[{id:"list"}]);assert.match(query,/archived_at IS NOT NULL/);
  assert.equal((await setCardTemplateWithCardsPlugin(host,"card",true))?.kind,"template");assert.match(query,/UPDATE cards SET kind/);
});

test("Cards mirror creation inserts and reorders through the host transaction",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});if(sql.startsWith("SELECT id FROM cards"))return {rows:[{id:"existing"}]};if(sql.startsWith("INSERT INTO cards"))return {rows:[{id:"mirror"}]};return {rows:[]};}};
  const mirror=await createMirrorCardWithCardsPlugin(tx,{listId:"list",title:"Source",sourceCardId:"source",resolvePosition:()=>0});
  assert.equal(mirror.id,"mirror");assert.deepEqual(calls.find(call=>call.sql.startsWith("INSERT INTO cards"))?.args,["list","Source",1,"mirror","source"]);
  assert.ok(calls.some(call=>call.sql.startsWith("UPDATE cards SET position")));
});

test("Cards sort uses an allowlisted order and reindexes all active cards",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});return {rows:sql.startsWith("SELECT id FROM cards")?[{id:"one"},{id:"two"}]:[]};}};
  await sortCardsWithCardsPlugin(tx,"list","due");assert.match(calls[0].sql,/due_date ASC NULLS LAST/);assert.deepEqual(calls.slice(1).map(call=>call.args),[["one",0],["two",1]]);
});
