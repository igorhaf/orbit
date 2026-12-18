import assert from "node:assert/strict";
import { test } from "node:test";
import { getBoardWithCardsPlugin } from "./cards-board-get";

test("Cards board get reads shared metadata after host membership authorization",async()=>{
  let captured:{sql:string;args?:unknown[]}|undefined;
  const host={async one<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<T|null>{captured={sql,args};return {id:"board"} as unknown as T;}};
  const board=await getBoardWithCardsPlugin(host,"board","user",false);
  assert.equal(board?.id,"board");
  assert.match(captured?.sql||"",/b\.ai_default_model/);
  assert.match(captured?.sql||"",/board_media/);
  assert.doesNotMatch(captured?.sql||"",/project_environment_id/);
  assert.deepEqual(captured?.args,["board","user"]);
});

test("Cards board get adds the project environment only where the runtime supports it",async()=>{
  let sql="";const host={async one<T extends Record<string,unknown>=Record<string,unknown>>(statement:string):Promise<T|null>{sql=statement;return null;}};
  await getBoardWithCardsPlugin(host,"board","user",true);
  assert.match(sql,/b\.project_environment_id,pe\.name AS project_environment_name/);
  assert.match(sql,/LEFT JOIN project_environments pe ON pe\.id=b\.project_environment_id/);
});
