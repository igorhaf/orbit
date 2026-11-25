import assert from "node:assert/strict";
import test from "node:test";
import { gastroRolePresets } from "./gastro-role-presets";

test("Gastro administrative role presets stay within their module permissions", () => {
  assert.equal(new Set(gastroRolePresets.map((preset) => preset.id)).size, gastroRolePresets.length);
  for (const preset of gastroRolePresets) {
    assert.match(preset.id, /^gastro_[a-z_]+$/);
    assert.ok(preset.permissions.length > 0);
    assert.ok(preset.permissions.every((permission) =>
      ["plugin.gastro-clinic.", "plugin.gastro-finance.", "plugin.gastro-inventory.", "plugin.gastro-reports."].some(prefix => permission.startsWith(prefix)),
    ));
    assert.ok(!preset.permissions.includes("access.manage"));
    assert.ok(!preset.permissions.some(permission => /clinical\.|codex|software-development/.test(permission)));
  }
  for (const preset of gastroRolePresets) for (const permission of preset.permissions.filter(item => item.endsWith(".write"))) {
    const readPermission = permission.startsWith("plugin.gastro-clinic.")
      ? "plugin.gastro-clinic.read"
      : permission.replace(/\.write$/, ".read");
    assert.ok(preset.permissions.includes(readPermission), `${preset.id} has read access for ${permission}`);
  }
});

test("Gastro reception preset has only the administrative record permissions it names", () => {
  const preset = gastroRolePresets.find(item => item.id === "gastro_reception_operator");
  assert.ok(preset);
  assert.deepEqual(preset.permissions, [
    "plugin.gastro-clinic.read",
    "plugin.gastro-clinic.patient.write",
    "plugin.gastro-clinic.appointment.write",
    "plugin.gastro-clinic.appointment_waitlist.write",
    "plugin.gastro-clinic.schedule_block.write",
  ]);
  assert.ok(!preset.permissions.includes("plugin.gastro-clinic.write"));
  assert.ok(!preset.permissions.some(permission => /clinical|encounter|professional|service_catalog|insurance|communication|specialty/.test(permission)));
});

test("Gastro team catalog preset grants only read and team catalog administration", () => {
  const preset = gastroRolePresets.find(item => item.id === "gastro_team_catalog_operator");
  assert.ok(preset);
  assert.deepEqual(preset.permissions, ["plugin.gastro-clinic.read", "plugin.gastro-clinic.team_catalog.write"]);
  assert.ok(!preset.permissions.includes("plugin.gastro-clinic.write"));
  assert.ok(!preset.permissions.some(permission => /clinical|patient|appointment|professional|service_catalog|insurance|communication/.test(permission)));
});
