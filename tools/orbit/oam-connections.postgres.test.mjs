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
const {architectureSnapshot} = load('./src/architecture-observability.ts', entry);

test('R21 · OAM attributes nine connections to selected runs without counting unready hybrid retrieval', {timeout:60000}, async t => {
  const pool = await isolatedPostgres(t);
  const client = await pool.connect();
  const query = async (sql,args) => (await client.query(sql,args)).rows;
  try {
    await client.query('BEGIN');
    for (const file of ['schema.sql','pre-022-compat.sql']) {
      await client.query(await readFile(join(api,'sql',file),'utf8'));
    }
    await applyVersionedMigrations(client,join(api,'sql/migrations'));
    // Temporary tables preserve actual column types without creating users, cards or runs.
    for (const table of ['context_run_manifests','context_manifest_verifications','context_bridge_events']) {
      await query(`CREATE TEMP TABLE ${table} ON COMMIT DROP AS SELECT * FROM public.${table} WHERE false`);
    }
    const card = randomUUID(), run = randomUUID(), project = randomUUID();
    const compiledHash = 'a'.repeat(64), estimator = 'utf8-bytes-upper-bound/1';
    async function add(algorithm,bytes,status='ready',runId=run) {
      const id = randomUUID();
      const manifest = {configuration:{
        contextCompilation:{status,compiledHash,metrics:{estimator,originalSourceCount:1,originalEligibleEstimatedTokens:bytes}},
        knowledgeRetrieval:{algorithm,status:'matched',selected:[{id:'selected'}],
          compilationDecisions:[{blockId:'selected',originalEstimatedTokens:bytes},{blockId:'other',originalEstimatedTokens:100}]}
      },body:'private-fixture-data'};
      await query(`INSERT INTO context_run_manifests(id,queue,run_id,card_id,project_id,card_revision,created_at,manifest)
        VALUES($1,'card_runs',$2,$3,$4,1,now(),$5)`,[id,runId,card,project,manifest]);
      return id;
    }
    const manifest = await add('orbit-bm25/1',3);
    await add('orbit-bm25-graph/1',5);
    await add('orbit-bm25-semantic/1',7);
    await add('orbit-bm25-semantic/1',11,'blocked');
    await add('orbit-bm25-semantic/1',13,'ready',randomUUID());
    const delivery = {boundary:'codex_cli_stdin',estimator,compiledHash,envelopeHash:'b'.repeat(64),
      compiledEstimatedTokens:4,envelopeEstimatedTokens:6};
    await query(`INSERT INTO context_manifest_verifications(id,manifest_id,phase,status,observed_at,observation)
      VALUES($1,$2,'delivered','compatible',now(),$3)`,[randomUUID(),manifest,{delivery}]);
    for (const [phase,size] of [['bridge_created',0],['response_prepared',12],['response_emitted',12]]) {
      await query(`INSERT INTO context_bridge_events(id,queue,run_id,card_id,project_id,card_revision,phase,returned_bytes,response_hash,observed_at)
        VALUES($1,'card_runs',$2,$3,$4,1,$5,$6,$7,now())`,[randomUUID(),run,card,project,phase,size,size?compiledHash:null]);
    }
    const snapshot = cardScope => architectureSnapshot({query},card,run,{hours:1,product:'forge',cardScope});
    const result = await snapshot([card]);
    assert.equal(result.status,'available');
    assert.doesNotMatch(JSON.stringify(result),/private-fixture-data/);
    assert.equal(result.connections.length,9);
    const byEdge = Object.fromEntries(result.connections.map(row=>[row.edge,[row.operations,row.bytes]]));
    assert.deepEqual(byEdge,{
      'ce>cc':[3,15], 'cc>manifest':[3,null], 'cc>orchestrator':[1,4], 'orchestrator>codex':[1,6],
      'manifest>bridge':[1,null], 'bridge>mcp':[1,12], 'lexical>ce':[1,3], 'graph>ce':[1,5], 'hybrid>cc':[1,7],
    });
    const denied = await snapshot([randomUUID()]);
    assert.equal(denied.status,'available');
    assert.deepEqual(denied.connections,[]);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});
