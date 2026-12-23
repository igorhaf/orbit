import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readdir, stat, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EnvironmentRequests } from '../../application/environment-operations';
import type { EnvironmentPorts } from '../../ports/environment-operations';
import { persistCompatibilityReport } from '../../infrastructure/compatibility-report';
import { EnvironmentManagementController, SpiderOperationsProxyController } from './environment-management';

function fixture(enabled = true, deny = false) {
  const permissions: string[] = [],
    calls: unknown[][] = [];
  const call = async (...args: unknown[]) => {
    calls.push(args);
    return args;
  };
  const ports: EnvironmentPorts = {
    enabled: () => enabled,
    authorize: async (user, permission) => {
      permissions.push(user + '/' + permission);
      if (deny) throw new Error('denied');
    },
    fail: (message, status) => {
      throw Object.assign(new Error(message), { status });
    },
    host: { overview: call, action: call },
    rag: { overview: call, aiEconomy: call },
    releases: { handle: call },
    provisioning: {
      createEnvironment: call,
      workspaceGroups: call,
      provisioningOptions: call,
      createWorkspaceProject: call,
    },
    spider: { overview: call, logs: call, demands: call, approveDemand: call, action: call },
  };
  return { ops: new EnvironmentRequests(ports), permissions, calls };
}

test('disabled plugin and denied requests do not reach environment or spider ports', async () => {
  for (const [enabled, deny] of [
    [false, false],
    [true, true],
  ]) {
    const { ops, calls } = fixture(enabled, deny);
    for (const invoke of [
      () => ops.request('actor', '/overview'),
      () => ops.requestSpider('actor', ''),
      () => ops.action('actor', 'dev', 'restart'),
    ]) {
      await assert.rejects(invoke, deny ? /denied/ : /desativada/);
    }
    assert.deepEqual(calls, []);
  }
});
test('metrics accept only known periods and reads do not acquire manage privileges', async () => {
  const { ops, calls, permissions } = fixture();
  for (const days of [7, 30, 90]) await ops.request('actor', '/ai-metrics?days=' + days);
  await assert.rejects(ops.request('actor', '/ai-metrics?days=1'), { status: 400 });
  assert.deepEqual(calls, [[7], [30], [90]]);
  assert.deepEqual(permissions, Array(4).fill('actor/environments.read'));
});
test('application actions reject invalid types through both dispatch paths', async () => {
  const { ops, calls, permissions } = fixture();
  await assert.rejects(ops.action('actor', 'dev', ['restart']), { status: 400 });
  await assert.rejects(ops.request('actor', '/applications/dev/actions', { action: 'invalid' }), { status: 400 });
  await ops.request('actor', '/applications/dev/actions', { action: 'restart' });
  assert.deepEqual(calls, [['dev', 'restart']]);
  assert.deepEqual(permissions, Array(3).fill('actor/environments.manage'));
});
test('project provisioning checks the input and propagates authorization only to its port', async () => {
  const { ops, calls } = fixture();
  const path = '/provision/workspace-project',
    body = { requestId: 'r', groupId: 'g', environmentId: 'prod', title: 'Project' };
  await assert.rejects(ops.request('actor', path, { ...body, lists: [1] }), { status: 400 });
  await ops.request('actor', path, body, 'fixture');
  assert.deepEqual(calls, [[body, 'fixture']]);
});
test('spider and release requests preserve cursor, actor, method and management permissions', async () => {
  const { ops, calls, permissions } = fixture();
  await ops.requestSpider('actor', '/jobs/abc/logs?after=9');
  await ops.requestSpider('actor', '/jobs/abc/demands/d1/approve', { reason: 'ok' });
  await ops.request('actor', '/jobs', { target: 'dev' });
  assert.deepEqual(calls, [
    ['abc', '9'],
    ['abc', 'd1', 'ok'],
    ['/jobs', 'POST', 'actor', { target: 'dev' }, ''],
  ]);
  assert.deepEqual(permissions, ['actor/environments.read', 'actor/environments.manage', 'actor/environments.manage']);
});
test('both Nest controllers remain exported at their original route prefixes', () => {
  assert.equal(Reflect.getMetadata('path', EnvironmentManagementController), 'environment-management');
  assert.equal(Reflect.getMetadata('path', SpiderOperationsProxyController), 'spider-operations');
});
test('parallel reports use isolated temporary files and persist a complete private snapshot', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'orbit-compat-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const path = join(folder, 'result.json');
  const reports = Array.from({ length: 16 }, (_, i) => ({ i, data: String(i).repeat(2048) }));
  await Promise.all(reports.map((report) => persistCompatibilityReport(path, report)));
  const result = JSON.parse(await readFile(path, 'utf8'));
  assert.deepEqual(result, reports[result.i]);
  assert.equal((await stat(path)).mode & 0o777, 0o600);
  await assert.rejects(persistCompatibilityReport(path, { invalid: BigInt(1) }));
  assert.deepEqual(await readdir(folder), ['result.json']);
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), result);
});
