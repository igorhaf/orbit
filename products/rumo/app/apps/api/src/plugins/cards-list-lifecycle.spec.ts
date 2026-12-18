import assert from "node:assert/strict";
import { test } from "node:test";
import { archiveListWithCardsPlugin,deleteListWithCardsPlugin,moveListWithCardsPlugin,restoreListWithCardsPlugin } from "./cards-list-lifecycle";

test("Cards list archive uses the common soft-delete operation",async()=>{
  let call:{sql:string;args?:unknown[]}|undefined;const host={async query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]){call={sql,args};return [] as T[];},async one<T extends Record<string,unknown>=Record<string,unknown>>():Promise<T|null>{return null;}};
  await archiveListWithCardsPlugin(host,"list");assert.equal(call?.sql,"UPDATE lists SET archived_at=now() WHERE id=$1");assert.deepEqual(call?.args,["list"]);
});

test("Cards list restore and permanent delete keep archive-state guards",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];const host={async query<T extends Record<string,unknown>=Record<string,unknown>>(){return [] as T[];},async one<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T|null>{calls.push({sql,args});return {id:"list"} as unknown as T;}};
  assert.equal((await restoreListWithCardsPlugin(host,"list","board"))?.id,"list");
  assert.equal((await deleteListWithCardsPlugin(host,"list"))?.id,"list");
  assert.match(calls[0].sql,/archived_at IS NOT NULL RETURNING/);assert.match(calls[1].sql,/archived_at IS NOT NULL RETURNING/);
});

test("Cards list move migrates board labels and notifications under the caller transaction",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];
  const tx={async query(sql:string,args?:unknown[]){calls.push({sql,args});
    if(sql.startsWith("SELECT title FROM lists"))return {rows:[{title:"Source list"}]};
    if(sql.startsWith("SELECT COALESCE(max(position)"))return {rows:[{next:2}]};
    if(sql.startsWith("SELECT id FROM cards"))return {rows:[{id:"card"}]};
    if(sql.startsWith("SELECT l.name,l.color"))return {rows:[{name:"Urgent",color:"red"}]};
    if(sql.startsWith("SELECT id FROM labels"))return {rows:[]};
    if(sql.startsWith("INSERT INTO labels"))return {rows:[{id:"label"}]};
    return {rows:[]};
  }};
  assert.equal(await moveListWithCardsPlugin(tx,"list","target"),"Source list");
  assert.ok(calls.some(call=>call.sql.startsWith("DELETE FROM card_labels")));
  assert.ok(calls.some(call=>call.sql.startsWith("UPDATE notifications")));
  assert.ok(calls.some(call=>call.sql.startsWith("UPDATE lists SET board_id")));
});

test("Cards list move leaves missing-list HTTP policy to the host",async()=>{
  const tx={async query(){return {rows:[] as Record<string,unknown>[]};}};
  assert.equal(await moveListWithCardsPlugin(tx,"missing-list","target-board"),null);
});
