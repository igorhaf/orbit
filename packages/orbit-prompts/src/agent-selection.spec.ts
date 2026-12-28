import assert from "node:assert/strict";
import test from "node:test";
import { resolvePromptAgentSelection } from "./agent-selection";

test("resolves model settings independently using the specialization's precedence", () => {
  const selection = resolvePromptAgentSelection([
    { source: "resume", model: "gpt-resumed", projectId: "project-resumed" },
    { source: "card", agent: "planner", model: "gpt-card", effort: "low", projectId: "project-card" },
    { source: "project-default", model: "gpt-project", effort: "high", projectId: "project-default" },
  ]);
  assert.deepEqual(selection, {
    agent: "planner", model: "gpt-resumed", effort: "low", projectId: "project-resumed",
    sources: { agent: "card", model: "resume", effort: "card", projectId: "resume" },
  });
});

test("ignores unset candidates and records the selected source", () => {
  assert.deepEqual(resolvePromptAgentSelection([
    { source: "card", agent: null, model: "", effort: null },
    { source: "fixture-default", agent: "luna", model: "gpt-6-luna", effort: "low" },
  ]), {
    agent: "luna", model: "gpt-6-luna", effort: "low", projectId: null,
    sources: { agent: "fixture-default", model: "fixture-default", effort: "fixture-default", projectId: null },
  });
});
