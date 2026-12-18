import assert from "node:assert/strict";
import { test } from "node:test";
import { createCards, type CardsCreateHost } from "./cards-crud";
import type { CardsHostTransaction } from "./cards-host.contract";

function fixture() {
  const calls:Array<{sql:string;args?:unknown[]}> = [];
  const labels:string[][]=[];const notices:unknown[][]=[];
  const host:CardsCreateHost={
    assertTextSafe(text){if(text.includes("secret"))throw new Error("unsafe")},
    async resolveListBoard(){return "board"},
    async classifyTitle(title){return title==="separator"?{kind:"separator",targetBoardId:null,linkUrl:null}:{kind:"normal",targetBoardId:null,linkUrl:null}},
    dueDateFromTitle(){return null},
    positionIndex(value,length){if(!Number.isInteger(value)||Number(value)<0||Number(value)>length)throw new Error("position");return Number(value)},
    async transaction<T>(operation:(client:CardsHostTransaction)=>Promise<T>){return operation({async query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]){calls.push({sql,args});if(sql.startsWith("SELECT id FROM cards"))return{rows:[{id:"existing"} as unknown as T]};if(sql.startsWith("INSERT INTO cards"))return{rows:[{id:`card-${calls.filter(item=>item.sql.startsWith("INSERT INTO cards")).length}`,title:String(args?.[1]),card_revision:1} as unknown as T]};return{rows:[] as T[]}}})},
    async applyDefaultLabels(_client,_board,ids){labels.push(ids)},
    async afterCreated(board,user,titles,cards,autorun){notices.push([board,user,titles,cards,autorun])},
  };
  return{host,calls,labels,notices};
}

test("Cards package owns atomic card insert/order/type persistence and delegates optional host contributions",async()=>{
 const {host,calls,labels,notices}=fixture();
 const created=await createCards(host,"list","actor",["Task","separator"],0,"business-management",{initialDescription:"Context",enqueueAutorun:false});
 assert.deepEqual(created.map(card=>card.id),["card-1","card-2"]);
 assert.deepEqual(calls.filter(item=>item.sql.startsWith("UPDATE cards" )).map(item=>item.args),[["card-1",0],["card-2",1],["existing",2]]);
 assert.equal(calls.filter(item=>item.sql.startsWith("INSERT INTO card_plugin_layouts")).length,1);
 assert.deepEqual(calls.find(item=>item.sql.startsWith("INSERT INTO cards"))?.args?.slice(0,3),["list","Task","Context"]);
 assert.deepEqual(labels,[["card-1","card-2"]]);
 assert.equal(notices[0][4],false);
});

test("Cards base rejects unsafe content before opening a transaction",async()=>{
 const {host,calls}=fixture();
 await assert.rejects(()=>createCards(host,"list","actor",["secret value"],undefined),/unsafe/);
 assert.equal(calls.length,0);
});
