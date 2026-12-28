import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { randomUUID, randomInt } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const root = fileURLToPath(new URL('../..', import.meta.url)), app = resolve(root, 'workspace/app'), req = createRequire(resolve(app, 'package.json')), { Pool } = req('pg');
process.env.TSX_TSCONFIG_PATH = resolve(app, 'apps/api/tsconfig.json');
req('tsx/cjs/api').register();
const { CardDependenciesService } = req(resolve(app, 'apps/api/src/plugins/cards-dependencies.ts'));
const { ProjectRegistry } = req(resolve(app, 'apps/api/src/execution/project-registry.ts'));
const {knowledgeRecordAccess} = req(resolve(app, 'apps/api/src/execution/knowledge-record-host.ts'));
const resourceSecurity = req(resolve(app, 'apps/api/src/execution/security.ts'));
const { prepareKnowledgeCandidates, prepareProjectKnowledge, inspectKnowledgeGraph, revalidateKnowledgeCandidates } = req(resolve(app, 'apps/api/src/execution/knowledge-host.ts'));
const { knowledgeRuntime } = req(resolve(app, 'apps/api/src/execution/knowledge-runtime.ts'));
const { defaultKnowledgeRetrievalPolicy } = req(resolve(app, 'apps/api/src/execution/knowledge-retrieval.ts'));
const { defaultContextCompilerPolicy, compileContext, compilationMetadata } = req(resolve(app, 'apps/api/src/execution/context-compiler.ts'));
const { createContextManifest } = req(resolve(app, 'apps/api/src/execution/context-manifest.ts'));
const { createKnowledgeBridgeCallback } = req(resolve(app, 'apps/api/src/execution/knowledge-bridge.ts'));
const { contextBridgePolicyFromHost } = req(resolve(app, 'apps/api/src/execution/context-bridge-host.ts'));
test('Cards dependency knowledge is scoped, versioned and recovered by OKE and Bridge in native PostgreSQL', { timeout: 90000 }, async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'orbit-demand-proof-')), data = join(dir, 'db'), socket = join(dir, 'socket'), projectRoot = join(dir, 'project'), port = randomInt(20000, 60000);
    mkdirSync(socket);
    mkdirSync(projectRoot);
    mkdirSync(join(projectRoot, '.orbit'));
    writeFileSync(join(projectRoot, '.orbit/orbit.yaml'), 'permissions: [filesystem.read]\nknowledge_retrieval: {}\n');
    const bin = process.env.ORBIT_TEST_PG16_BIN || execFileSync('pg_config', ['--bindir'], { encoding: 'utf8', timeout: 5000 }).trim(), pg = (name, args) => execFileSync(join(bin, name), args, { cwd: dir, env: { PATH: '/usr/bin:/bin', HOME: dir, LC_ALL: 'C', TZ: 'UTC' }, encoding: 'utf8', timeout: 30000, stdio: 'pipe' });
    let pool, started = false;
    try {
        pg('initdb', ['-D', data, '-U', 'fixture', '-A', 'trust', '--encoding=UTF8', '--locale=C', '--no-instructions', '--no-sync']);
        pg('pg_ctl', ['-D', data, '-l', join(dir, 'server.log'), '-w', '-t', '20', '-o', '-k ' + socket + ' -p ' + port + " -c listen_addresses='' -c fsync=off", 'start']);
        started = true;
        pool = new Pool({ host: socket, port, user: 'fixture', database: 'postgres', password: 'fixture-unused', ssl: false, max: 4, connectionTimeoutMillis: 3000, options: '-c statement_timeout=5000' });
        const server = (await pool.query("SELECT current_setting('data_directory') AS dir,current_setting('server_version_num') AS version,inet_server_addr() AS inet")).rows[0];
        assert.equal(realpathSync(server.dir), realpathSync(data));
        assert.equal(server.inet, null);
        let queries = 0, accessChecks = 0;
        const db = { query: async (sql, args = []) => { queries++; return (await pool.query(sql, args)).rows; }, one: async (sql, args = []) => { queries++; return (await pool.query(sql, args)).rows[0] || null; } };
        const group = randomUUID(), otherGroup = randomUUID(), actor = randomUUID(), otherActor = randomUUID(), projectId = randomUUID(), otherProject = randomUUID();
        const cards = Object.fromEntries(['root', 'direct', 'transitive', 'informative', 'informativeChild', 'hidden', 'hiddenChild', 'foreignGroup', 'foreignProduct', 'vault', 'archived'].map(k => [k, randomUUID()]));
        const boards = Object.fromEntries(Object.keys(cards).map(k => [k, randomUUID()])), lists = Object.fromEntries(Object.keys(cards).map(k => [k, randomUUID()]));
        const allowed = new Set(Object.values(boards));
        allowed.delete(boards.hidden);
        await pool.query(`CREATE TABLE ai_projects(id uuid PRIMARY KEY,owner_id uuid,name text,local_path text);
 CREATE TABLE boards(id uuid PRIMARY KEY,workspace_id uuid,project_environment_id text,closed_at timestamptz);
 CREATE TABLE lists(id uuid PRIMARY KEY,board_id uuid,archived_at timestamptz);
 CREATE TABLE cards(id uuid PRIMARY KEY,list_id uuid,card_revision integer,title text,description text,kind text DEFAULT 'normal',archived_at timestamptz);
 CREATE TABLE vault_items(card_id uuid PRIMARY KEY);
 CREATE TABLE card_dependency_sets(card_id uuid PRIMARY KEY,revision integer);
 CREATE TABLE card_dependencies(card_id uuid,depends_on_card_id uuid,kind text,captured_revision integer,PRIMARY KEY(card_id,depends_on_card_id));
 CREATE TABLE card_facets(card_id uuid,facet text,revision bigint,content jsonb,origin text,provenance jsonb);
 CREATE TABLE card_facet_revisions(card_id uuid,facet text,revision bigint,content jsonb,origin text,provenance jsonb,content_hash text);
 CREATE TABLE card_runs(id uuid PRIMARY KEY,card_id uuid,user_id uuid,project_id uuid,card_revision integer,status text,finished_at timestamptz,input jsonb,output jsonb);`);
        await pool.query('INSERT INTO ai_projects VALUES($1,$2,$3,$4)', [projectId, actor, 'Fixture', projectRoot]);
        for (const [key, id] of Object.entries(cards)) {
            await pool.query('INSERT INTO boards VALUES($1,$2,$3,NULL)', [boards[key], key === 'foreignGroup' ? otherGroup : group, key === 'foreignProduct' ? 'exampleB' : 'workspace']);
            await pool.query('INSERT INTO lists VALUES($1,$2,NULL)', [lists[key], boards[key]]);
            const text = key === 'direct' ? 'Calendário sincronizado' : key === 'transitive' ? 'relatorio ferrugemvioleta' : 'fixture ' + key;
            await pool.query('INSERT INTO cards(id,list_id,card_revision,title,description,archived_at) VALUES($1,$2,2,$3,$4,$5)', [id, lists[key], text, text, key === 'archived' ? new Date() : null]);
            await pool.query('INSERT INTO card_dependency_sets VALUES($1,1)', [id]);
        }
        await pool.query('INSERT INTO vault_items VALUES($1)', [cards.vault]);
        const links = [['root', 'direct', 'mandatory', 2], ['direct', 'transitive', 'contextual', 1], ['transitive', 'root', 'contextual', 2], ['root', 'informative', 'informative', 2], ['informative', 'informativeChild', 'mandatory', 2], ['root', 'hidden', 'mandatory', 2], ['hidden', 'hiddenChild', 'mandatory', 2], ['root', 'foreignGroup', 'contextual', 2], ['root', 'foreignProduct', 'contextual', 2], ['foreignProduct', 'hiddenChild', 'mandatory', 2], ['root', 'vault', 'contextual', 2], ['root', 'archived', 'contextual', 2]];
        for (const [from, to, kind, rev] of links)
            await pool.query('INSERT INTO card_dependencies VALUES($1,$2,$3,$4)', [cards[from], cards[to], kind, rev]);
        const facet = { objective: 'Consolidar ferrugemvioleta', expected_result: 'Resultado revisado', acceptance_criteria: ['Critério verificável'] };
        await pool.query("INSERT INTO card_facets VALUES($1,'development',3,$2::jsonb,'manual','{}')", [cards.transitive, JSON.stringify(facet)]);
        await pool.query("INSERT INTO card_facet_revisions SELECT card_id,facet,revision,content,origin,provenance,encode(sha256(convert_to(content::text,'UTF8')),'hex') FROM card_facets");
        const runId = randomUUID(), wrongRun = randomUUID(), wrongProjectRun = randomUUID(), manifestId = randomUUID();
        for (const [id, user, project] of [[runId, actor, projectId], [wrongRun, otherActor, projectId], [wrongProjectRun, actor, otherProject]])
            await pool.query("INSERT INTO card_runs VALUES($1,$2,$3,$4,1,'success',now(),$5::jsonb,$6::jsonb)", [id, cards.transitive, user, project, JSON.stringify({ context_manifest_id: manifestId }), JSON.stringify({ result: 'historical fixture result' })]);
        const access = { boardPermission: async (board, user) => { accessChecks++; return user === actor && allowed.has(board); } };
        const features = { cardBoard: async (id, user) => { assert.equal(id, cards.root); assert.equal(user, actor); return boards.root; } };
        const service = new CardDependenciesService(db, features, access, {});
        const input = { cardId: cards.root, cardRevision: 2, actorId: actor, projectId, workspaceId: group, limit: 60 };
        const before = queries;
        const capture = await service.captureKnowledge(input);
        const queryCount = queries - before;
        const expected = new Set([cards.root, cards.direct, cards.transitive, cards.informative, cards.foreignProduct]);
        assert.deepEqual(new Set(capture.sources.map((x) => x.source.resourceId)), expected);
        assert.equal(capture.relations.length, 5);
        assert.equal(queryCount, 2);
        const text = JSON.stringify(capture);
        for (const key of ['hidden', 'hiddenChild', 'informativeChild', 'foreignGroup', 'vault', 'archived'])
            assert.ok(!text.includes(cards[key]), key);
        const boundary = capture.sources.find((x) => x.source.resourceId === cards.foreignProduct);
        assert.equal(boundary.source.type, 'demand_dependency_reference');
        assert.ok(!boundary.text.includes('fixture foreignProduct'));
        assert.ok(text.includes('Critério verificável'));
        assert.ok(text.includes(runId));
        assert.ok(text.includes(manifestId));
        assert.ok(!text.includes(wrongRun));
        assert.ok(!text.includes(wrongProjectRun));
        assert.ok(text.includes(JSON.stringify([cards.direct, cards.transitive, 'contextual', 1, 2]).replaceAll('"', '\\"')));
        const bounded = await service.captureKnowledge({ ...input, limit: 1 });
        assert.equal(bounded.sources.length, 1);
        assert.ok(bounded.sources[0].text.includes(cards.transitive));
        assert.ok(bounded.sources[0].text.includes('"omittedVisibleCards":4'));
        let captureCount = 0;
        const delegate = service.knowledgeProvider(), provider = { ...delegate, capture: (input) => { captureCount++; return delegate.capture(input); } };
        const projects = new ProjectRegistry(db, provider,knowledgeRecordAccess,resourceSecurity), project = await projects.get(projectId, actor);
        const options = { redactText:resourceSecurity.redactContext,knowledgeRuntime, projects, project, user: actor, workspaceId: group, permissions: ['filesystem.read'], demand: { cardId: cards.root, cardRevision: 2 } };
        const catalog = await prepareKnowledgeCandidates(options);
        assert.equal(catalog.candidates.length, 5);
        assert.equal(catalog.graph?.edges.length, 5);
        const impact = await inspectKnowledgeGraph(options, 'demand-dependency:' + cards.transitive);
        assert.ok(impact.impact.some((r) => r.sourceId === 'demand-dependency:' + cards.root));
        assert.ok(!impact.impact.some((r) => r.sourceId === 'demand-dependency:' + cards.informative));
        const identity = { runtimeId: catalog.candidates[0].source.scope.runtimeId, projectId, workspaceId: group, actorId: actor, queue: 'card_runs', runId: 'fixture-run', cardId: cards.root, cardRevision: 2, executor: 'codex', executionType: 'card_execution' };
        const flags = ['ORBIT_CONTEXT_COMPILER_ENABLED', 'ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED', 'ORBIT_CONTEXT_BRIDGE_ENABLED', 'ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED', 'ORBIT_CONTEXT_BRIDGE_CODEX_ENABLED', 'ORBIT_CARD_CONTEXT_BRIDGE_ENABLED', 'ORBIT_CARD_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED', 'ORBIT_CARD_CONTEXT_BRIDGE_CODEX_ENABLED', 'ORBIT_KNOWLEDGE_SEMANTIC_ENABLED'];
        const saved = Object.fromEntries(flags.map(key => [key, process.env[key]]));
        t.after(() => { for (const [key, value] of Object.entries(saved)) {
            if (value === undefined)
                delete process.env[key];
            else
                process.env[key] = value;
        } });
        Object.assign(process.env, { ORBIT_CONTEXT_COMPILER_ENABLED: '1', ORBIT_KNOWLEDGE_RETRIEVAL_ENABLED: '1', ORBIT_CONTEXT_BRIDGE_ENABLED: '1', ORBIT_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED: '1', ORBIT_CONTEXT_BRIDGE_CODEX_ENABLED: '0', ORBIT_CARD_CONTEXT_BRIDGE_ENABLED: '1', ORBIT_CARD_CONTEXT_BRIDGE_KNOWLEDGE_ENABLED: '1', ORBIT_CARD_CONTEXT_BRIDGE_CODEX_ENABLED: '0', ORBIT_KNOWLEDGE_SEMANTIC_ENABLED: '0' });
        const retrievalBefore = captureCount;
        const compiler = defaultContextCompilerPolicy(), retrieval = await prepareProjectKnowledge({ ...options, scope: identity, compilerPolicy: compiler, policy: defaultKnowledgeRetrievalPolicy(), card: { id: cards.root, card_revision: 2, title: 'Calendário', description: 'ferrugemvioleta' } });
        assert.ok(retrieval.sources.some((s) => s.resourceId === cards.transitive));
        const retrievalCaptures = captureCount - retrievalBefore;
        assert.equal(retrievalCaptures, 2);
        const compiled = compileContext({ identity, sources: retrieval.sources, blocks: retrieval.blocks, policy: compiler });
        assert.equal(compiled.status, 'ready');
        const compilation = compilationMetadata(compiled), bridgePolicy = contextBridgePolicyFromHost(compilation, process.env, retrieval.metadata);
        const manifest = createContextManifest({ identity, sources: retrieval.sources, configuration: { contextCompilation: compilation, knowledgeRetrieval: retrieval.metadata, contextBridge: bridgePolicy }, git: null, checkout: null, assemblyPolicy: 'orbit-context-compiler/1', material: { contextHash: compiled.compiledHash, promptHash: compiled.compiledHash } });
        const record = { id: 'fixture-manifest', queue: 'card_runs', runId: 'fixture-run', turn: 0, parentId: null, manifest, createdAt: new Date().toISOString() };
        const callback = await createKnowledgeBridgeCallback({ record, projects, project, permissions: ['filesystem.read'], authorize: async () => { } });
        const searchBefore = captureCount;
        const found = await callback.search('ferrugemvioleta', 3, new AbortController().signal);
        const searchCaptures = captureCount - searchBefore;
        assert.equal(searchCaptures, 2);
        assert.ok(found.selected.some((s) => s.source.resourceId === cards.transitive));
        const source = catalog.candidates.find((s) => s.source.resourceId === cards.transitive).source;
        assert.ok((await projects.readContributedKnowledge(project, actor, { workspaceId: group }, source)).text.includes('Critério'));
        await pool.query('UPDATE cards SET card_revision=3 WHERE id=$1', [cards.transitive]);
        await assert.rejects(() => revalidateKnowledgeCandidates(options, catalog), /mudou/);
        await assert.rejects(() => callback.search('ferrugemvioleta', 3, new AbortController().signal), /mudou/);
        await pool.query('UPDATE cards SET card_revision=2 WHERE id=$1', [cards.transitive]);
        allowed.delete(boards.direct);
        await assert.rejects(() => projects.readContributedKnowledge(project, actor, { workspaceId: group }, source), /indisponível/);
        t.diagnostic(JSON.stringify({ status: 'passed', postgresVersion: server.version, isolated: true, visibleCards: 5, visibleEdges: 5, excludedCards: 6, crossProductReferenceOnly: true, domainQueries: queryCount, retrievalCaptures, searchCaptures, accessChecks, scopedResult: true, versionedFacet: true, historicalRun: true, budgetLedger: true, compiler: true, bridgeSearch: true, staleRejected: true, revocationRejected: true, impact: true }));
    }
    finally {
        if (pool)
            await pool.end();
        if (started)
            pg('pg_ctl', ['-D', data, '-m', 'immediate', '-w', '-t', '20', 'stop']);
        rmSync(dir, { recursive: true, force: true });
    }
});
