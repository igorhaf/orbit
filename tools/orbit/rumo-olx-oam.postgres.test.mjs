import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {summarize} from './observability.mjs';
import {isolatedPostgres} from './pg16-fixture.mjs';

const api=fileURLToPath(new URL('../../products/rumo/app/apps/api/',import.meta.url));
const local=createRequire(join(api,'package.json'));
const {require:load}=local('tsx/cjs/api');
const {migrateVersions}=load('./src/migrations.ts',join(api,'package.json'));
const {IntegrationObservationCollector}=load('./src/integration-observation-collector.ts',join(api,'package.json'));
const {rumoNativeSnapshot}=load('./src/rumo-marketplace-observability.ts',join(api,'package.json'));

test('R20 · Rumo entrega os três resultados de sessão ao OAM com controle de escopo',async t=>{
  const pool=await isolatedPostgres(t);
  for(const file of ['schema.sql','pre-022-compat.sql']){
    await pool.query(await readFile(join(api,'sql',file),'utf8'));
  }
  await migrateVersions(pool);
  const db={query:async(sql,params)=>(await pool.query(sql,params)).rows};
  const ledger=new IntegrationObservationCollector(db);
  const filters={component:'olx_session_check',subsystem:'integrations',hours:24};
  const snapshot=async(extra={})=>rumoNativeSnapshot(db,{...filters,...extra});
  const empty=await snapshot();
  assert.deepEqual(empty.events,[]);
  assert.deepEqual(empty.metrics,[]);

  const observedAt=new Date(Date.now()-60000).toISOString();
  for(const [statusCode,operationResult] of [[200,'valid'],[302,'expired'],[null,'unknown']]){
    ledger.record({
      id:randomUUID(),component:filters.component,method:'GET',observedAt,attempt:1,
      durationMs:10,statusCode,requestBytes:null,responseBytes:null,
      failed:statusCode!==200,operationResult
    });
  }
  await ledger.flush();
  const {events,metrics}=await snapshot();
  assert.deepEqual(events.map(row=>row.phase).sort(),['session_check_expired','session_check_unknown','session_check_valid']);
  assert.equal(metrics.length,1);
  const counters=metrics[0].operationCounters;
  for(const name of ['sessionCheckValid','sessionCheckExpired','sessionCheckUnknown']){
    assert.equal(counters[name].sum,1);
    assert.equal(counters[name].known,3);
  }
  const summary=summarize({
    schema:'orbit-observability/1',status:'partial',events,metrics,sampleLimit:100,
    sourceStatus:{rumoNative:'available'},metricSourceStatus:{rumoNative:'available'}
  },24);
  assert.equal(summary.status,'partial');
  assert.equal(summary.componentObservations.length,1);
  const component=summary.componentObservations[0];
  assert.equal(component.product,'rumo');
  assert.equal(component.component,filters.component);
  assert.equal(component.events,3);
  assert.equal(component.failures,2);
  const restricted=await snapshot({cardScope:[randomUUID()]});
  assert.deepEqual(restricted.events,[]);
  assert.deepEqual(restricted.metrics,[]);
});
