import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import test from 'node:test';

test('webhook event-version migration is additive and safe for existing columns', async () => {
  const sql = await readFile(resolve(__dirname, '../../sql/migrations/214_webhook_event_version.sql'), 'utf8');
  assert.match(sql, /ALTER TABLE webhook_events\s+ADD COLUMN IF NOT EXISTS event_version integer NOT NULL DEFAULT 1\s+CHECK \(event_version > 0\)/i);
  assert.doesNotMatch(sql, /\b(DROP|DELETE|TRUNCATE|UPDATE|RENAME)\b/i);
});

test('MFA recent-challenge index is added without replacing existing data or constraints', async () => {
  const sql = await readFile(resolve(__dirname, '../../sql/migrations/215_auth_mfa_recent_index.sql'), 'utf8');
  assert.match(sql, /CREATE INDEX IF NOT EXISTS auth_mfa_challenges_recent_idx\s+ON auth_mfa_challenges\(user_id,purpose,created_at DESC\)/i);
  assert.doesNotMatch(sql, /\b(DROP|DELETE|TRUNCATE|UPDATE|RENAME)\b/i);
});
