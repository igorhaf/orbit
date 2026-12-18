import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteSavedCardSearch, listSavedCardSearches, saveCardSearch, searchCards, searchCardsAdvanced } from "./cards-search";

function host() {
  const calls: Array<{ sql: string; args?: unknown[] }> = [];
  return {
    calls,
    async query(sql: string, args?: unknown[]): Promise<unknown[]> {
      calls.push({ sql, args });
      return [{ ok: true }];
    },
    async one(sql: string, args?: unknown[]): Promise<unknown | null> {
      calls.push({ sql, args });
      return { id: "saved" };
    },
    validateId(value: string) {
      if (!/^[0-9a-f-]{36}$/i.test(value)) throw new Error("ID inválido.");
      return value;
    },
    invalid(message: string, status = 400): never { throw Object.assign(new Error(message), { status }); },
  };
}

test("Cards package owns generic board/card search queries and preserves member scoping", async () => {
  const db = host();
  assert.deepEqual(await searchCards(db, "actor", "  agenda  "), {
    boards: [{ ok: true }], lists: [{ ok: true }], cards: [{ ok: true }],
  });
  assert.equal(db.calls.length, 3);
  for (const call of db.calls) {
    assert.match(call.sql, /authorized_board_members/);
    assert.equal(call.args?.[0], "actor");
    assert.equal(call.args?.[1], "%agenda%");
  }
});

test("Cards search filters validate IDs and interpolate only allowlisted sort expressions", async () => {
  const db = host();
  await searchCardsAdvanced(db, "actor", {
    q: "milk", board_id: "11111111-1111-4111-8111-111111111111", sort: "due; DROP TABLE cards",
    archived: "only", comments: "yes", checklist: "yes",
  });
  const call = db.calls[0];
  assert.match(call.sql, /ORDER BY c\.updated_at DESC LIMIT 100/);
  assert.match(call.sql, /c\.archived_at IS NOT NULL/);
  assert.match(call.sql, /EXISTS\(SELECT 1 FROM comments/);
  assert.match(call.sql, /EXISTS\(SELECT 1 FROM checklist_items/);
  assert.deepEqual(call.args, ["actor", "%milk%", "11111111-1111-4111-8111-111111111111"]);
  await assert.rejects(() => searchCardsAdvanced(db, "actor", { board_id: "invalid" }), /ID inválido/);
});

test("Cards package owns saved search CRUD and enforces user scope and payload bounds", async () => {
  const db = host();
  await listSavedCardSearches(db, "actor");
  await saveCardSearch(db, "actor", { name: "  Em atraso  ", query: { due: "overdue" } });
  await deleteSavedCardSearch(db, "actor", "11111111-1111-4111-8111-111111111111");
  assert.deepEqual(db.calls[0].args, ["actor"]);
  assert.deepEqual(db.calls[1].args, ["actor", "Em atraso", '{"due":"overdue"}']);
  assert.match(db.calls[2].sql, /WHERE id=\$1 AND user_id=\$2/);
  assert.deepEqual(db.calls[2].args, ["11111111-1111-4111-8111-111111111111", "actor"]);
  await assert.rejects(() => saveCardSearch(db, "actor", { name: "", query: {} }), /Nome inválido/);
});
