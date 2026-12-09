import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AccessGuard } from '../../access/access';
import { PluginRegistry } from '../../execution/registries';
import { environmentManagementPlugin } from '../environment-management/environment-management.plugin';
import { externalProjectSpiderPlugin } from './definition';
import { operationsRoutePlugin } from './operations-route';

test('Forge operations route requires the service token and enabled spider', async () => {
  const registry = new PluginRegistry();
  registry.register(environmentManagementPlugin);
  registry.register(externalProjectSpiderPlugin);
  registry.setInstalled('environment-management', false);
  const path = '/spider-operations/jobs';
  const owner = operationsRoutePlugin(path) ?? registry.routePlugin(path);
  assert.equal(owner, 'external-project-spider');
  assert.equal(operationsRoutePlugin('/environment-management'), undefined);
  const previous = process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN;
  const token = 'test-token-'.repeat(4);
  process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN = token;
  try {
    const guard = new AccessGuard({} as never, {} as never);
    const request = (authorization?: string) => ({ switchToHttp: () => ({ getRequest: () => ({ path, method: 'GET', headers: { authorization }, socket: {} }) }) }) as never;
    assert.equal(await guard.canActivate(request(`Bearer ${token}`)), true);
    await assert.rejects(() => guard.canActivate(request()));
    await assert.rejects(() => guard.canActivate(request('Bearer invalid')));
    registry.setEnabled('external-project-spider', false);
    assert.equal(registry.isEnabled(owner!), false);
  } finally {
    if (previous === undefined) delete process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN;
    else process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN = previous;
  }
});
