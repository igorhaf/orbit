import assert from 'node:assert/strict';
import test from 'node:test';
import { acceptsAppliedMigrationChecksumReplacement, findAppliedEquivalentMigration, migrationChecksumReplacements, migrationEquivalenceGroups } from './migration-equivalence';

const emailChangeChecksum = '985d10aad74fe540026d151a8b82a6bf5b93b6f837fbf80b73aa598d0bb7687b';

test('accepts only checksum-pinned migration transitions', () => {
  for (const replacement of migrationChecksumReplacements) {
    assert.equal(acceptsAppliedMigrationChecksumReplacement(replacement.version, replacement.previousChecksum, replacement.currentChecksum), true);
    assert.equal(acceptsAppliedMigrationChecksumReplacement(replacement.version, replacement.previousChecksum, '0'.repeat(64)), false);
    assert.equal(acceptsAppliedMigrationChecksumReplacement(`${replacement.version}.other`, replacement.previousChecksum, replacement.currentChecksum), false);
    assert.equal(acceptsAppliedMigrationChecksumReplacement(replacement.version, '0'.repeat(64), replacement.currentChecksum), false);
  }
});

test('finds only explicitly registered and checksum-identical migration aliases', async () => {
  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  const client = {
    async query(sql: string, params?: unknown[]) {
      queries.push({ sql, params });
      return { rows: [{ version: '145_auth_email_change.sql', checksum: emailChangeChecksum }] };
    },
  };
  assert.equal(await findAppliedEquivalentMigration(client, '213_auth_email_change.sql', emailChangeChecksum), '145_auth_email_change.sql');
  assert.equal(queries.length, 1);
  assert.deepEqual(queries[0].params, [['145_auth_email_change.sql', '150_auth_email_change.sql']]);
});

test('does not infer an alias for an unregistered filename', async () => {
  let queried = false;
  const client = { async query() { queried = true; return { rows: [] }; } };
  assert.equal(await findAppliedEquivalentMigration(client, '999_unreviewed.sql', 'a'.repeat(64)), null);
  assert.equal(queried, false);
});

test('recognizes every checksum-pinned alias registered across product histories', async () => {
  for (const group of migrationEquivalenceGroups) {
    assert.ok(group.versions.length > 1);
    assert.equal(new Set(group.versions).size, group.versions.length);
    for (const version of group.versions) {
      const equivalents = group.versions.filter(filename => filename !== version);
      const client = { async query(_sql: string, params: unknown[] = []) {
        assert.deepEqual(params, [equivalents]);
        return { rows: [{ version: equivalents[0], checksum: group.checksum }] };
      } };
      assert.equal(await findAppliedEquivalentMigration(client, version, group.checksum), equivalents[0]);
    }
  }
});

test('registers byte-identical email and web-push delivery migration aliases', () => {
  assert.deepEqual(
    migrationEquivalenceGroups.find(group => (group.versions as readonly string[]).includes('149_notification_email_delivery.sql')),
    {
      checksum: '4f8f78ee10f2d546fad672dfd0c8c4cd10bb7c5cc3e17f30403368452188b804',
      versions: ['149_notification_email_delivery.sql', '216_notification_email_delivery.sql'],
    },
  );
  assert.deepEqual(
    migrationEquivalenceGroups.find(group => (group.versions as readonly string[]).includes('150_notification_web_push.sql')),
    {
      checksum: '4d00767d9d0f8a6ecae419ff72369c40013618b54d2bbd9d9152281516ef25e2',
      versions: ['150_notification_web_push.sql', '217_notification_web_push.sql'],
    },
  );
});

test('fails closed if an equivalent file or recorded alias changes checksum', async () => {
  const client = { async query() { return { rows: [{ version: '145_auth_email_change.sql', checksum: '0'.repeat(64) }] }; } };
  await assert.rejects(
    findAppliedEquivalentMigration(client, '213_auth_email_change.sql', emailChangeChecksum),
    /Applied migration alias checksum mismatch/,
  );
  await assert.rejects(
    findAppliedEquivalentMigration(client, '213_auth_email_change.sql', '0'.repeat(64)),
    /Registered migration equivalence checksum changed/,
  );
});

test('checks every applied alias before accepting a historical equivalence', async () => {
  const client = {
    async query() {
      return { rows: [
        { version: '145_auth_email_change.sql', checksum: emailChangeChecksum },
        { version: '150_auth_email_change.sql', checksum: '0'.repeat(64) },
      ] };
    },
  };
  await assert.rejects(
    findAppliedEquivalentMigration(client, '213_auth_email_change.sql', emailChangeChecksum),
    /Applied migration alias checksum mismatch: 150_auth_email_change\.sql/,
  );
});
