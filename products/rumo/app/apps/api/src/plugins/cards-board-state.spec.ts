import assert from "node:assert/strict";
import { test } from "node:test";
import { setBoardClosedWithCardsPlugin } from "./cards-board-state";

test("Cards board state persists close/reopen without absorbing host permissions or events",async()=>{
  const calls:Array<{sql:string;args?:unknown[]}> = [];
  const host={async query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]){calls.push({sql,args});return [] as T[];}};
  await setBoardClosedWithCardsPlugin(host,"board",true);
  await setBoardClosedWithCardsPlugin(host,"board",false);
  assert.deepEqual(calls,[
    {sql:"UPDATE boards SET closed_at=now() WHERE id=$1",args:["board"]},
    {sql:"UPDATE boards SET closed_at=NULL WHERE id=$1",args:["board"]},
  ]);
});
