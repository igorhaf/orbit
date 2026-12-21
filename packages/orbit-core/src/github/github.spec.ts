import assert from "node:assert/strict";
import test from "node:test";
import { createHmac } from "node:crypto";
import { PluginRegistry } from "../execution/registries";
import { githubPluginDefinition, GitHubPlugin } from "./github.plugin";

test("GitHub plugin exposes the complete first-class capability contract", () => {
  const plugin = githubPluginDefinition({} as GitHubPlugin), registry = new PluginRegistry('dev');
  registry.register(plugin);
  assert.deepEqual((plugin.actions || []).map(item=>item.id), ["list_repositories","get_issue","create_issue","update_issue","create_branch","get_pull_request","create_pull_request","comment_pull_request","list_pull_request_files","get_pull_request_diff"]);
  assert.equal(registry.getAction("github","create_pull_request").requiredCapabilities?.[0],"pull_requests.write");
  assert.equal(plugin.connectionProvider?.id,"github-app");
});

test("GitHub webhook validates SHA-256 signatures and deduplicates deliveries", async () => {
  const raw=Buffer.from(JSON.stringify({action:"opened"})),secret="webhook-secret",signature=`sha256=${createHmac("sha256",secret).update(raw).digest("hex")}`;
  const previous=process.env.GITHUB_WEBHOOK_SECRET;process.env.GITHUB_WEBHOOK_SECRET=secret;
  const queries:string[]=[];
  const db={one:async(sql:string)=>{queries.push(sql);return {delivery_id:"delivery"}},query:async(sql:string)=>{queries.push(sql);return []}};
  const github=new GitHubPlugin(db as never,{} as never,{} as never,{} as never);
  try { assert.deepEqual(await github.webhook(raw,signature,"delivery","ping",{action:"opened"}),{ok:true}); await assert.rejects(()=>github.webhook(raw,"sha256=bad","delivery-2","ping",{}),/Assinatura/); assert.ok(queries.some(sql=>sql.includes("github_webhook_deliveries"))); }
  finally { if(previous===undefined)delete process.env.GITHUB_WEBHOOK_SECRET;else process.env.GITHUB_WEBHOOK_SECRET=previous; }
});

test("GitHub client records actual text and JSON responses, errors and empty bodies", async t => {
  const { GitHubClient } = await import("./github.client");
  const observations: import("../plugins/integration-observation").IntegrationObservation[] = [];
  const db = { one: async () => ({ metadata: {}, credentials_encrypted: "fixture" }) };
  const vault = { open: () => ({ access_token: "synthetic-token" }) };
  const client = new GitHubClient(db as never, vault as never, item => observations.push(item));
  const responses = [new Response("diff Á"), Response.json({ ok: true }), new Response(null, { status: 204 }), new Response("private", { status: 403 })];
  const fetch = t.mock.method(globalThis, "fetch", async () => responses.shift()!);
  assert.equal(await client.request("owner", "connection", "/diff"), "diff Á");
  assert.deepEqual(await client.request("owner", "connection", "/repo"), { ok: true });
  assert.equal(await client.request("owner", "connection", "/repo", { method: "DELETE" }), undefined);
  await assert.rejects(client.request("owner", "connection", "/repo"), /permissão/);
  assert.equal(fetch.mock.callCount(), 4);
  assert.deepEqual(observations.map(o => [o.component, o.statusCode, o.responseBytes, o.failed]), [
    ["github", 200, Buffer.byteLength("diff Á"), false], ["github", 200, 11, false],
    ["github", 204, null, false], ["github", 403, null, true],
  ]);
  assert.doesNotMatch(JSON.stringify(observations), /synthetic-token|private|\/repo|diff Á/);
});
