import assert from "node:assert/strict";
import { test } from "node:test";
import { createBoardWithCardsPlugin } from "./cards-board-create";

test("Cards board create persists generic board, owner membership and architecture reference",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];
  const tx={async query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]){
    calls.push({sql,args});
    return {rows:(sql.startsWith("INSERT INTO boards")?[{id:"board-1",title:"Board"}]:[]) as unknown as T[]};
  }};
  const board=await createBoardWithCardsPlugin(tx,{title:"Board",background:"blue",ownerId:"user-1",workspaceId:"workspace-1"});
  assert.equal(board.id,"board-1");
  assert.equal(calls.length,3);
  assert.match(calls[0].sql,/INSERT INTO boards\(title,background,owner_id,workspace_id\)/);
  assert.deepEqual(calls[0].args,["Board","blue","user-1","workspace-1"]);
  assert.deepEqual(calls[1].args,["board-1","user-1","owner"]);
  assert.match(calls[2].sql,/board_architecture_contracts/);
});

test("Cards board create carries a product environment only when the host supplies it",async()=>{
  const calls:{sql:string;args?:unknown[]}[]=[];
  const tx={async query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,values?:unknown[]){
    calls.push({sql,args:values});return {rows:(sql.startsWith("INSERT INTO boards")?[{id:"board-2"}]:[]) as unknown as T[]};
  }};
  await createBoardWithCardsPlugin(tx,{title:"Board",background:"blue",ownerId:"user-1",workspaceId:"workspace-1",projectEnvironmentId:"rumo"});
  assert.match(calls[0].sql,/project_environment_id/);
  assert.deepEqual(calls[0].args,["Board","blue","user-1","workspace-1","rumo"]);
});
