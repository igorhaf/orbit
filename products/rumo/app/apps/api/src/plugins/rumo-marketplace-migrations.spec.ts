import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const migration = (name: string) => readFileSync(join(__dirname, "../../sql/migrations", name), "utf8");
function assertBalancedSql(sql: string) {
  let depth = 0, quoted = false, lineComment = false;
  for (let index = 0; index < sql.length; index++) {
    const char = sql[index], next = sql[index + 1];
    if (lineComment) { if (char === "\n") lineComment = false; continue; }
    if (!quoted && char === "-" && next === "-") { lineComment = true; index++; continue; }
    if (char === "'") { if (quoted && next === "'") { index++; continue; } quoted = !quoted; continue; }
    if (quoted) continue;
    if (char === "(") depth++;
    if (char === ")") depth--;
    assert.ok(depth >= 0, "SQL parêntese de fechamento excedente.");
  }
  assert.equal(quoted, false, "SQL tem string não encerrada.");
  assert.equal(depth, 0, "SQL tem parênteses não balanceados.");
  assert.match(sql.trim(), /;$/);
}

test("Marketplace migrations 257–261 are ordered, additive, scoped and structurally balanced", () => {
  const baseline = migration("246_rumo_olx.sql");
  const ownerKey = migration("247_rumo_olx_operations.sql");
  const files = [
    "257_rumo_marketplace_card_links.sql", "258_rumo_marketplace_card_history.sql",
    "259_rumo_task_occurrence_ledger.sql", "260_rumo_marketplace_price_fields.sql",
    "261_rumo_marketplace_listing_history.sql",
  ];
  const sql = files.map(migration);
  assert.match(baseline, /UNIQUE\s*\(id,\s*owner_id\)/);
  assert.match(ownerKey, /rumo_sale_listings_id_owner_idx\s+ON\s+rumo_sale_listings\(id,\s*owner_id\)/);
  assert.match(sql[0], /FOREIGN KEY \(listing_id, owner_id\)[\s\S]+REFERENCES rumo_sale_listings\(id, owner_id\)/);
  assert.match(sql[0], /UNIQUE \(listing_id\)/);
  assert.match(sql[1], /state_transition/);
  assert.match(sql[1], /amount_cents integer CHECK \(amount_cents IS NULL OR amount_cents >= 0\)/);
  assert.match(sql[2], /PRIMARY KEY \(source_card_id, source_card_revision\)/);
  assert.match(sql[3], /minimum_price_cents integer CHECK/);
  assert.match(sql[3], /effective_price_cents integer CHECK/);
  assert.match(sql[4], /event_type IN \('state_transition','offer','negotiation_note','listing_updated'\)/);
  assert.match(sql[4], /DROP CONSTRAINT IF EXISTS rumo_marketplace_card_history_check/);
  assert.match(sql[4], /ADD CONSTRAINT rumo_marketplace_card_history_event_payload_check/);
  assert.match(sql[4], /event_type = 'state_transition'[\s\S]+event_type = 'offer'[\s\S]+event_type = 'negotiation_note'[\s\S]+event_type = 'listing_updated'/);
  assert.match(sql[4], /jsonb_typeof\(changes\) = 'object'/);
  for (const content of sql) {
    assert.doesNotMatch(content, /\b(?:DROP\s+TABLE|DROP\s+COLUMN|TRUNCATE|DELETE\s+FROM)\b/i);
    assertBalancedSql(content);
  }
});
