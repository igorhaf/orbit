import assert from "node:assert/strict";
import { test } from "node:test";
import { PluginRegistry } from "../execution/registries";
import { cardsPlugin } from "./cards.plugin";
import { rumoMarketplaceCardsPlugin, rumoTasksCardsPlugin } from "./rumo-cards";
import { rumoOlxPlugin } from "./rumo-olx/rumo-olx.plugin";
import { externalProjectSpiderPlugin } from "./external-project-spider/definition";

test("Rumo task and marketplace card plugins are usable without AI or OLX", () => {
  const registry = new PluginRegistry("rumo");
  registry.register(cardsPlugin);
  registry.register({ id: "versioned-records", name: "Registros versionados", version: "1.0.0" });
  registry.register(rumoTasksCardsPlugin);
  registry.register(rumoMarketplaceCardsPlugin);

  assert.equal(registry.isEnabled("rumo-tasks-cards"), true);
  assert.equal(registry.isEnabled("rumo-marketplace-cards"), true);
  assert.equal(registry.getById("rumo-marketplace-cards").dependencies?.includes("ai"), false);
  assert.equal(registry.getById("rumo-marketplace-cards").dependencies?.includes("rumo-olx"), false);
  assert.equal(registry.getById("rumo-marketplace-cards").contributions?.cardTypes?.some((type) => type.id === "rumo-marketplace-listing"), true);
  assert.equal(registry.routePlugin("/cards/11111111-1111-4111-8111-111111111111/marketplace"), "rumo-marketplace-cards");
  assert.equal(registry.routePlugin("/marketplace-cards/products"), "rumo-marketplace-cards");
  assert.equal(cardsPlugin.handlesRoute("/marketplace-cards/products"), false);
  assert.equal(registry.routePlugin("/cards/11111111-1111-4111-8111-111111111111/tasks/complete"), "rumo-tasks-cards");
  assert.equal(cardsPlugin.handlesRoute("/cards/11111111-1111-4111-8111-111111111111/tasks/complete"), false);
});

test("OLX adapter depends on the local marketplace capability", () => {
  const registry = new PluginRegistry("rumo");
  registry.register(cardsPlugin);
  registry.register(rumoMarketplaceCardsPlugin);
  registry.register(externalProjectSpiderPlugin);
  registry.register(rumoOlxPlugin);
  assert.equal(externalProjectSpiderPlugin.scope, "account", "authenticated sessions are account-owned in Rumo");
  assert.deepEqual(externalProjectSpiderPlugin.capabilities?.map(({id}) => id), ["spider.read", "spider.write"]);
  assert.equal(externalProjectSpiderPlugin.handlesRoute, undefined, "the OLX child owns mounted routes in Rumo");
  assert.equal(rumoOlxPlugin.parentPlugin, externalProjectSpiderPlugin.id);
  assert.ok(rumoOlxPlugin.dependencies?.includes(externalProjectSpiderPlugin.id));
  registry.setEnabled("external-project-spider", false);

  const olx = registry.catalog().find((plugin) => plugin.id === "rumo-olx");
  assert.equal(olx?.status, "blocked");
  assert.deepEqual(olx?.blockedBy, ["external-project-spider"]);
  assert.equal(registry.catalog().find((plugin) => plugin.id === "rumo-marketplace-cards")?.status, "active");
});

test("a product without Cards composes independently and exposes no board routes", () => {
  const registry = new PluginRegistry("rumo");
  registry.register({ id: "domain-notes", name: "Notas", version: "1.0.0" });

  assert.equal(registry.isEnabled("domain-notes"), true);
  assert.equal(registry.catalog().some((plugin) => plugin.id === "cards"), false);
  assert.equal(registry.routePlugin("/boards"), undefined);
  assert.equal(registry.routePlugin("/cards/11111111-1111-4111-8111-111111111111"), undefined);
});

test("Rumo registry initializes Cards specializations but safely gates all routes when Cards is disabled", () => {
  const registry = new PluginRegistry("rumo");
  registry.register(cardsPlugin);
  registry.register(rumoTasksCardsPlugin);
  registry.register(rumoMarketplaceCardsPlugin);

  registry.setEnabled("cards", false);

  const routes = [
    ["/boards", "cards"],
    ["/cards/11111111-1111-4111-8111-111111111111/tasks/complete", "rumo-tasks-cards"],
    ["/marketplace-cards/products", "rumo-marketplace-cards"],
  ] as const;
  const dispatched: string[] = [];
  const dispatch = (path: string) => {
    const pluginId = registry.routePlugin(path);
    if (pluginId && !registry.isEnabled(pluginId)) return 409;
    dispatched.push(path);
    return 204;
  };

  assert.doesNotThrow(() => registry.catalog(), "registry/module metadata must remain readable");
  for (const [path, expectedOwner] of routes) {
    assert.equal(registry.routePlugin(path), expectedOwner);
    assert.equal(registry.isEnabled(expectedOwner), false);
    assert.equal(dispatch(path), 409, `${path} must be blocked before invoking its handler`);
  }
  assert.deepEqual(dispatched, [], "disabled Cards routes must not reach handlers");
  assert.deepEqual(registry.catalog().find((plugin) => plugin.id === "rumo-tasks-cards")?.blockedBy, ["cards"]);
  assert.deepEqual(registry.catalog().find((plugin) => plugin.id === "rumo-marketplace-cards")?.blockedBy, ["cards"]);

  registry.setEnabled("cards", true);
  assert.equal(registry.isEnabled("cards"), true);
  assert.equal(registry.isEnabled("rumo-tasks-cards"), true);
  assert.equal(registry.isEnabled("rumo-marketplace-cards"), true);
});
