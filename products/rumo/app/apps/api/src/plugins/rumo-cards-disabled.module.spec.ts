import assert from "node:assert/strict";
import { AddressInfo } from "node:net";
import type { NextFunction, Request, Response } from "express";
import { Controller, Get, Module, Post } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { test } from "node:test";
import { PluginRegistry, resolvePluginRoute } from "../execution/registries";
import { cardsPlugin } from "./cards.plugin";
import { rumoMarketplaceCardsPlugin, rumoTasksCardsPlugin } from "./rumo-cards";

const cardId = "11111111-1111-4111-8111-111111111111";

test("Nest host starts without Cards handlers and returns 409 for disabled specializations", async () => {
  const registry = new PluginRegistry("rumo");
  registry.register(cardsPlugin);
  registry.register(rumoTasksCardsPlugin);
  registry.register(rumoMarketplaceCardsPlugin);
  registry.setEnabled("cards", false);

  const reachedHandlers: string[] = [];
  @Controller()
  class ProbeController {
    @Get("/health")
    health() { return { status: "ok" }; }

    @Get("/boards")
    boards() { reachedHandlers.push("boards"); return { ok: true }; }

    @Post(`/cards/:cardId/tasks/complete`)
    completeTask() { reachedHandlers.push("tasks"); return { ok: true }; }

    @Get("/marketplace-cards/products")
    marketplace() { reachedHandlers.push("marketplace"); return { ok: true }; }
  }
  @Module({ controllers: [ProbeController] })
  class ProbeModule {}

  const app = await NestFactory.create(ProbeModule, { logger: false });
  try {
    app.use((req: Request, res: Response, next: NextFunction) => {
      const route = resolvePluginRoute(registry, req.path);
      if (route.pluginId && !route.enabled) return res.status(409).json({ message: "Plugin disabled" });
      return next();
    });
    await app.listen(0, "127.0.0.1");
    const address = app.getHttpServer().address() as AddressInfo;
    const origin = `http://127.0.0.1:${address.port}`;

    const health = await fetch(`${origin}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: "ok" });

    const blocked = [
      ["GET", "/boards"],
      ["POST", `/cards/${cardId}/tasks/complete`],
      ["GET", "/marketplace-cards/products"],
    ] as const;
    for (const [method, path] of blocked) {
      const response = await fetch(`${origin}${path}`, { method });
      assert.equal(response.status, 409, `${method} ${path} is unavailable with Cards disabled`);
    }
    assert.deepEqual(reachedHandlers, [], "disabled plugin routes must be blocked before controller handlers");
  } finally {
    await app.close();
  }
});
