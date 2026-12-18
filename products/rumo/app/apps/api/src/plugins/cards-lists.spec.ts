import assert from "node:assert/strict";
import { test } from "node:test";
import { createListWithCardsPlugin, updateListWithCardsPlugin } from "./cards-lists";
import type { CardsHostTransaction } from "./cards-host.contract";

function fixture() {
  const calls: Array<{sql:string;args?:unknown[]}> = [];
  let transactionCount = 0;
  const host = {
    positionIndex(value:unknown,length:number) {
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > length) throw new Error("position");
      return value;
    },
    async transaction<T>(operation:(client:CardsHostTransaction)=>Promise<T>) {
      transactionCount++;
      return operation({async query<R extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]) {
        calls.push({sql,args});
        if (sql.startsWith("SELECT id FROM lists WHERE board_id")) return {rows:[{id:"first"},{id:"second"}] as unknown as R[]};
        if (sql.startsWith("SELECT parent_list_id")) return {rows:[{parent_list_id:null} as unknown as R]};
        if (sql.startsWith("INSERT INTO lists")) return {rows:[{id:"created",title:String(args?.[1])} as unknown as R]};
        if (sql.startsWith("UPDATE lists SET title")) return {rows:[{id:String(args?.[0]),title:args?.[1]??"old"} as unknown as R]};
        return {rows:[] as R[]};
      }});
    },
  };
  return {host,calls,get transactionCount(){return transactionCount;}};
}

test("Cards list creation inserts at the requested position and reindexes atomically",async()=>{
  const fx=fixture(),{host,calls}=fx;
  const list=await createListWithCardsPlugin(host,{boardId:"board",title:"Tasks",parentId:null,requestedPosition:1});
  assert.deepEqual(list,{id:"created",title:"Tasks"});
  assert.equal(fx.transactionCount,1);
  assert.deepEqual(calls.filter(call=>call.sql.startsWith("UPDATE lists SET position")).map(call=>call.args),[["first",0],["created",1],["second",2]]);
});

test("Cards list update persists generic fields and applies parent/position reorder in one transaction",async()=>{
  const fx=fixture(),{host,calls}=fx;
  const updated=await updateListWithCardsPlugin(host,{boardId:"board",id:"target",title:"New title",parentRequested:true,parentId:"parent",colorRequested:true,color:"blue",collapsed:true,requestedPosition:0});
  assert.deepEqual(updated,{id:"target",title:"New title"});
  assert.equal(fx.transactionCount,1);
  assert.deepEqual(calls.filter(call=>call.sql.startsWith("UPDATE lists SET position")).map(call=>call.args),[["target",0],["first",1],["second",2]]);
  assert.deepEqual(calls.find(call=>call.sql.startsWith("UPDATE lists SET title"))?.args,["target","New title",true,"parent",true,"blue",true]);
});
