import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { applySafeProductReconciliation, auditProductReconciliation, classifyReconciliationFile, recordIntentionalProductDivergences } from './reconcile.mjs';

test('three-way product reconciliation distinguishes safe upstream updates from overlapping edits', () => {
  const old = 'a'.repeat(64), upstream = 'b'.repeat(64), local = 'c'.repeat(64);
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: old, sourceHash: upstream }), 'upstream-change');
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: local, sourceHash: old }), 'target-change');
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: local, sourceHash: upstream }), 'conflict');
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: upstream, sourceHash: upstream }), 'aligned');
});

test('reconciliation never silently deletes product files or restores target deletions', () => {
  const old = 'a'.repeat(64), upstream = 'b'.repeat(64), local = 'c'.repeat(64);
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: old, sourceHash: null }), 'target-only');
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: null, sourceHash: upstream }), 'target-deleted');
  assert.equal(classifyReconciliationFile({ baselineHash: null, targetHash: null, sourceHash: upstream }), 'source-only');
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: old, sourceHash: upstream, transformed: true }), 'generated-transformation');
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: local, sourceHash: upstream, productManaged: true }), 'product-managed');
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: old, sourceHash: upstream, migration: true }), 'migration-review');
  assert.equal(classifyReconciliationFile({ baselineHash: old, targetHash: upstream, sourceHash: upstream, migration: true }), 'aligned');
});

test('product reconciliation audit is read-only and excludes environment secrets', () => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-product-reconcile-'));
  const targetRoot = resolve(root, 'products/demo/app'), baseRoot = resolve(root, 'forge/app');
  const write = (path, value) => { const full = resolve(root, path); mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true }); writeFileSync(full, value); };
  const digest = value => createHash('sha256').update(value).digest('hex');
  try {
    write('products/demo/app/aligned.txt', 'same'); write('forge/app/aligned.txt', 'same');
    write('products/demo/app/apps/api/sql/migrations/001_identical.sql', 'CREATE TABLE demo (id uuid);');
    write('forge/app/apps/api/sql/migrations/001_identical.sql', 'CREATE TABLE demo (id uuid);');
    write('products/demo/app/apps/api/sql/migrations/009_shared_alias.sql', 'CREATE TABLE shared_alias (id uuid);');
    write('forge/app/apps/api/sql/migrations/003_shared_source.sql', 'CREATE TABLE shared_alias (id uuid);');
    write('products/demo/app/.orbit/orbit.yaml', 'product config'); write('forge/app/.orbit/orbit.yaml', 'base config');
    write('products/demo/app/.next-dev/build/cache.js', 'generated development artifact');
    write('products/demo/app/upstream.txt', 'old'); write('forge/app/upstream.txt', 'new');
    write('products/demo/app/conflict.txt', 'local'); write('forge/app/conflict.txt', 'upstream');
    write('products/demo/app/removed-upstream.txt', 'old'); write('products/demo/app/.env', 'never read'); write('forge/app/.env', 'never read'); write('forge/app/source-new.txt', 'new source file');
    const profile = { id: 'demo', app: 'products/demo/app', basedOn: 'forge' };
    write('products/demo/product.profile.json', JSON.stringify(profile));
    write('products/demo/generation.manifest.json', JSON.stringify({
      generator: 'orbit.generate.product', source: { app: 'forge/app', mode: 'working-tree', dirty: false },
      transformations: [{ path: 'app/transformed.txt' }],
      files: [
        { path: 'app/aligned.txt', sha256: digest('same') },
        { path: 'app/apps/api/sql/migrations/001_identical.sql', sha256: digest('CREATE TABLE demo (id uuid);') },
        { path: 'app/apps/api/sql/migrations/009_shared_alias.sql', sha256: digest('CREATE TABLE shared_alias (id uuid);') },
        { path: 'app/.orbit/orbit.yaml', sha256: digest('product config') },
        { path: 'app/upstream.txt', sha256: digest('old') },
        { path: 'app/conflict.txt', sha256: digest('baseline') },
        { path: 'app/removed-upstream.txt', sha256: digest('old') },
        { path: 'app/transformed.txt', sha256: digest('old') },
      ],
    }));
    write('products/demo/app/transformed.txt', 'local'); write('forge/app/transformed.txt', 'upstream');
    const result = auditProductReconciliation({
      root,
      runtime: { id: 'demo', app: 'products/demo/app' },
      baseRuntime: { id: 'forge', app: 'forge/app' },
    });
    assert.equal(result.mode, 'read-only-audit');
    assert.equal(result.counts.aligned, 2);
    assert.equal(result.counts['upstream-change'], 1);
    assert.equal(result.counts.conflict, 1);
    assert.equal(result.counts['target-only'], 1);
    assert.equal(result.counts['generated-transformation'], 1);
    assert.equal(result.counts['source-only'], 1);
    assert.equal(result.counts['product-managed'], 1);
    assert.ok(!Object.values(result.samples).flat().some(path => path.startsWith('.next-dev/')));
    assert.deepEqual(result.safeUpdates.map(item => item.path), ['upstream.txt']);
    assert.ok(!result.safeUpdates.some(item => item.path.endsWith('.sql')));
    assert.deepEqual(result.byteIdenticalMigrationAliases, [{
      sourcePath: 'apps/api/sql/migrations/003_shared_source.sql',
      targetPath: 'apps/api/sql/migrations/009_shared_alias.sql',
      sha256: digest('CREATE TABLE shared_alias (id uuid);'),
    }]);
    assert.deepEqual(result.writes, []);
    assert.equal(readFileSync(resolve(targetRoot, 'upstream.txt'), 'utf8'), 'old');
    assert.ok(!Object.values(result.samples).flat().some(path => path.endsWith('.env')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a product watcher with runtime-specific active-run tables never enters safe updates', () => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-product-reconcile-watcher-'));
  const write = (path, value) => { const full = resolve(root, path); mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true }); writeFileSync(full, value); };
  const digest = value => createHash('sha256').update(value).digest('hex');
  const path = 'apps/api/dev-watch.mjs';
  try {
    write(`products/demo/app/${path}`, 'SELECT 1 FROM card_runs WHERE status = queued');
    write(`forge/app/${path}`, 'SELECT 1 FROM card_runs WHERE status = queued UNION SELECT 1 FROM workspace_codex_runs');
    write('products/demo/product.profile.json', JSON.stringify({ id: 'demo', app: 'products/demo/app', basedOn: 'forge' }));
    write('products/demo/generation.manifest.json', JSON.stringify({
      generator: 'orbit.generate.product', source: { app: 'forge/app', mode: 'working-tree', dirty: false },
      files: [{ path: `app/${path}`, sha256: digest('SELECT 1 FROM card_runs WHERE status = queued') }],
    }));
    const options = { root, runtime: { id: 'demo', app: 'products/demo/app' }, baseRuntime: { id: 'forge', app: 'forge/app' } };
    const audit = auditProductReconciliation(options);
    assert.equal(audit.counts['product-managed'], 1);
    assert.deepEqual(audit.safeUpdates, []);
    assert.throws(() => applySafeProductReconciliation({ ...options, paths: [path] }), /not unchanged upstream updates/);
    assert.equal(readFileSync(resolve(root, 'products/demo/app', path), 'utf8'), 'SELECT 1 FROM card_runs WHERE status = queued');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('safe reconciliation applies only unchanged upstream paths and keeps accepted source hashes as incremental baseline', () => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-product-reconcile-safe-'));
  const write = (path, value) => { const full = resolve(root, path); mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true }); writeFileSync(full, value); };
  const digest = value => createHash('sha256').update(value).digest('hex');
  try {
    write('products/demo/app/upstream.txt', 'old'); write('workspace/app/upstream.txt', 'new');
    write('products/demo/app/conflict.txt', 'local'); write('workspace/app/conflict.txt', 'upstream');
    write('products/demo/app/apps/api/sql/migrations/001_demo.sql', 'old migration'); write('workspace/app/apps/api/sql/migrations/001_demo.sql', 'new migration');
    write('products/demo/app/transformed.txt', 'local transform'); write('workspace/app/transformed.txt', 'new transform');
    write('products/demo/product.profile.json', JSON.stringify({ id: 'demo', app: 'products/demo/app', basedOn: 'forge' }));
    write('products/demo/generation.manifest.json', JSON.stringify({
      generator: 'orbit.generate.product', source: { app: 'forge/app', mode: 'working-tree', dirty: false },
      transformations: [{ path: 'app/transformed.txt' }],
      files: [
        { path: 'app/upstream.txt', sha256: digest('old') },
        { path: 'app/conflict.txt', sha256: digest('baseline') },
        { path: 'app/apps/api/sql/migrations/001_demo.sql', sha256: digest('old migration') },
        { path: 'app/transformed.txt', sha256: digest('old transform') },
      ],
    }));
    const options = { root, runtime: { id: 'demo', app: 'products/demo/app' }, baseRuntime: { id: 'prod', app: 'workspace/app' } };
    assert.throws(() => applySafeProductReconciliation({ ...options, paths: ['conflict.txt'] }), /not unchanged upstream updates/);
    assert.equal(readFileSync(resolve(root, 'products/demo/app/upstream.txt'), 'utf8'), 'old');
    const applied = applySafeProductReconciliation({ ...options, paths: ['upstream.txt'] });
    assert.equal(applied.applied.count, 1);
    assert.deepEqual(applied.applied.paths, ['upstream.txt']);
    assert.equal(readFileSync(resolve(root, 'products/demo/app/upstream.txt'), 'utf8'), 'new');
    assert.equal(readFileSync(resolve(root, 'products/demo/app/conflict.txt'), 'utf8'), 'local');
    assert.equal(readFileSync(resolve(root, 'products/demo/app/apps/api/sql/migrations/001_demo.sql'), 'utf8'), 'old migration');
    assert.equal(readFileSync(resolve(root, 'products/demo/app/transformed.txt'), 'utf8'), 'local transform');
    const manifest = JSON.parse(readFileSync(resolve(root, 'products/demo/generation.manifest.json'), 'utf8'));
    assert.equal(manifest.source.app, 'forge/app');
    assert.equal(manifest.reconciliations[0].baseRuntime, 'prod');
    assert.equal(manifest.reconciliations[0].files[0].sourceSha256, digest('new'));
    assert.equal(applied.counts['upstream-change'] || 0, 0);
    const repeated = applySafeProductReconciliation(options);
    assert.equal(repeated.applied.count, 0);
    assert.equal(JSON.parse(readFileSync(resolve(root, 'products/demo/generation.manifest.json'), 'utf8')).reconciliations.length, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a base-source update that diverges from the integration runtime requires manual review', () => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-product-reconcile-integration-'));
  const write = (path, value) => { const full = resolve(root, path); mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true }); writeFileSync(full, value); };
  const digest = value => createHash('sha256').update(value).digest('hex');
  try {
    write('products/demo/app/shared.ts', 'integrated');
    write('workspace/app/shared.ts', 'workspace-only');
    write('forge/app/shared.ts', 'integrated');
    write('products/demo/product.profile.json', JSON.stringify({ id: 'demo', app: 'products/demo/app', basedOn: 'dev' }));
    write('products/demo/generation.manifest.json', JSON.stringify({
      generator: 'orbit.generate.product', source: { app: 'forge/app', mode: 'working-tree', dirty: false },
      files: [{ path: 'app/shared.ts', sha256: digest('integrated') }],
    }));
    const result = auditProductReconciliation({
      root,
      runtime: { id: 'demo', app: 'products/demo/app' },
      baseRuntime: { id: 'prod', app: 'workspace/app' },
      integrationRuntime: { id: 'dev', app: 'forge/app' },
    });
    assert.equal(result.counts['integration-review'], 1);
    assert.deepEqual(result.safeUpdates, []);
    assert.equal(readFileSync(resolve(root, 'products/demo/app/shared.ts'), 'utf8'), 'integrated');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('intentional product divergence records hashes and rationale without changing application files', () => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-product-reconcile-intentional-'));
  const write = (path, value) => { const full = resolve(root, path); mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true }); writeFileSync(full, value); };
  const digest = value => createHash('sha256').update(value).digest('hex');
  try {
    write('products/demo/app/apps/web/globals.css', 'product theme');
    write('workspace/app/apps/web/globals.css', 'workspace theme');
    write('forge/app/apps/web/globals.css', 'forge theme');
    write('products/demo/product.profile.json', JSON.stringify({ id: 'demo', app: 'products/demo/app', basedOn: 'forge' }));
    write('products/demo/generation.manifest.json', JSON.stringify({
      generator: 'orbit.generate.product', source: { app: 'forge/app', mode: 'working-tree', dirty: false },
      files: [{ path: 'app/apps/web/globals.css', sha256: digest('generated theme') }],
    }));
    const options = {
      root,
      runtime: { id: 'demo', app: 'products/demo/app' },
      baseRuntime: { id: 'prod', app: 'workspace/app' },
      integrationRuntime: { id: 'dev', app: 'forge/app' },
      paths: ['apps/web/globals.css'],
      reason: 'A identidade visual desta aplicação é uma composição intencional do produto.',
    };
    const recorded = recordIntentionalProductDivergences(options);
    assert.equal(recorded.mode, 'intentional-divergences-recorded');
    assert.deepEqual(recorded.recorded.paths, ['apps/web/globals.css']);
    assert.equal(recorded.counts['intentional-divergence'], 1);
    assert.equal(readFileSync(resolve(root, 'products/demo/app/apps/web/globals.css'), 'utf8'), 'product theme');
    assert.equal(readFileSync(resolve(root, 'workspace/app/apps/web/globals.css'), 'utf8'), 'workspace theme');
    const manifest = JSON.parse(readFileSync(resolve(root, 'products/demo/generation.manifest.json'), 'utf8'));
    assert.equal(manifest.source.app, 'forge/app');
    assert.equal(manifest.intentionalDivergences[0].reason, options.reason);
    assert.equal(manifest.intentionalDivergences[0].files[0].sourceSha256, digest('workspace theme'));
    assert.equal(manifest.intentionalDivergences[0].files[0].targetSha256, digest('product theme'));
    assert.equal(manifest.intentionalDivergences[0].files[0].baselineSha256, digest('generated theme'));
    assert.equal(manifest.intentionalDivergences[0].files[0].baselineStatus, 'captured');
    assert.throws(() => recordIntentionalProductDivergences(options), /already recorded/);

    write('workspace/app/apps/web/globals.css', 'new workspace shell');
    const drifted = auditProductReconciliation({ ...options, paths: undefined, reason: undefined });
    assert.equal(drifted.counts['intentional-divergence-drift'], 1);

    const rerecorded = recordIntentionalProductDivergences({
      ...options,
      reason: 'A identidade do produto foi revisada contra a nova base Workspace.',
    });
    assert.equal(rerecorded.counts['intentional-divergence'], 1);
    write('workspace/app/apps/web/globals.css', 'workspace theme');
    const revertedToReviewed = auditProductReconciliation({ ...options, paths: undefined, reason: undefined });
    assert.equal(revertedToReviewed.counts['intentional-divergence'], 1);
    assert.equal(revertedToReviewed.counts['intentional-divergence-drift'] || 0, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('a reviewed file removed from the new base remains a product-only file', () => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-product-reconcile-upstream-removal-'));
  const write = (path, value) => { const full = resolve(root, path); mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true }); writeFileSync(full, value); };
  const digest = value => createHash('sha256').update(value).digest('hex');
  try {
    write('products/demo/app/apps/api/branding.ts', 'product branding');
    write('forge/app/apps/api/branding.ts', 'historical forge branding');
    write('products/demo/product.profile.json', JSON.stringify({ id: 'demo', app: 'products/demo/app', basedOn: 'dev' }));
    write('products/demo/generation.manifest.json', JSON.stringify({
      generator: 'orbit.generate.product', source: { app: 'forge/app', mode: 'working-tree', dirty: false },
      files: [{ path: 'app/apps/api/branding.ts', sha256: digest('historical forge branding') }],
      intentionalDivergences: [{
        schemaVersion: 1, baseRuntime: 'dev', sourceApp: 'forge/app', reason: 'A marca do produto é própria.',
        recordedAt: '2026-01-01T00:00:00.000Z', files: [{
          path: 'apps/api/branding.ts', baselineSha256: digest('historical forge branding'), baselineStatus: 'captured',
          sourceSha256: digest('historical forge branding'), targetSha256: digest('product branding'),
        }],
      }],
    }));

    const result = auditProductReconciliation({
      root,
      runtime: { id: 'demo', app: 'products/demo/app' },
      baseRuntime: { id: 'prod', app: 'workspace/app' },
      integrationRuntime: { id: 'dev', app: 'forge/app' },
    });
    assert.equal(result.counts['target-only'], 1);
    assert.equal(result.counts['intentional-divergence-drift'] || 0, 0);
    assert.equal(readFileSync(resolve(root, 'products/demo/app/apps/api/branding.ts'), 'utf8'), 'product branding');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('reviewed divergence added after generation records missing baseline explicitly', () => {
  const root = mkdtempSync(join(tmpdir(), 'orbit-product-reconcile-no-baseline-'));
  const write = (path, value) => { const full = resolve(root, path); mkdirSync(full.slice(0, full.lastIndexOf('/')), { recursive: true }); writeFileSync(full, value); };
  const digest = value => createHash('sha256').update(value).digest('hex');
  try {
    write('products/demo/app/apps/api/domain.spec.ts', 'product-domain-test');
    write('workspace/app/apps/api/domain.spec.ts', 'generic-test');
    write('forge/app/apps/api/domain.spec.ts', 'generic-test');
    write('products/demo/product.profile.json', JSON.stringify({ id: 'demo', app: 'products/demo/app', basedOn: 'dev' }));
    write('products/demo/generation.manifest.json', JSON.stringify({
      generator: 'orbit.generate.product', source: { app: 'forge/app', mode: 'working-tree', dirty: false },
      files: [],
    }));
    const options = {
      root,
      runtime: { id: 'demo', app: 'products/demo/app' },
      baseRuntime: { id: 'prod', app: 'workspace/app' },
      integrationRuntime: { id: 'dev', app: 'forge/app' },
      paths: ['apps/api/domain.spec.ts'],
      reason: 'The product test covers its domain-specific demonstration fixture.',
    };
    const recorded = recordIntentionalProductDivergences(options);
    assert.equal(recorded.counts['intentional-divergence'], 1);
    const manifest = JSON.parse(readFileSync(resolve(root, 'products/demo/generation.manifest.json'), 'utf8'));
    assert.equal(manifest.intentionalDivergences[0].files[0].baselineSha256, null);
    assert.equal(manifest.intentionalDivergences[0].files[0].baselineStatus, 'not-captured-at-generation');
    assert.equal(manifest.intentionalDivergences[0].files[0].sourceSha256, digest('generic-test'));
    assert.equal(manifest.intentionalDivergences[0].files[0].targetSha256, digest('product-domain-test'));
    assert.equal(readFileSync(resolve(root, 'products/demo/app/apps/api/domain.spec.ts'), 'utf8'), 'product-domain-test');
  } finally { rmSync(root, { recursive: true, force: true }); }
});
