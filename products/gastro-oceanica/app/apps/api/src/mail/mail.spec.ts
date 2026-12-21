import assert from "node:assert/strict";
import test from "node:test";
import { PluginRegistry } from "../execution/registries";
import { MailProviderRegistry } from "./provider-registry";
import { plainText, sanitizeMailHtml, validateCompose } from "./security";
import { MailProvider } from "./types";
import { MailService, mailPluginDefinition } from "./mail.service";

const provider = (id: "gmail" | "outlook_mail"): MailProvider => ({
  id,
  name: id,
  async listThreads() { return { items: [] }; },
  async getThread() { return { id: "thread", subject: "Subject", participants: [], unread: false, metadata: {} }; },
  async getMessage() { return { id: "message", threadId: "thread", subject: "Subject", to: [], cc: [], unread: false, attachments: [], metadata: {} }; },
  async search() { return { items: [] }; },
  async createDraft() { return { id: "draft", threadId: "", subject: "Subject", to: [], cc: [], unread: false, attachments: [], metadata: {} }; },
  async send() { return { id: "sent", threadId: "", subject: "Subject", to: [], cc: [], unread: false, attachments: [], metadata: {} }; },
  async reply() { return { id: "reply", threadId: "thread", subject: "Subject", to: [], cc: [], unread: false, attachments: [], metadata: {} }; },
});

test("mail providers share one provider contract", () => {
  const registry = new MailProviderRegistry();
  registry.register(provider("gmail"));
  registry.register(provider("outlook_mail"));
  assert.deepEqual(registry.list().map((item) => item.id), ["gmail", "outlook_mail"]);
  assert.throws(() => registry.register(provider("gmail")), /duplicado/);
});

test("mail content is sanitized before reaching Orbita UI", () => {
  const dirty = '<p onclick="steal()">Hello</p><script>steal()</script><a href="javascript:steal()">x</a>';
  const safe = sanitizeMailHtml(dirty);
  assert.doesNotMatch(safe, /script|onclick|javascript:/i);
  assert.equal(plainText("<p>Hello&nbsp;Orbita</p>"), "Hello Orbita");
  assert.throws(() => validateCompose({ to: [{ address: "bad" }], subject: "x", text: "y" }), /inválido/);
});

test("mail plugins expose actions, permissions and connection providers", () => {
  const fakeService = {
    compose: async () => ({}), list: async () => ({}), thread: async () => ({}), message: async () => ({}),
  } as never;
  const plugins = new PluginRegistry('dev');
  plugins.register(mailPluginDefinition("gmail", "Gmail", fakeService));
  plugins.register(mailPluginDefinition("outlook_mail", "Outlook Mail", fakeService));
  assert.equal(plugins.getAction("gmail", "send").permissions?.[0], "mail.send");
  assert.equal(plugins.connectionProviders().length, 2);
});

test("outbound mail monitoring stores only actor and outcome, never recipient or message content", async () => {
  const sent: unknown[][] = [];
  const db = { async query(sql: string, values: unknown[]) { sent.push([sql, ...values]); return []; } };
  const providers = new MailProviderRegistry();
  providers.register(provider("gmail"));
  const service = new MailService(db as never, {} as never, providers, {} as never);
  const connection = "bda6fdae-28b9-49cf-956e-2dd2cc540e42";
  await service.compose("cfeadace-49c9-4a66-8a06-cc2980f7edb8", "gmail", connection, "send", {
    to: [{ address: "private@example.test" }], subject: "Sensitive subject", text: "Sensitive body",
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], "INSERT INTO access_audit(actor_id,action) VALUES($1,'mail.delivery.succeeded')");
  assert.deepEqual(sent[0].slice(1), ["cfeadace-49c9-4a66-8a06-cc2980f7edb8"]);
  assert.equal(JSON.stringify(sent).includes("private@example.test"), false);
  assert.equal(JSON.stringify(sent).includes("Sensitive"), false);
});

test("Mail connection observes both providers without persisting addresses or message bodies", async t => {
  const { MailConnectionClient } = await import("./connection-client");
  const observations: import("../plugins/integration-observation").IntegrationObservation[] = [];
  const db = { one: async () => ({ plugin_id: "outlook_mail", credentials_encrypted: "fixture" }) };
  const vault = { open: () => ({ access_token: "fixture-token" }) };
  const google = { token: async () => "fixture-token" };
  const client = new MailConnectionClient(db as never, vault as never, google as never, item => observations.push(item));
  const payload = '{"body":"mail fixture"}';
  const responses = [Response.json({ valid: true }), new Response(null, { status: 204 }), new Response("error", { status: 401 })];
  const fetch = t.mock.method(globalThis, "fetch", async () => responses.shift()!);
  assert.deepEqual(await client.request("google", "owner", "connection", "https://fixture.invalid", { method: "POST", body: payload }), { valid: true });
  assert.equal(await client.request("microsoft", "owner", "connection", "https://fixture.invalid"), undefined);
  await assert.rejects(client.request("microsoft", "owner", "connection", "https://fixture.invalid"), /expirou/);
  assert.equal(fetch.mock.callCount(), 3);
  assert.deepEqual(observations.map(o => [o.component, o.statusCode, o.requestBytes, o.responseBytes, o.failed]), [
    ["gmail", 200, Buffer.byteLength(payload), 14, false], ["outlook_mail", 204, 0, null, false], ["outlook_mail", 401, 0, null, true],
  ]);
  assert.doesNotMatch(JSON.stringify(observations), /fixture|valid|https/);
});

test('mail card conversion locks the owner and external identity before checking for an existing card', async () => {
  const calls: string[] = [];
  const client = {
    async query(sql: string, args: unknown[]) {
      calls.push(sql);
      if (sql.includes('pg_advisory_xact_lock')) {
        assert.deepEqual(JSON.parse(String(args[0])), ['mail-card', 'owner', 'gmail', connectionId, 'mail_thread', 'thread']);
      }
      return { rows: sql.startsWith('SELECT orbit_entity_id') ? [{ orbit_entity_id: 'card' }] : [] };
    },
    release() { calls.push('released'); },
  };
  const connectionId = '10000000-0000-4000-8000-000000000001';
  const db = { one: async () => ({ board_id: 'board' }), pool: { connect: async () => client } };
  const providers = new MailProviderRegistry();
  providers.register(provider('gmail'));
  const service = new MailService(db as never, { member: async () => undefined } as never, providers, {} as never);
  const result = await service.createCard('owner', { providerId: 'gmail', connectionId, listId: connectionId, externalId: 'thread' });
  assert.deepEqual(result, { cardId: 'card', created: false });
  assert.equal(calls[0], 'BEGIN');
  assert.match(calls[1], /pg_advisory_xact_lock/);
  assert.match(calls[2], /^SELECT orbit_entity_id/);
  assert.deepEqual(calls.slice(3), ['COMMIT', 'released']);
});
