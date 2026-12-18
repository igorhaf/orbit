import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteBoardWithCardsPlugin } from "./cards-board-delete";

test("Cards board delete persists one board after the host policy permits it",async()=>{
  let captured:{sql:string;args?:unknown[]}|undefined;
  const host={async query(sql:string,args?:unknown[]){captured={sql,args};return [];}};
  await deleteBoardWithCardsPlugin(host,"board");
  assert.equal(captured?.sql,"DELETE FROM boards WHERE id=$1");
  assert.deepEqual(captured?.args,["board"]);
});
