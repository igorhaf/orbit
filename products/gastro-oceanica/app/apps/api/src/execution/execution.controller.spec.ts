import assert from 'node:assert/strict';
import test from 'node:test';
import { ForbiddenException } from '@nestjs/common';
import { orbitContextRuntime } from '../orbit-architecture';
import { CardExecutionController } from './execution.controller';
import { CardExecutionService } from './execution.service';
import { canUseAiCodeDevelopment } from './runtime-code-policy';

test('code execution HTTP routes reject product runtimes before actor or service access', t => {
  if (canUseAiCodeDevelopment(orbitContextRuntime)) {
    t.skip(`The ${orbitContextRuntime} runtime is allowed to develop code.`);
    return;
  }

  const calls: string[] = [];
  const service = new Proxy({}, { get: (_target, property) => () => calls.push(String(property)) });
  const features = { user: () => { calls.push('actor'); return 'actor'; } };
  const controller = new CardExecutionController(service as never, features as never, {} as never);
  const request = {} as never;
  const routes = [
    () => controller.catalog(request),
    () => controller.details(request, 'card'),
    () => controller.save(request, 'card', {}),
    () => controller.run(request, 'card', {}),
    () => controller.context(request, 'card_runs', 'run'),
    () => controller.discoveries(request, 'card_runs', 'run', {}),
    () => controller.history(request, 'run'),
    () => controller.cancel(request, 'run'),
  ];

  for (const route of routes) {
    assert.throws(route, error => error instanceof ForbiddenException && error.getStatus() === 403);
  }
  assert.deepEqual(calls, []);
});

test('queued code runs are stopped at the worker boundary in product runtimes', async t => {
  if (canUseAiCodeDevelopment(orbitContextRuntime)) {
    t.skip(`The ${orbitContextRuntime} runtime is allowed to develop code.`);
    return;
  }

  const finishes: unknown[][] = [];
  const worker = Object.create(CardExecutionService.prototype) as CardExecutionService;
  Object.assign(worker, {
    controllers: new Map(),
    db: { one: async () => null },
    runs: { workerId: 'fixture', finish: async (...args: unknown[]) => { finishes.push(args); } },
    events: { boardChanged: () => {} },
    layouts: { assertExecutionAllowed: () => { assert.fail('restricted worker must stop before layout or executor access'); } },
  });

  await worker.processRun({ id: 'queued-run', card_id: 'card', user_id: 'actor' } as never);

  assert.equal(finishes.length, 1);
  assert.equal(finishes[0][1], 'failed');
  assert.match(String(finishes[0][3]), /somente no Forge e no Workspace/);
});
