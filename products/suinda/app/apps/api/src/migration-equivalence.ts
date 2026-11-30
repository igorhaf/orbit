/**
 * Explicit, byte-verified aliases for migration files that were independently
 * named in product histories. Never infer equivalence from SQL formatting or
 * schema shape: a group is usable only while its pinned SHA-256 still matches.
 */
export const migrationEquivalenceGroups = [
  { checksum: 'b8f28366731186399eaa5e7fc8049b9c9b78c6e161fb15bfae07b84655880707', versions: ['143_prompt_run_multiple_agents.sql', '146_prompt_run_multiple_agents.sql', '155_prompt_run_multiple_agents.sql'] },
  { checksum: '2bddb5b3efe5d9cb6bd6268bdd67141e381481ee09dd33ffc9da7a31e8f513cd', versions: ['147_plugin_webhook_events.sql', '150_plugin_webhook_events.sql', '191_plugin_domain_webhook_events.sql'] },
  { checksum: 'add5b10d1750b94d55fc4e481d365e54b626505370c49f20fa5babbecc0f16a6', versions: ['152_auth_mfa.sql', '154_auth_mfa.sql'] },
  { checksum: '873eb468d48a8487d6b27502ec436c20768ed6fcdbe74f386425ac5f01f5b06b', versions: ['144_record_attachments.sql', '155_record_attachments.sql'] },
  { checksum: '985d10aad74fe540026d151a8b82a6bf5b93b6f837fbf80b73aa598d0bb7687b', versions: ['145_auth_email_change.sql', '213_auth_email_change.sql', '150_auth_email_change.sql'] },
  { checksum: 'f041a62c37fc1d5b619a5555580d6b68b1d379979ed77d070258bf9388ea00b6', versions: ['151_orbit_knowledge_embeddings.sql', '144_orbit_knowledge_embeddings.sql', '147_orbit_knowledge_embeddings.sql', '203_orbit_knowledge_embeddings.sql'] },
  { checksum: 'ad7254e10b1b357b5c27c0853d6a5fd20f92c081829dbfa682e133d1fc385b0f', versions: ['152_orbit_knowledge_embedding_retention.sql', '145_orbit_knowledge_embedding_retention.sql', '148_orbit_knowledge_embedding_retention.sql', '204_orbit_knowledge_embedding_retention.sql'] },
  { checksum: '58fca6d7d42b8329efd21a5f23bf1aa44b864202489a6c1d5a3cf8855e52a5f2', versions: ['153_orbit_webhooks.sql', '146_orbit_webhooks.sql', '149_orbit_webhooks.sql', '163_generic_webhooks.sql'] },
  { checksum: '1cd3783054d4101e5b09726003696ee9f0c9131d9777b56581a99c5853a5b8c2', versions: ['155_webhook_event_types_reject_nulls.sql', '148_webhook_event_types_reject_nulls.sql', '151_webhook_event_types_reject_nulls.sql', '192_webhook_event_types_reject_nulls.sql'] },
  { checksum: '9cabcbdf41c9a8783d2443731ae3626021049fee531e95f84156068a2884b770', versions: ['158_auth_mfa_session_version.sql', '153_auth_mfa_session_version.sql', '152_auth_mfa_session_version.sql', '155_auth_mfa_session_version.sql'] },
  { checksum: '47b78800dd74e906db9743c75cc4f1b86735f8bd46a05c85a6c01cb04c12dc05', versions: ['159_auth_social_login.sql', '154_auth_social_login.sql', '156_auth_social_login.sql'] },
  { checksum: 'e7000a98bf8cf86e0eecaf00222b34f041228189779d257857f1adb77f307c8a', versions: ['160_workspace_branding.sql', '156_workspace_branding.sql', '157_workspace_branding.sql', '176_workspace_branding.sql'] },
  { checksum: '4f8f78ee10f2d546fad672dfd0c8c4cd10bb7c5cc3e17f30403368452188b804', versions: ['149_notification_email_delivery.sql', '216_notification_email_delivery.sql'] },
  { checksum: '4d00767d9d0f8a6ecae419ff72369c40013618b54d2bbd9d9152281516ef25e2', versions: ['150_notification_web_push.sql', '217_notification_web_push.sql'] },
] as const;

/**
 * Explicit checksum transitions for migrations that were safely retired from
 * clean product installs after their domain schema moved to an opt-in plugin.
 * The stored ledger value is preserved; only this exact old/current pair is
 * accepted, and no SQL is reapplied for an already-recorded migration.
 */
export const migrationChecksumReplacements = [
  {
    version: '225_cms_toolkit.sql',
    previousChecksum: 'a894c83641b7ddc226d8c084891238a1256dbe3adac1580ff14cd094e103e023',
    currentChecksum: 'e959fe7f4298ccf4df3347d78a8f760d37aeeb5582325523e9b72b8ba35eae47',
  },
] as const;

export function acceptsAppliedMigrationChecksumReplacement(version: string, appliedChecksum: string, currentChecksum: string): boolean {
  return migrationChecksumReplacements.some(replacement => replacement.version === version
    && replacement.previousChecksum === appliedChecksum && replacement.currentChecksum === currentChecksum);
}

export interface MigrationLedgerClient {
  query(sql: string, params?: unknown[]): Promise<{ rows: Array<{ version?: unknown; checksum?: unknown }> }>;
}

/** Returns an already applied, explicitly equivalent filename, if present. */
export async function findAppliedEquivalentMigration(
  client: MigrationLedgerClient,
  version: string,
  checksum: string,
): Promise<string | null> {
  const group = migrationEquivalenceGroups.find(item => (item.versions as readonly string[]).includes(version));
  if (!group) return null;
  if (checksum !== group.checksum) {
    throw new Error(`Registered migration equivalence checksum changed: ${version}`);
  }
  const equivalents = (group.versions as readonly string[]).filter(item => item !== version);
  const result = await client.query(
    'SELECT version,checksum FROM schema_migrations WHERE version = ANY($1::text[])',
    [equivalents],
  );
  const applied = result.rows.filter(row => equivalents.includes(String(row.version)));
  if (applied.length === 0) return null;
  for (const row of applied) {
    if (row.checksum !== group.checksum) {
      throw new Error(`Applied migration alias checksum mismatch: ${String(row.version)}`);
    }
  }
  return String(applied[0].version);
}
