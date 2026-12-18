import assert from "node:assert/strict";
import { test } from "node:test";
import { PromptSessionLifecycle, type PromptSessionStore } from "./session-lifecycle";

function fixture(owned = true) {
  const calls: Array<{ method: string; args: unknown[] }> = [];
  let nextId = 0;
  const store: PromptSessionStore = {
    list: async (...args) => { calls.push({ method: "list", args }); return []; },
    get: async (...args) => { calls.push({ method: "get", args }); return null; },
    owns: async (...args) => { calls.push({ method: "owns", args }); return owned; },
    createConversation: async (...args) => { calls.push({ method: "createConversation", args }); return "conversation-1"; },
    history: async (...args) => { calls.push({ method: "history", args }); return [{ role: "user", content: "histórico" }]; },
    append: async (...args) => { calls.push({ method: "append", args }); nextId++; return { id: `message-${nextId}` }; },
    finish: async (...args) => { calls.push({ method: "finish", args }); },
    touch: async (...args) => { calls.push({ method: "touch", args }); },
  };
  return { lifecycle: new PromptSessionLifecycle(store), calls };
}

test("prompt session lifecycle scopes turns, loads bounded history and records running assistant state", async () => {
  const { lifecycle, calls } = fixture();
  const turn = await lifecycle.begin({ ownerId: "owner-1", conversationId: "conversation-1", message: "pergunta", model: "gpt-6-luna", effort: "low", historyLimit: 99 });
  assert.equal(turn.conversationId, "conversation-1");
  assert.deepEqual(turn.history, [{ role: "user", content: "histórico" }]);
  assert.deepEqual(calls.map(item => item.method), ["owns", "history", "append", "append"]);
  assert.equal((calls[1].args[2]), 6);
  assert.deepEqual(calls[3].args[0], { ownerId: "owner-1", conversationId: "conversation-1", role: "assistant", status: "running", content: "", model: "gpt-6-luna", effort: "low" });
});

test("prompt session lifecycle rejects foreign conversations before loading history or appending", async () => {
  const { lifecycle, calls } = fixture(false);
  await assert.rejects(() => lifecycle.begin({ ownerId: "owner-2", conversationId: "conversation-1", message: "pergunta", model: "gpt-6-luna", effort: "low" }), /Conversa não encontrada/);
  assert.deepEqual(calls.map(item => item.method), ["owns"]);
});

test("prompt session lifecycle persists final provider usage and bounds stored error messages", async () => {
  const { lifecycle, calls } = fixture();
  await lifecycle.succeed({ ownerId: "owner-1", conversationId: "conversation-1", messageId: "message-2", content: "resposta", tools: [{ id: "tasks" }], usage: { inputTokens: 11, outputTokens: 7 } });
  await lifecycle.fail({ ownerId: "owner-1", conversationId: "conversation-1", messageId: "message-3", content: "x".repeat(1200) });
  const finished = calls.filter(item => item.method === "finish");
  assert.equal((finished[0].args[0] as { status: string; usage: { inputTokens: number } }).status, "success");
  assert.equal((finished[0].args[0] as { usage: { inputTokens: number } }).usage.inputTokens, 11);
  assert.equal((finished[1].args[0] as { status: string; content: string }).status, "error");
  assert.equal((finished[1].args[0] as { content: string }).content.length, 1000);
  assert.equal(calls.filter(item => item.method === "touch").length, 2);
});
