import "reflect-metadata";
import assert from "node:assert/strict";
import test from "node:test";
import { formAccess, submissionAccess, documentAccess } from "./ownership";
import { ExtensionRecords } from "./records.service";
import { PluginRegistry } from "../../execution/registries";
import { genericPlugins } from "./catalog";
import { workspacesPlugin } from "../../workspaces/workspaces.plugin";
import { DocumentScanner } from "./documents";
import type { RecordValidationContext } from "../contract";
import { protectRecordPayload } from "../../data-protector";

const context = (owner: boolean, scoped = false): RecordValidationContext => ({
  actorId: "actor", recordId: "record", isRecordOwner: async () => owner,
  hasPermission: async (permission) => ["plugin.forms.read", "plugin.forms.write", "plugin.documents.write"].includes(permission),
  hasPermissionOnResource: async () => scoped,
  hasWorkspacePermission: async () => true,
  resolveRecord: async () => ({ id: "form", pluginId: "forms", kind: "form", state: "published", revision: 1, payload: {} }),
});
test("published form definitions can be shared without exposing another person's submissions", async () => {
  assert.equal(await formAccess.authorizeRecord?.("actor", "read", "published", {}, context(false)), true);
  assert.equal(await submissionAccess.authorizeRecord?.("actor", "read", "submitted", {}, context(false)), false);
  assert.equal(await submissionAccess.authorizeRecord?.("actor", "read", "submitted", {}, context(false, true)), true);
  assert.equal(await submissionAccess.authorizeRecord?.("actor", "publish", "draft", {}, context(true)), true);
  assert.equal(await submissionAccess.authorizeRecord?.("actor", "write", "submitted", {}, context(true)), false);
  assert.equal(await submissionAccess.authorizeCreate?.("actor", { form_id: "form", form_revision: 1 }, context(true)), true);
});
test("document owners may submit their files, while independent review and explicit grants remain required", async () => {
  assert.equal(await documentAccess.authorizeRecord?.("actor", "publish", "draft", {}, context(true)), true);
  assert.equal(await documentAccess.authorizeRecord?.("actor", "read", "published", {}, context(false)), false);
  assert.equal(await documentAccess.authorizeRecord?.("actor", "read", "published", {}, context(false, true)), true);
});
test("field access requires separately declared read/write capabilities over encrypted non-searchable fields", () => {
  const registry = new PluginRegistry();
  const definition = { label: "Patient", schema: { type: "object", properties: { history: { type: "string" }, searchable: { type: "string" } } },
    initial: "active", transitions: { active: [] }, example: {}, sensitiveFields: ["history"], searchableFields: ["searchable"],
    fieldAccess: { history: { read: "plugin.field-policy.read", write: "plugin.field-policy.write" } } };
  assert.throws(() => registry.register({ id: "field-policy", name: "Field policy", version: "1.0.0", capabilities: [
    { id: "read", name: "Read", permissions: ["plugin.field-policy.read"] },
  ], contributions: { recordKinds: { patient: definition } } }), /acesso por campo inválida/i);
  assert.throws(() => registry.register({ id: "field-policy-search", name: "Field policy search", version: "1.0.0", capabilities: [
    { id: "read", name: "Read", permissions: ["plugin.field-policy.read"] },
    { id: "write", name: "Write", permissions: ["plugin.field-policy.write"] },
  ], contributions: { recordKinds: { patient: { ...definition, fieldAccess: { searchable: { read: "plugin.field-policy.read", write: "plugin.field-policy.write" } } } } } }), /acesso por campo inválida/i);
});
test("kind-specific manage permissions grant only that record kind and retain the legacy grant", async () => {
  const plugin = "kind-manage-fixture", grants = new Set(["plugin.kind-manage-fixture.patient.write"]);
  const registry = new PluginRegistry();
  registry.register({ id: plugin, name: "Kind manage fixture", version: "1.0.0", capabilities: [
    { id: "legacy-write", name: "Legacy write", permissions: ["plugin.kind-manage-fixture.write"] },
    { id: "patient-write", name: "Patient write", permissions: ["plugin.kind-manage-fixture.patient.write"] },
  ], contributions: { recordKinds: {
    patient: { label: "Patient", schema: { type: "object" }, initial: "active", transitions: { active: [] }, example: {},
      resourceScoped: true, managePermission: "plugin.kind-manage-fixture.write", managePermissions: ["plugin.kind-manage-fixture.patient.write"] },
    encounter: { label: "Encounter", schema: { type: "object" }, initial: "active", transitions: { active: [] }, example: {},
      resourceScoped: true, managePermission: "plugin.kind-manage-fixture.write" },
  } } });
  const access = {
    async has(_user: string, permission: string) { return grants.has(permission); },
    async hasScoped() { return false; },
  };
  const workspaceId = "00000000-0000-4000-8000-000000000092";
  const db = { async one(sql: string) { return sql.includes("FROM workspaces") ? { id: workspaceId } : { created_by: "someone-else" }; } };
  const service = new ExtensionRecords(db as never, access as never, registry, new DocumentScanner());
  const canRecord = (service as unknown as { canRecord(user: string, plugin: string, kind: string, recordId: string, action: string): Promise<boolean> }).canRecord.bind(service);
  const recordId = "00000000-0000-4000-8000-000000000091";

  assert.equal(await canRecord("operator", plugin, "patient", recordId, "write"), true);
  assert.equal(await canRecord("operator", plugin, "encounter", recordId, "write"), false);
  assert.deepEqual(await service.permissions(plugin, workspaceId, "operator"), { write: true, writeKinds: ["patient"], publish: false });

  grants.add("plugin.kind-manage-fixture.write");
  assert.equal(await canRecord("legacy-operator", plugin, "encounter", recordId, "write"), true);
  const legacyAccess = await service.permissions(plugin, workspaceId, "legacy-operator");
  assert.deepEqual(legacyAccess.writeKinds, ["patient", "encounter"]);
  assert.equal(legacyAccess.publish, true, "legacy managePermission retains its prior publish behavior");
});

test("record-specific authorization overrides broad kind-management permissions", async () => {
  const plugin = "authoritative-record-fixture";
  const registry = new PluginRegistry();
  registry.register({ id: plugin, name: "Authoritative records", version: "1.0.0", capabilities: [
    { id: "manage", name: "Manage", permissions: [`plugin.${plugin}.patient.write`] },
  ], contributions: { recordKinds: { patient: {
    label: "Patient", schema: { type: "object" }, initial: "active", transitions: { active: [] }, example: {},
    resourceScoped: true, managePermissions: [`plugin.${plugin}.patient.write`],
    authorizeRecord: async (actor, _action, _state, _payload, context) => Boolean(
      context.recordId && await context.isRecordOwner?.(context.recordId, actor),
    ),
  } } } });
  const workspace = "00000000-0000-4000-8000-000000000101";
  const owner = "00000000-0000-4000-8000-000000000102";
  const recordId = "00000000-0000-4000-8000-000000000103";
  const db = { async one(sql: string) {
    if (sql.includes("SELECT workspace_id,state,payload")) return { workspace_id: workspace, state: "active", payload: {} };
    if (sql.includes("SELECT created_by FROM extension_records")) return { created_by: owner };
    return null;
  }, async query(sql: string) {
    if (sql.includes("SELECT created_by FROM extension_records")) return [{ created_by: owner }];
    return [];
  } };
  const access = { async authorizeRecord() { return null; }, async has() { return true; }, async hasScoped() { return false; } };
  const service = new ExtensionRecords(db as never, access as never, registry, new DocumentScanner());
  const canRecord = (service as unknown as { canRecord(user: string, plugin: string, kind: string, recordId: string, action: string): Promise<boolean> }).canRecord.bind(service);

  assert.equal(await canRecord(owner, plugin, "patient", recordId, "read"), true);
  assert.equal(await canRecord("00000000-0000-4000-8000-000000000104", plugin, "patient", recordId, "read"), false,
    "a global kind-management grant must not bypass an authoritative owner policy");
});

test("kind-specific manage permissions must be declared by the owning plugin", () => {
  const registry = new PluginRegistry();
  assert.throws(() => registry.register({ id: "undeclared-kind-manage", name: "Undeclared", version: "1.0.0",
    contributions: { recordKinds: { patient: { label: "Patient", schema: { type: "object" }, initial: "active",
      transitions: { active: [] }, example: {}, resourceScoped: true, managePermissions: ["plugin.undeclared-kind-manage.patient.write"] } } },
  }), /Permissões administrativas inválidas/i);
});
test("fixed-title policy persists a generic title and protects the submitted display name", async () => {
  const oldKey = process.env.ORBIT_DATA_ENCRYPTION_KEY;
  process.env.ORBIT_DATA_ENCRYPTION_KEY = "fixed-title-policy-test-key-with-sufficient-entropy";
  try {
    const workspaceId = "00000000-0000-4000-8000-000000000071";
    const stored: { title?: string; payload?: Record<string, unknown> } = {};
    const client = {
      async query(sql: string, values: unknown[] = []) {
        if (sql.includes("INSERT INTO extension_records")) {
          stored.title = String(values[4]);
          stored.payload = JSON.parse(String(values[6]));
          return { rows: [{ id: values[0], workspace_id: values[1], plugin_id: values[2], kind: values[3], title: values[4], state: values[5],
            revision: 1, payload: stored.payload, created_by: values[7], updated_by: values[7] }] };
        }
        return { rows: [] };
      },
      release() {},
    };
    const db = { async one(sql: string) { return sql.includes("FROM workspaces") ? { id: workspaceId } : null; }, pool: { async connect() { return client; } } };
    const access = { registerRoutes() {}, registerScope() {}, registerMembership() {}, async require() {}, async has() { return true; }, async audit() {} };
    const registry = new PluginRegistry();
    registry.register({ id: "fixed-title-fixture", name: "Fixed title fixture", version: "1.0.0", scope: "workspace", contributions: { recordKinds: {
      contact: { label: "Contact", schema: { type: "object", required: ["name"], properties: { name: { type: "string" } } },
        initial: "active", transitions: { active: [] }, example: { name: "Example" }, sensitiveFields: ["name"], resourceScoped: true,
        titlePolicy: { mode: "fixed", value: "Auxiliary contact", displayField: "name" } },
    } } });
    const service = new ExtensionRecords(db as never, access as never, registry, new DocumentScanner());
    const created = await service.create("fixed-title-fixture", workspaceId, "actor", {
      kind: "contact", title: "Synthetic Sensitive Name", payload: { name: "Synthetic Sensitive Name" },
      operation_key: "00000000-0000-4000-8000-000000000072",
    });
    assert.equal(stored.title, "Auxiliary contact");
    assert.equal(created.title, "Auxiliary contact");
    assert.ok(String(stored.payload?.name).startsWith("orbit-field-v1:"));
    assert.equal(JSON.stringify(stored).includes("Synthetic Sensitive Name"), false);
  } finally {
    if (oldKey === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
    else process.env.ORBIT_DATA_ENCRYPTION_KEY = oldKey;
  }
});
test("field access hides protected values and preserves them during edits without write authority", async () => {
  const oldKey = process.env.ORBIT_DATA_ENCRYPTION_KEY;
  process.env.ORBIT_DATA_ENCRYPTION_KEY = "field-access-policy-test-key-with-sufficient-entropy";
  try {
    const plugin = "field-access-fixture", kind = "patient", workspace = "00000000-0000-4000-8000-000000000081";
    const recordId = "00000000-0000-4000-8000-000000000082";
    const grants = new Set<string>();
    const access = { async has(_user: string, permission: string) { return grants.has(permission); }, async audit() {} };
    const registry = new PluginRegistry();
    registry.register({ id: plugin, name: "Field access fixture", version: "1.0.0", capabilities: [
      { id: "history-read", name: "Read history", permissions: ["plugin.field-access-fixture.history.read"] },
      { id: "history-write", name: "Write history", permissions: ["plugin.field-access-fixture.history.write"] },
    ], contributions: { recordKinds: {
      [kind]: { label: "Patient", schema: { type: "object", required: ["name"], properties: { name: { type: "string" }, history: { type: "string" } } },
        initial: "active", transitions: { active: [] }, example: { name: "Example" }, sensitiveFields: ["history"],
        titlePolicy: { mode: "fixed", value: "Generic patient", displayField: "name" },
        fieldAccess: { history: { read: "plugin.field-access-fixture.history.read", write: "plugin.field-access-fixture.history.write" } } },
    } } });
    const service = new ExtensionRecords({} as never, access as never, registry, new DocumentScanner());
    const internals = service as unknown as {
      visiblePayload(user: string, plugin: string, kind: string, id: string, revision: number, payload: Record<string, unknown>): Promise<Record<string, unknown>>;
      visibleRecord(record: Record<string, unknown>, user: string): Promise<Record<string, unknown>>;
      visibleResult<T>(plugin: string, value: T, user: string): Promise<T>;
      payload(client: unknown, plugin: string, kind: string, input: Record<string, unknown>, workspace: string, user: string, prior?: unknown): Promise<Record<string, unknown>>;
    };
    const context = { pluginId: plugin, kind, recordId, revision: 1 };
    const stored = protectRecordPayload({ history: "Fictitious protected history" }, ["history"], context) as Record<string, unknown>;
    const hidden = await internals.visiblePayload("reader", plugin, kind, recordId, 1, stored);
    assert.equal(Object.hasOwn(hidden, "history"), false);
    grants.add("plugin.field-access-fixture.history.read");
    const readable = await internals.visiblePayload("reader", plugin, kind, recordId, 1, stored);
    assert.equal(readable.history, "Fictitious protected history");
    const visibleRecord = await internals.visibleRecord({ id: recordId, plugin_id: plugin, kind, title: "Potentially sensitive old title", revision: 1, payload: stored }, "reader");
    assert.equal(visibleRecord.title, "Generic patient");
    grants.clear();
    const replay = await internals.visibleResult(plugin, {
      id: recordId, plugin_id: plugin, kind, title: "Potentially sensitive old title", revision: 1,
      payload: { name: "Patient name", history: "Historical health details" },
      versions: [{ revision: 1, title: "Old sensitive title", payload: { name: "Patient name", history: "Historical health details" } }],
    }, "reader");
    assert.equal(replay.title, "Generic patient");
    assert.equal(Object.hasOwn(replay.payload, "history"), false);
    assert.equal(replay.versions[0].title, "Generic patient");
    assert.equal(Object.hasOwn(replay.versions[0].payload, "history"), false);

    const prior = { id: recordId, revision: 1, payload: stored };
    const updated = await internals.payload({ async query() { return { rows: [] }; } }, plugin, kind, { name: "Updated name" }, workspace, "writer", prior);
    assert.deepEqual(updated, { name: "Updated name", history: "Fictitious protected history" });
    await assert.rejects(
      internals.payload({ async query() { return { rows: [] }; } }, plugin, kind, { name: "Updated name", history: "Unauthorized change" }, workspace, "writer", prior),
      error => Boolean(error && typeof error === "object" && "getStatus" in error && (error as { getStatus(): number }).getStatus() === 403),
    );
    await assert.rejects(
      internals.payload({ async query() { return { rows: [] }; } }, plugin, kind, { name: "Updated name", history: "Fictitious protected history" }, workspace, "writer", prior),
      error => Boolean(error && typeof error === "object" && "getStatus" in error && (error as { getStatus(): number }).getStatus() === 403),
      "explicit same-value submissions must not expose an equality oracle",
    );
    grants.add("plugin.field-access-fixture.history.write");
    const writeOnly = await internals.payload({ async query() { return { rows: [] }; } }, plugin, kind, { name: "Blind update" }, workspace, "writer", prior);
    assert.equal(writeOnly.history, "Fictitious protected history", "omitted unreadable values remain unchanged even for write-only actors");
    const explicitWrite = await internals.payload({ async query() { return { rows: [] }; } }, plugin, kind, { name: "Blind update", history: "Authorized update" }, workspace, "writer", prior);
    assert.equal(explicitWrite.history, "Authorized update");
  } finally {
    if (oldKey === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
    else process.env.ORBIT_DATA_ENCRYPTION_KEY = oldKey;
  }
});
test("calendar window may project only a declared all-day boolean after resource authorization", async () => {
  const workspaceId = "00000000-0000-4000-8000-000000000061";
  const recordId = "00000000-0000-4000-8000-000000000062";
  const registry = new PluginRegistry();
  registry.register({ id: "calendar-fixture", name: "Calendar fixture", version: "1.0.0", contributions: { recordKinds: {
    block: { label: "Bloqueio", initial: "active", transitions: { active: [] }, example: {}, resourceScoped: true,
      schema: { type: "object", properties: { starts_at: { type: "string", format: "date-time" }, ends_at: { type: "string", format: "date-time" }, all_day: { type: "boolean" } } },
    },
  } } });
  let queryRows = [{ id: recordId, workspace_id: workspaceId, state: "active", revision: 1,
    payload: { starts_at: "2026-12-01T00:00:00.000Z", ends_at: "2026-12-02T00:00:00.000Z", all_day: true } }];
  const db = { async query() { return queryRows; } };
  const service = new ExtensionRecords(db as never, { has: async () => true } as never, registry, new DocumentScanner());
  Object.assign(service, { async canRecord(_user: string, _plugin: string, _kind: string, id: string) { return id === recordId; } });
  const start = new Date("2026-12-01T00:00:00.000Z"), end = new Date("2026-12-03T00:00:00.000Z");
  const projected = await service.calendarWindow("calendar-fixture", "block", "reader", start, end, "starts_at", "ends_at", "all_day");
  assert.deepEqual(projected, [{ id: recordId, workspaceId, state: "active", start: "2026-12-01T00:00:00.000Z", end: "2026-12-02T00:00:00.000Z", allDay: true }]);
  await assert.rejects(() => service.calendarWindow("calendar-fixture", "block", "reader", start, end, "starts_at", "ends_at", "starts_at"), /all-day field must be a declared boolean/);
  queryRows = Array.from({ length: 5001 }, (_, index) => ({ id: `${recordId}-${index}`, workspace_id: workspaceId, state: "active", revision: 1,
    payload: { starts_at: "2026-12-01T00:00:00.000Z", ends_at: "2026-12-02T00:00:00.000Z", all_day: true } }));
  await assert.rejects(() => service.calendarWindow("calendar-fixture", "block", "reader", start, end, "starts_at", "ends_at", "all_day"), /excedeu o limite seguro/);
});
test("an authoritative create denial cannot be overridden by broad plugin write permission", async () => {
  const registry = new PluginRegistry();
  for (const plugin of [workspacesPlugin, ...genericPlugins]) registry.register(plugin);
  registry.register({ id: "deny-create", name: "Deny create", version: "1.0.0", contributions: { recordKinds: { case: {
    label: "Case", initial: "draft", transitions: { draft: [] }, schema: { type: "object" }, example: {},
    resourceScoped: true, authorizeCreate: async () => false,
  } } } });
  const service = new ExtensionRecords({ one: async () => ({ id: "workspace" }) } as never,
    { has: async () => true } as never, registry, new DocumentScanner());
  await assert.rejects(() => service.create("deny-create", "00000000-0000-4000-8000-000000000001", "actor", {
    kind: "case", title: "Forged", payload: {}, operation_key: "00000000-0000-4000-8000-000000000002",
  }), /não autorizado para criar/);
});
test("search scans beyond the first page and never decrypts records before resource authorization", async () => {
  const previousKey = process.env.ORBIT_DATA_ENCRYPTION_KEY;
  process.env.ORBIT_DATA_ENCRYPTION_KEY = "record-search-test-key-with-sufficient-entropy";
  try {
    const workspaceId = "00000000-0000-4000-8000-000000000051";
    const pluginId = "search-fixture";
    const professionalId = "00000000-0000-4000-8000-000000000099";
    const records = Array.from({ length: 102 }, (_, index) => {
      const id = `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
      const updatedAt = new Date(Date.UTC(2026, 0, 2, 0, 0, 0) - index * 1000).toISOString();
      const payload = index === 0
        ? { display_name: { __orbitProtectedField: true, value: "tampered" } }
        : index === 100
          ? protectRecordPayload({ display_name: "José Silva", cpf: "123.456.789-00", assigned_professional_ids: [professionalId] }, ["display_name", "cpf", "assigned_professional_ids"], { pluginId, kind: "patient", recordId: id, revision: 1 })
          : index === 50
            ? protectRecordPayload({ display_name: "Pessoa sem correspondência", cpf: "000.000.000-50", assigned_professional_ids: ["00000000-0000-4000-8000-000000000050"] }, ["display_name", "cpf", "assigned_professional_ids"], { pluginId, kind: "patient", recordId: id, revision: 1 })
          : { display_name: `Pessoa ${index}`, cpf: `000.000.000-${String(index).padStart(2, "0")}` };
      return { id, workspace_id: workspaceId, plugin_id: pluginId, kind: "patient", title: `GO-${index}`,
        state: "active", revision: 1, payload, created_by: "owner", updated_by: "owner", updated_at: updatedAt, cursor_updated_at: updatedAt };
    });
    const queries: unknown[][] = [];
    const audited: string[] = [];
    const db = {
      async one(sql: string) { return sql.includes("FROM workspaces") ? { id: workspaceId } : null; },
      async query(_sql: string, args: unknown[]) {
        queries.push(args);
        const cursorId = args[4] as string | null;
        const index = cursorId ? records.findIndex((record) => record.id === cursorId) + 1 : 0;
        return records.slice(index, index + 100);
      },
    };
    const access = { registerRoutes() {}, registerScope() {}, registerMembership() {}, async has() {},
      async audit(_user: string, _action: string, target: string) { audited.push(target); } };
    const registry = new PluginRegistry();
    registry.register({ id: pluginId, name: "Search fixture", version: "1.0.0", scope: "workspace", contributions: { recordKinds: {
      patient: { label: "Pessoa", schema: { type: "object", properties: { display_name: { type: "string" }, cpf: { type: "string" },
        assigned_professional_ids: { type: "array", items: { type: "string", recordKind: "professional" } } } },
        initial: "active", transitions: { active: [] }, example: {}, resourceScoped: true,
        sensitiveFields: ["display_name", "cpf", "assigned_professional_ids"], searchableFields: ["display_name", "cpf"] },
      professional: { label: "Profissional", schema: { type: "object", properties: { display_name: { type: "string" } } },
        initial: "active", transitions: { active: [] }, example: {} },
    } } });
    const service = new ExtensionRecords(db as never, access as never, registry, new DocumentScanner());
    Object.assign(service, { async canRecord(_user: string, _plugin: string, _kind: string, recordId: string) {
      return recordId === records[50]!.id || recordId === records[100]!.id;
    } });

    const result = await service.list(pluginId, workspaceId, "unit-reader", "123 456", "patient", "assigned_professional_ids", [professionalId]);
    assert.equal(queries.length, 2);
    assert.deepEqual(result.map((record) => record.id), [records[100]!.id]);
    assert.deepEqual(audited, [records[50]!.id, records[100]!.id]);
  } finally {
    if (previousKey === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
    else process.env.ORBIT_DATA_ENCRYPTION_KEY = previousKey;
  }
});
