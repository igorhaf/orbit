import assert from 'node:assert/strict';
import test from 'node:test';

// Point every configured source at a nonexistent file: this test never reads host credentials.
for (const suffix of ['DEV', 'PROD', 'SAFDOULAS', 'SUINDA', 'GASTRO', 'RUMO']) {
  process.env[`ORBIT_WORKSPACE_RAG_ENV_${suffix}`] = '/nonexistent/orbit-rag-test.env';
}

test('monitoring includes only runtimes declaring AI and handles unavailable sources', async () => {
  const { RagMonitoringService } = await import('./rag-monitoring');
  const result = await new RagMonitoringService().overview() as { environments: Array<{ id: string; status: string; ai: { enabled: boolean | null } }> };
  assert.deepEqual(result.environments.map(item => item.id), ['dev', 'prod', 'rumo']);
  assert.ok(result.environments.every(item => item.status === 'unavailable' && item.ai.enabled === null));
});

test('monitoring requires an explicit enabled plugin and fails closed for unknown state', async () => {
  const { monitoringAiEnabled } = await import('./rag-monitoring');
  assert.equal(monitoringAiEnabled({ status: 'available', enabled: true }), true);
  assert.equal(monitoringAiEnabled({ status: 'available', enabled: false }), false);
  assert.equal(monitoringAiEnabled({ status: 'available' }), null);
  assert.equal(monitoringAiEnabled({ status: 'unavailable', enabled: true }), null);
});

test('AI-free runtimes never read their environment or connect', async () => {
  const { inspectRuntime } = await import('./rag-monitoring');
  for (const [id, database] of [['safdoulas', 'safdoulas_native'], ['suinda', 'suinda_native'], ['gastro-oceanica', 'orbit_gastro_oceanica']] as const) {
    let readFileCalls = 0;
    let createPoolCalls = 0;
    const dependencies = {
      readFile: (async () => { readFileCalls++; return `DATABASE_URL=postgres://test:test@localhost:5432/${database}`; }) as never,
      createPool: (() => {
        createPoolCalls++;
        return { connect: async () => ({ query: async () => ({ rows: [] }), release() {} }), end: async () => {} };
      }) as never,
    };
    const result = await inspectRuntime(id, dependencies);
    assert.equal(readFileCalls, 0, `${id} must not read its environment`);
    assert.equal(createPoolCalls, 0, `${id} must not create a pool`);
    assert.equal(result.databaseConnected, false);
    assert.equal(result.ai.enabled, false);
  }
});

test('RAG queries follow the AI plugin default, explicit settings, and read failures', async () => {
  const { inspectRuntime } = await import('./rag-monitoring');
  for (const state of [false, undefined, 'error', true] as const) {
    const queries: string[] = [];
    const client = {
      async query(sql: string) {
        queries.push(sql);
        if (sql.includes("SELECT enabled FROM plugin_settings")) {
          if (state === 'error') throw new Error('unavailable');
          return { rows: state === undefined ? [] : [{ enabled: state }] };
        }
        return { rows: [{}] };
      },
      release() {},
    };
    const dependencies = {
      readFile: (async () => 'DATABASE_URL=postgres://test:test@localhost:5432/orbit_native_dev') as never,
      createPool: (() => ({ connect: async () => client, end: async () => {} })) as never,
    };
    const result = await inspectRuntime('dev', dependencies);
    assert.equal(result.ai.enabled, state === 'error' ? null : state === undefined ? true : state);
    assert.equal(queries.some(sql => sql.includes('FROM context_run_manifests')), state === true || state === undefined);
    assert.equal(result.projectRetrieval.status, state === false || state === 'error' ? 'unavailable' : 'available');
    assert.equal(queries[0], 'BEGIN READ ONLY');
  }
});


test('Rumo uses its configured environment and rejects a different database', async () => {
  const { inspectRuntime } = await import('./rag-monitoring');
  for (const database of ['orbit_rumo', 'orbit_native_dev']) {
    let path: unknown;
    let pools = 0;
    const dependencies = {
      readFile: (async (file: unknown) => { path = file; return `DATABASE_URL=postgres://test:test@localhost:5432/${database}`; }) as never,
      createPool: (() => {
        pools++;
        return { connect: async () => ({ query: async (sql: string) => ({ rows: sql.includes("SELECT enabled FROM plugin_settings") ? [{ enabled: false }] : [] }), release() {} }), end: async () => {} };
      }) as never,
    };
    const result = await inspectRuntime('rumo', dependencies);
    assert.equal(path, '/nonexistent/orbit-rag-test.env');
    assert.equal(pools, database === 'orbit_rumo' ? 1 : 0);
    assert.equal(result.databaseConnected, database === 'orbit_rumo');
  }
});


test('normalizes aggregated provider usage without presenting unmeasured actions as zero tokens', async () => {
  const { normalizeProviderUsage } = await import('./rag-monitoring');
  assert.deepEqual(normalizeProviderUsage({measured: '2', unmeasured: '3', input: '150', cached: '40', output: '30', total: '180'}),
    {measuredActions: 2, unmeasuredActions: 3, inputTokens: 150, cachedInputTokens: 40, outputTokens: 30, totalTokens: 180});
  assert.deepEqual(normalizeProviderUsage({measured: 0, unmeasured: 2, input: null, cached: null, output: null, total: null}),
    {measuredActions: 0, unmeasuredActions: 2, inputTokens: null, cachedInputTokens: null, outputTokens: null, totalTokens: null});
  assert.equal(normalizeProviderUsage(null), null);
});


test('knowledge bank monitoring fails closed when the local OKE cache is unavailable', async () => {
  const { inspectKnowledgeBank } = await import('./rag-monitoring');
  assert.deepEqual(inspectKnowledgeBank('/nonexistent/orbit-knowledge-bank'),{status:'unavailable'});
});


test('monitoring accepts the configured native PostgreSQL port while rejecting a different endpoint or database', async () => {
  const { inspectRuntime } = await import('./rag-monitoring');
  for (const [url,allowed] of [
    ['postgres://test:test@127.0.0.1:5433/orbit_native_dev',true],
    ['postgres://test:test@127.0.0.1:5433/orbit_native_prod',false],
    ['postgres://test:test@example.invalid:5433/orbit_native_dev',false],
    ['postgres://test:test@127.0.0.1:5433/orbit_native_dev?host=example.invalid',false],
    ['postgres://test:test@127.0.0.1:5433/orbit_native_dev?port=5432',false],
  ] as const) {
    let pools=0;
    const result=await inspectRuntime('dev',{
      readFile:(async()=>`DATABASE_URL=${url}`) as never,
      createPool:((options:{connectionString:string})=>{pools++;assert.equal(options.connectionString,url);return {connect:async()=>({query:async()=>({rows:[{}]}),release(){}}),end:async()=>{}}}) as never,
    });
    assert.equal(pools,allowed?1:0);assert.equal(result.databaseConnected,allowed);
  }
});
