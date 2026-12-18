import assert from "node:assert/strict";
import { test } from "node:test";
import { listBoardsWithCardsPlugin } from "./cards-board-list";

test("Cards board list applies shared card counts and membership while preserving host access extension",async()=>{
  let captured:{sql:string;args?:unknown[]}|undefined;
  const host={async query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]){captured={sql,args};return [{id:"board"}] as unknown as T[];}};
  const rows=await listBoardsWithCardsPlugin(host,"user","active",false);
  assert.deepEqual(rows,[{id:"board"}]);
  assert.match(captured?.sql||"",/authorized_board_members/);
  assert.match(captured?.sql||"",/card_stats/);
  assert.doesNotMatch(captured?.sql||"",/project_environment_id/);
  assert.deepEqual(captured?.args,["user","active"]);
});

test("Cards board list includes the project environment projection only for hosts that use it",async()=>{
  let sql="";
  const host={async query<T extends Record<string,unknown>=Record<string,unknown>>(statement:string){sql=statement;return [] as T[];}};
  await listBoardsWithCardsPlugin(host,"user","closed",true);
  assert.match(sql,/b\.project_environment_id,pe\.name AS project_environment_name/);
  assert.match(sql,/LEFT JOIN project_environments pe ON pe\.id=b\.project_environment_id/);
});
