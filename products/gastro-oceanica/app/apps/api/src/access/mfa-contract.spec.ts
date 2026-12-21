import "reflect-metadata";
import assert from "node:assert/strict";
import { test } from "node:test";
import { HttpException } from "@nestjs/common";
import { MfaService } from "./mfa";
import type { Db } from "../db";

function fixture(count: number) {
  const statements: string[] = [];
  let sent = 0;
  const client = {
    async query(sql: string) {
      statements.push(sql);
      if (sql.includes("SELECT email,email_verified,mfa_enabled,session_version")) {
        return { rows: [{ email: "person@example.test", email_verified: true, mfa_enabled: true, session_version: 2 }] };
      }
      if (sql.includes("SELECT count(*)::text AS count FROM auth_mfa_challenges")) return { rows: [{ count: String(count) }] };
      return { rows: [] };
    },
    release() { statements.push("RELEASE"); },
  };
  const db = { pool: { async connect() { return client; } } } as unknown as Db;
  const service = new MfaService(db, {
    async send() {},
    async sendMessage() { sent++; return {}; },
  });
  return { service, statements, sent: () => sent };
}

test("MFA issuance serializes and enforces the inclusive hourly limit per account and purpose", async () => {
  const { service, statements, sent } = fixture(5);
  await assert.rejects(() => service.requestLogin("00000000-0000-4000-8000-000000000001"), (error: unknown) =>
    error instanceof HttpException && error.getStatus() === 429);
  assert.ok(statements.some((sql) => sql.includes("pg_advisory_xact_lock")));
  assert.ok(statements.some((sql) => sql.includes("created_at>=now()-interval '1 hour'")));
  assert.equal(statements.some((sql) => sql.includes("INSERT INTO auth_mfa_challenges")), false);
  assert.equal(sent(), 0);
});

test("MFA issuance removes challenge data older than the shared 30-day retention period", async () => {
  const { service, statements, sent } = fixture(4);
  const result = await service.requestLogin("00000000-0000-4000-8000-000000000001");
  assert.ok(result.challenge_id);
  assert.ok(statements.some((sql) => sql.includes("DELETE FROM auth_mfa_challenges WHERE created_at < now()-make_interval(days => $1)")));
  assert.ok(statements.some((sql) => sql.includes("INSERT INTO auth_mfa_challenges")));
  assert.equal(statements.includes("COMMIT"), true);
  assert.equal(sent(), 1);
});

test("MFA issuance rejects a previously authenticated session version after account changes", async () => {
  const { service, statements, sent } = fixture(0);
  await assert.rejects(() => service.requestLogin("00000000-0000-4000-8000-000000000001", 1),
    (error: unknown) => error instanceof HttpException && error.getStatus() === 401);
  assert.equal(statements.some(sql => sql.includes("INSERT INTO auth_mfa_challenges")), false);
  assert.ok(statements.includes("ROLLBACK"));
  assert.equal(sent(), 0);
});
