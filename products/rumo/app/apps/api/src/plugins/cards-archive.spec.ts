import assert from "node:assert/strict";
import { test } from "node:test";
import { setCardArchivedWithCardsPlugin } from "./cards-archive";

test("Cards archive supports optional revision guards and rejects stale writes",async()=>{
  const calls:Array<{sql:string;args?:unknown[]}> = [];
  let available=true;
  const host={async query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string,args?:unknown[]){calls.push({sql,args});return (available?[{id:"card"}]:[]) as unknown as T[];}};
  assert.equal(await setCardArchivedWithCardsPlugin(host,"card",true,4),true);
  assert.match(calls[0].sql,/card_revision=\$2/);
  assert.deepEqual(calls[0].args,["card",4]);
  available=false;
  assert.equal(await setCardArchivedWithCardsPlugin(host,"card",false,4,{touchUpdatedAt:true}),false);
  assert.match(calls[1].sql,/archived_at IS NOT NULL/);
  assert.deepEqual(calls[1].args,["card",4]);
});

test("Cards restore without an expected revision remains idempotently guarded by archived state",async()=>{
  let query:string|undefined;
  const host={async query<T extends Record<string,unknown> = Record<string,unknown>>(sql:string){query=sql;return [{id:"card"}] as unknown as T[];}};
  assert.equal(await setCardArchivedWithCardsPlugin(host,"card",false),true);
  assert.match(query||"",/archived_at IS NOT NULL/);
  assert.doesNotMatch(query||"",/updated_at=now/);
});
