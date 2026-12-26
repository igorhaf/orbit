import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {isolatedPostgres} from './pg16-fixture.mjs';

const api = fileURLToPath(new URL('../../forge/app/apps/api/', import.meta.url));
const entry = join(api, 'package.json');
const {require: load} = createRequire(entry)('tsx/cjs/api');
const {applyVersionedMigrations} = load('./src/migrations.ts', entry);
const {IntegrationObservationCollector} = load('./src/integration-observation-collector.ts', entry);
const {persistRuntimeResourceSample} = load('./src/runtime-resource-history.ts', entry);
const inventory = new URL('../../Data Doc/Backup de Documentos/GOAL_003/V4/recibos/P10_INVENTARIO_CANDIDATOS.json', import.meta.url);

test('P16 | collectors preserve non-telemetry rows and the 30-day boundary across asynchronous receipts', {timeout:60000}, async t => {
  const pool = await isolatedPostgres(t);
  const client = await pool.connect();
  const query = async (sql,args) => (await client.query(sql,args)).rows;
  try {
    await query('BEGIN');
    for (const name of ['schema.sql','pre-022-compat.sql']) await query(await readFile(join(api,'sql',name),'utf8'));
    await applyVersionedMigrations(client,join(api,'sql/migrations'));
    const {classification} = JSON.parse(await readFile(inventory,'utf8'));
    const tables = group => Object.keys(classification).filter(k=>classification[k].group===group);
    const keep = ['review_required','context_immutable','discovery_append_only','card_history','domain_authorization_reference']
      .flatMap(tables).concat('workspace_identities');
    assert.equal(tables('review_required').length,13);
    assert.equal(keep.length,29);
    const expire = tables('existing_operational_30d').concat('runtime_resource_samples');
    assert.equal(expire.length,7);
    for (const name of [...keep,...expire]) assert.match(name,/^[a-z_]+$/);

    // Shadow domain sources with old sentinels. No permission to prune follows from a read window.
    for (const name of keep) {
      await query(`CREATE TEMP TABLE ${name} AS SELECT gen_random_uuid() id,now()-interval '90 days' observed_at`);
    }
    // Exercise the current column types and the real INSERT/DELETE statements.
    for (const name of expire) {
      await query(`CREATE TEMP TABLE ${name} AS TABLE public.${name} WITH NO DATA`);
      if (name==='runtime_resource_samples') {
        await query(`ALTER TABLE ${name} ADD PRIMARY KEY(instance_id,bucket)`);
        await query(`INSERT INTO ${name}(instance_id,bucket,observed_at)
          SELECT gen_random_uuid(),d,d FROM (VALUES(now()-interval '31 days'),(now()-interval '30 days')) v(d)`);
      } else {
        await query(`ALTER TABLE ${name} ADD PRIMARY KEY(id)`);
        await query(`INSERT INTO ${name}(id,observed_at) VALUES
          (gen_random_uuid(),now()-interval '31 days'),(gen_random_uuid(),now()-interval '30 days')`);
      }
    }
    const collector = new IntegrationObservationCollector({query});
    const [a,b] = [randomUUID(),randomUUID()];
    const receipt = (runId,component) => ({id:randomUUID(),component,method:'POST',attempt:1,runId,
      observedAt:new Date().toISOString(),durationMs:7,statusCode:200,requestBytes:8,responseBytes:13,failed:false});
    const first = receipt(a,'forge_gateway'), second = receipt(b,'workspace_gateway');
    collector.record(first);
    first.runId = b;
    collector.record(second);
    collector.record(second);
    for (const component of ['credential_migration','credential_migration_api']) {
      collector.record({...receipt(undefined,component),method:'GET',requestBytes:null,responseBytes:null});
    }
    await collector.flush();
    await collector.onModuleDestroy();
    await persistRuntimeResourceSample({query},randomUUID(),{
      observedAt:new Date().toISOString(),rssBytes:12345,cpuUserMicros:12,cpuSystemMicros:5,io:{readBytes:10,writeBytes:2}
    });
    for (const name of expire) {
      const [row] = await query(`SELECT count(*) FILTER (WHERE observed_at<now()-interval '30 days')::int expired,
        count(*) FILTER (WHERE observed_at=now()-interval '30 days')::int boundary FROM ${name}`);
      assert.deepEqual(row,{expired:0,boundary:1},name);
    }
    for (const name of keep) assert.equal((await query(`SELECT * FROM ${name}`)).length,1,name);
    const rows = await query(`SELECT id,component,gateway_run_id,request_bytes,response_bytes FROM integration_transport_observations
      WHERE observed_at>now()-interval '1 hour'`);
    assert.equal(rows.length,4);
    assert.equal(rows.find(r=>r.id===first.id).gateway_run_id,a);
    assert.equal(rows.find(r=>r.id===second.id).gateway_run_id,b);
    for (const component of ['credential_migration','credential_migration_api']) {
      const row = rows.find(r=>r.component===component);
      assert.deepEqual([row.gateway_run_id,row.request_bytes,row.response_bytes],[null,null,null]);
    }
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});
