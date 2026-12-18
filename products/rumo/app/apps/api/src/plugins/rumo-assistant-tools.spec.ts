import assert from "node:assert/strict";
import { test } from "node:test";
import { rumoAssistantPlugin } from "./rumo-assistant.plugin";
import { rumoOlxPlugin } from "./rumo-olx/rumo-olx.plugin";

test("calendar assistant tool delegates to selected calendar sources and returns event fields only", async () => {
  let owner = "", start = "", end = "";
  const tool = rumoAssistantPlugin.assistantTools.find(item => item.id === "calendar-events")!;
  const result = await tool.execute({ question: "Quais compromissos tenho amanhã?" }, {
    userId: "owner-1",
    services: {
      resolvePeriod: (question: string) => { assert.equal(question, "Quais compromissos tenho amanhã?"); return { label: "amanhã", start: new Date("2026-12-17T03:00:00.000Z"), end: new Date("2026-12-18T03:00:00.000Z") }; },
      calendar: { items: async (id: string, from: string, to: string) => { owner = id; start = from; end = to; return [{ title: "Consulta", start: "2026-12-17T14:00:00Z", end: "2026-12-17T15:00:00Z", sourceId: "source-1", secret: "not exposed" }]; } },
    },
  });
  assert.equal(owner, "owner-1");
  assert.equal(start, "2026-12-17T03:00:00.000Z");
  assert.ok(new Date(end).getTime() > new Date(start).getTime());
  assert.deepEqual(result, { period: "amanhã", events: [{ title: "Consulta", start: "2026-12-17T14:00:00Z", end: "2026-12-17T15:00:00Z", allDay: undefined, location: undefined, status: undefined, source_id: "source-1" }] });
});

test("OLX contact assistant tool reads a bounded unread-message excerpt and local pending operations", async () => {
  let reads = 0;
  const tool = rumoOlxPlugin.assistantTools.find(item => item.id === "pending-contacts")!;
  const result = await tool.execute({ question: "Tenho contatos pendentes?" }, {
    userId: "owner-2",
    services: {
      rumoOlxChat: { assistantPendingContacts: async (owner: string) => { reads++; assert.equal(owner, "owner-2"); return [{ id: "chat-1", listing_id: "listing-1", counterpart: "Pessoa", updated_at: "2026-12-16T10:00:00Z", unread: 1, latest_unread_message: "Ainda está disponível?", latest_unread_at: "2026-12-16T10:05:00Z" }]; } },
      rumoOlx: { listings: async (owner: string) => { reads++; assert.equal(owner, "owner-2"); return [{ id: "listing-1", title: "Produto", external_state: "active", sync_state: "synced" }]; } },
      rumoOlxLedger: { list: async (owner: string) => { reads++; assert.equal(owner, "owner-2"); return [{ id: "operation-1", listing_id: "listing-1", state: "queued", kind: "publish", created_at: "2026-12-16T10:00:00Z" }]; } },
    },
  });
  assert.equal(reads, 3);
  assert.deepEqual(result, { source: "dados sincronizados e operações locais do Rumo", unread_conversations: [{ counterpart: "Pessoa", listing: "Produto", unread: 1, latest_message_excerpt: "Ainda está disponível?", latest_message_at: "2026-12-16T10:05:00Z", updated_at: "2026-12-16T10:00:00Z" }], pending_operations: [{ kind: "publish", state: "queued", listing: "Produto", created_at: "2026-12-16T10:00:00Z" }] });
});
