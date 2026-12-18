import assert from "node:assert/strict";
import { test } from "node:test";
import { copyCardContentWithCardsPlugin } from "./cards-copy-content";

test("Cards content copy preserves layout and copies ordered checklists and items",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];
  const tx={async query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]){
    calls.push({sql,args});
    if(sql.startsWith("SELECT id,title,position FROM checklists"))return {rows:[{id:"checklist"}] as unknown as T[]};
    if(sql.startsWith("INSERT INTO checklists"))return {rows:[{id:"copy-list"}] as unknown as T[]};
    return {rows:[] as T[]};
  }};
  await copyCardContentWithCardsPlugin(tx,"source-card","target-card");
  assert.match(calls[0].sql,/card_plugin_layouts/);
  assert.deepEqual(calls[0].args,["target-card","source-card"]);
  assert.ok(calls.some(call=>call.sql.startsWith("INSERT INTO checklist_items")));
});

test("Cards content copy can omit checklists when a host policy requires it",async()=>{
  const calls:string[]=[];
  const tx={async query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string){calls.push(sql);return {rows:[] as T[]};}};
  await copyCardContentWithCardsPlugin(tx,"source-card","target-card",false);
  assert.equal(calls.length,1);
  assert.match(calls[0],/card_plugin_layouts/);
});
