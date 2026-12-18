import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Pool } from "pg";
import { contextRetentionPolicy } from "../../execution/context-retention";
import { ORBIT_KNOWLEDGE_RETENTION_INTERVAL_MS, ORBIT_KNOWLEDGE_RETENTION_SQL, OrbitKnowledgeRetentionService } from "./knowledge-retention";

class MockRetentionDb {
  calls = 0;
  failNext = false;

  async query(sql: string) {
    this.calls += 1;
    assert.equal(sql, ORBIT_KNOWLEDGE_RETENTION_SQL);
    if (this.failNext) {
      this.failNext = false;
      throw new Error("temporary database failure");
    }
    return [];
  }
}

function withFakeInterval(run: (state: { callback?: () => void; delay?: number; unref: boolean; cleared: boolean }) => Promise<void>) {
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  const state: { callback?: () => void; delay?: number; unref: boolean; cleared: boolean } = { unref: false, cleared: false };
  const fakeTimer = { unref() { state.unref = true; } } as unknown as NodeJS.Timeout;
  globalThis.setInterval = ((callback: (...args: unknown[]) => void, delay?: number) => {
    state.callback = callback as () => void;
    state.delay = delay;
    return fakeTimer;
  }) as typeof globalThis.setInterval;
  globalThis.clearInterval = ((timer: NodeJS.Timeout) => {
    assert.equal(timer, fakeTimer);
    state.cleared = true;
  }) as typeof globalThis.clearInterval;
  return run(state).finally(() => {
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
  });
}

test("retention purges immediately and daily without consulting embeddings configuration", async () => {
  await withFakeInterval(async (timer) => {
    const db = new MockRetentionDb();
    const service = new OrbitKnowledgeRetentionService(db as never);
    service.onModuleInit();
    await service.purgeExpiredVectors();
    assert.equal(db.calls, 1, "the initial sweep is deduplicated with an explicit concurrent call");
    assert.equal(timer.delay, ORBIT_KNOWLEDGE_RETENTION_INTERVAL_MS);
    assert.equal(timer.unref, true);

    timer.callback?.();
    await service.purgeExpiredVectors();
    assert.equal(db.calls, 2, "the daily cycle runs even without any retrieval call");
    service.onModuleDestroy();
    assert.equal(timer.cleared, true);
  });
});

test("failed retention sweep is logged, releases its lock, and can retry next cycle", async () => {
  await withFakeInterval(async (timer) => {
    const db = new MockRetentionDb();
    db.failNext = true;
    const service = new OrbitKnowledgeRetentionService(db as never);
    const logged: unknown[][] = [];
    (service as unknown as { logger: { error(...args: unknown[]): void } }).logger = { error: (...args) => logged.push(args) };
    service.onModuleInit();
    await assert.rejects(service.purgeExpiredVectors(), /temporary database failure/);
    assert.equal(db.calls, 1);
    assert.deepEqual(logged, [["Could not purge expired Orbita embedding vectors; the next scheduled cycle will retry."]],
      "log only the generic retry message, without database error or stack details");

    timer.callback?.();
    await service.purgeExpiredVectors();
    assert.equal(db.calls, 2, "failure does not retain the in-flight guard, so the next daily cycle retries");
    service.onModuleDestroy();
    assert.equal(timer.cleared, true);
  });
});

test("retention expires only idle vector cache rows and preserves immutable evidence in PostgreSQL", async t => {
  if (!process.env.DATABASE_URL) { t.skip("DATABASE_URL necessário para schema temporário"); return; }
  const schema = `context_retention_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new Pool({ connectionString: process.env.DATABASE_URL });
  let created = false;
  let pool: Pool | undefined;
  try {
    await admin.query(`CREATE SCHEMA ${schema}`);
    created = true;
    pool = new Pool({ connectionString: process.env.DATABASE_URL, options: `-c search_path=${schema}` });
    await pool.query('CREATE TABLE workspaces(id uuid PRIMARY KEY)');
    const migrations = resolve(__dirname, '../../../sql/migrations');
    await pool.query(await readFile(resolve(migrations, '144_orbit_knowledge_embeddings.sql'), 'utf8'));
    await pool.query(await readFile(resolve(migrations, '160_context_manifests.sql'), 'utf8'));
    const workspace = randomUUID();
    await pool.query('INSERT INTO workspaces(id) VALUES($1)', [workspace]);
    const vector = JSON.stringify(Array.from({length: 1536}, () => 0));
    const expiry = contextRetentionPolicy.embeddingCache.expireAfterIdleDays;
    for (const [hash, age] of [['a'.repeat(64), expiry+1], ['b'.repeat(64), expiry-1]] as const) {
      await pool.query(`INSERT INTO orbit_knowledge_embeddings(workspace_id,owner_plugin_id,collection_id,model,content_hash,dimensions,embedding,updated_at) VALUES($1,'fixture','fixture','text-embedding-3-small',$2,1536,$3::jsonb,now()-make_interval(days=>$4::int))`, [workspace, hash, vector, age]);
    }
    const service = new OrbitKnowledgeRetentionService({query: async (sql: string) => (await pool!.query(sql)).rows} as never);
    await service.purgeExpiredVectors();
    await service.purgeExpiredVectors();
    assert.deepEqual((await pool.query('SELECT content_hash FROM orbit_knowledge_embeddings')).rows, [{content_hash:'b'.repeat(64)}]);
    for(const table of ['context_run_manifests','context_manifest_verifications'])await assert.rejects(pool.query(`TRUNCATE ${table} CASCADE`), /immutable/i);
  } finally {
    try { await pool?.end(); if (created) await admin.query(`DROP SCHEMA ${schema} CASCADE`); }
    finally { await admin.end(); }
  }
});
