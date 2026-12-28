import test from "node:test";
import assert from "node:assert/strict";
import { PromptAssistantEngine, compactPromptHistory, discoverPromptTools, resolvePromptPeriod, selectRelevantPromptTools } from "./assistant-engine";
import { workspacePromptPlugin } from "./prompts.plugin";

const tool = (pluginId: string, id: string, keywords: string[]) => ({
  pluginId,
  tool: { id, name: id, domain: pluginId.includes("olx") ? "olx" : pluginId.includes("task") ? "tasks" : pluginId.includes("calendar") ? "calendar" : undefined, description: `Read ${id}`, keywords, permissions: [`${pluginId}.read`], readOnly: true as const,
    inputSchema: { type: "object", properties: { question: { type: "string" } }, required: ["question"], additionalProperties: false },
    outputSchema: { type: "array" }, execute: async () => [{ id: 1 }] },
});

test("selects relevant read tools deterministically and excludes unrelated modules", () => {
  const candidates = [tool("tasks", "pending", ["tarefas", "pendências"]), tool("calendar", "events", ["compromissos", "hoje"]), tool("olx", "chats", ["olx", "conversas"]), { ...tool("unsafe", "mutate", ["tarefas"]), tool: { ...tool("unsafe", "mutate", ["tarefas"]).tool, readOnly: false as never } }];
  assert.deepEqual(selectRelevantPromptTools("Quais pendências de hoje: tarefas e compromissos?", candidates).map(item => `${item.pluginId}.${item.tool.id}`), ["calendar.events", "tasks.pending"]);
});

test("uses the strongest read intent in one plugin and keeps equal cross-plugin intents for combined questions", () => {
  const candidates = [
    tool("fixture-olx", "pending-contacts", ["olx", "contato", "pendente"]),
    tool("fixture-olx", "listing-status", ["olx", "anúncio", "status"]),
    tool("tasks", "pending", ["tarefa", "pendente"]),
    tool("calendar", "events", ["compromisso", "agenda"]),
  ];
  assert.deepEqual(selectRelevantPromptTools("Contatos pendentes da OLX", candidates).map(item => item.tool.id), ["pending-contacts"]);
  assert.deepEqual(selectRelevantPromptTools("Tarefas e compromissos", candidates).map(item => `${item.pluginId}.${item.tool.id}`), ["calendar.events", "tasks.pending"]);
});

test("executes only selected read tools after permission checks and sends compact evidence to one provider call", async () => {
  let executed = 0, authorized = 0, completions = 0, prompt = "", streamed = "";
  const candidate = { ...tool("tasks", "pending", ["tarefa"]), tool: { ...tool("tasks", "pending", ["tarefa"]).tool, execute: async () => { executed++; return [{ title: "Revisar" }]; } } };
  const engine = new PromptAssistantEngine();
  const result = await engine.answer({ userId: "u1", question: "Minhas tarefas", history: [], tools: [candidate], authorize: async () => { authorized++; }, onDelta: value => { streamed += value; }, complete: async (value, onDelta) => { completions++; prompt = value; onDelta?.("Há uma "); onDelta?.("tarefa pendente."); return "Há uma tarefa pendente."; } });
  assert.equal(executed, 1); assert.equal(authorized, 1); assert.equal(completions, 1);
  assert.match(prompt, /Revisar/); assert.equal(result.output, "Há uma tarefa pendente."); assert.equal(streamed, result.output);
});

test("does not call a provider when no query tool matches", async () => {
  let complete = false;
  const result = await new PromptAssistantEngine().answer({ userId: "u1", question: "olá", history: [], tools: [tool("tasks", "pending", ["tarefa"])], authorize: async () => undefined, complete: async () => { complete = true; return "bad"; } });
  assert.equal(complete, false); assert.equal(result.tools.length, 0); assert.match(result.output, /módulo de consulta ativo/);
});

test("tells the user when a requested module has no authorized read tool", async () => {
  let complete = false;
  const result = await new PromptAssistantEngine().answer({ userId: "u1", question: "Quais pendências tenho hoje entre tarefas e compromissos?", history: [], tools: [], authorize: async () => undefined, complete: async () => { complete = true; return "bad"; } });
  assert.equal(complete, false);
  assert.match(result.output, /Calendário/);
  assert.match(result.output, /ativa e autorizada/);
});

test("passes unavailable requested modules to Luna when another requested module is available", async () => {
  let prompt = "";
  const task = tool("tasks", "pending", ["tarefas", "pendências"]);
  const result = await new PromptAssistantEngine().answer({ userId: "u1", question: "Quais pendências hoje entre tarefas e compromissos?", history: [], tools: [task], authorize: async () => undefined, complete: async instruction => { prompt = instruction; return "Nenhuma tarefa encontrada; calendário indisponível."; } });
  assert.deepEqual(result.tools.map(item => item.id), ["pending"]);
  assert.match(prompt, /Módulos solicitados sem ferramenta de leitura ativa e autorizada: Calendário/);
});

test("bounds history by count and characters", () => {
  assert.deepEqual(compactPromptHistory([{ role: "user", content: "1" }, { role: "assistant", content: "22" }, { role: "user", content: "333" }], 2, 4), [{ role: "assistant", content: "2" }, { role: "user", content: "333" }]);
});

test("discovers tools from enabled plugin registry entries and validates their read contract", () => {
  const active={id:"tasks",capabilities:[{permissions:["tasks.read"]}],assistantTools:[{...tool("tasks","pending",["tarefas"]).tool,permissions:["tasks.read"]}]};
  const inactive={id:"calendar",capabilities:[{permissions:["calendar.read"]}],assistantTools:[{...tool("calendar","events",["agenda"]).tool,permissions:["calendar.read"]}]};
  const discovered=discoverPromptTools({list:()=>[inactive,active],isEnabled:id=>id==="tasks"});
  assert.deepEqual(discovered.map(item=>`${item.pluginId}.${item.tool.id}`),["tasks.pending"]);
  assert.throws(()=>discoverPromptTools({list:()=>[{id:"bad",capabilities:[{permissions:["x.read"]}],assistantTools:[{...tool("bad","write",["x"]).tool,permissions:["x.write"]}]}],isEnabled:()=>true}),/read-only inválida/);
});

test("resolves relative calendar ranges in the declared product timezone", () => {
  const now = new Date("2026-12-16T15:00:00.000Z");
  const today = resolvePromptPeriod("O que vence hoje?", now);
  const tomorrow = resolvePromptPeriod("Quais compromissos amanhã?", now);
  const week = resolvePromptPeriod("Tarefas nesta semana", now);
  assert.equal(today.start.toISOString(), "2026-12-16T03:00:00.000Z");
  assert.equal(tomorrow.start.toISOString(), "2026-12-17T03:00:00.000Z");
  assert.equal(week.start.toISOString(), "2026-12-14T03:00:00.000Z");
});

test("Workspace specialization owns the existing prompt routes with legacy board permissions", () => {
  assert.equal(workspacePromptPlugin.handlesRoute("/cards/123/comments/ai"), true);
  assert.equal(workspacePromptPlugin.handlesRoute("/cards/ai"), true);
  assert.equal(workspacePromptPlugin.handlesRoute("/boards/123/prompt-settings"), true);
  assert.equal(workspacePromptPlugin.routePermission("/prompt-contexts", "GET"), "root.only");
  assert.equal(workspacePromptPlugin.handlesRoute("/boards/123"), false);
  assert.equal(workspacePromptPlugin.routePermission("/cards/123/prompt-runs", "GET"), "boards.read");
  assert.equal(workspacePromptPlugin.routePermission("/cards/123/prompt-runs", "POST"), "boards.write");
});


test('zero history excludes all previous conversation material',()=>{assert.deepEqual(compactPromptHistory([{role:'user',content:'private prior message'}],0,100),[]);});
