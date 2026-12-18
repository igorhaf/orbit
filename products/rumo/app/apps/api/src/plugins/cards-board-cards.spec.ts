import assert from "node:assert/strict";
import { test } from "node:test";
import { getBoardCardsWithCardsPlugin } from "./cards-board-cards";

test("Cards board card projection preserves mirrors, Vault exclusion and deterministic ordering",async()=>{
  let captured:{sql:string;args?:unknown[]}|undefined;
  const host={async query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]){captured={sql,args};return [{id:"card"}] as unknown as T[];}};
  const rows=await getBoardCardsWithCardsPlugin(host,"board","user");
  assert.deepEqual(rows,[{id:"card"}]);
  assert.match(captured?.sql||"",/slot\.mirror_source_id AS source_card_id/);
  assert.match(captured?.sql||"",/NOT EXISTS\(SELECT 1 FROM vault_items vaulted/);
  assert.match(captured?.sql||"",/ORDER BY slot\.position,slot\.created_at/);
  assert.deepEqual(captured?.args,["board","user"]);
});
