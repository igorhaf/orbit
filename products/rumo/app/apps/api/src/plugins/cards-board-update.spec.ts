import assert from "node:assert/strict";
import { test } from "node:test";
import { updateBoardWithCardsPlugin } from "./cards-board-update";

test("Cards board update persists only the normalized generic host fields",async()=>{
  let captured:{sql:string;args?:unknown[]}|undefined;
  const host={async query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]){captured={sql,args};return [{id:"board",title:"New"}] as unknown as T[];}};
  const row=await updateBoardWithCardsPlugin(host,{boardId:"board",title:"New",background:"blue",starred:true,workspaceId:null,favoritePosition:2,description:undefined});
  assert.deepEqual(row,{id:"board",title:"New"});
  assert.match(captured?.sql||"",/favorite_position=CASE WHEN \$6::boolean/);
  assert.deepEqual(captured?.args,["board","New","blue",true,null,true,2,false,null]);
});
