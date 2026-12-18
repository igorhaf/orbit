import assert from "node:assert/strict";
import { test } from "node:test";
import { PluginRegistry } from "../execution/registries";
import { cardsPlugin } from "./cards.plugin";
import { workspaceCardsPlugin } from "./workspace-cards.plugin";

test("Cards and Workspace demand layouts work without AI", () => {
  const registry = new PluginRegistry("prod");
  registry.register(cardsPlugin);
  registry.register({ id: "ai", name: "AI", version: "1.0.0" });
  registry.register(workspaceCardsPlugin);
  registry.setEnabled("ai", false);
  assert.equal(registry.isEnabled("cards"), true);
  assert.equal(registry.isEnabled("workspace-cards"), true);
  assert.deepEqual(registry.selection(["workspace-cards"]), ["cards", "workspace-cards"]);
  assert.equal(registry.routePlugin("/cards/11111111-1111-4111-8111-111111111111"), "cards");
});

test("Disabling Cards blocks generic card routes and its dependent specializations", () => {
  const registry = new PluginRegistry("prod");
  registry.register(cardsPlugin);
  registry.register(workspaceCardsPlugin);
  registry.setEnabled("cards", false);

  assert.equal(registry.isEnabled("workspace-cards"), false);
  assert.deepEqual(registry.catalog().find((plugin) => plugin.id === "workspace-cards")?.blockedBy, ["cards"]);
  assert.equal(registry.routePlugin("/boards"), "cards");
  assert.equal(registry.routePlugin("/cards/11111111-1111-4111-8111-111111111111"), "cards");
});
