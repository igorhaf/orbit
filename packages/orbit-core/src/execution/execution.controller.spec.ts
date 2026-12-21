import assert from 'node:assert/strict';
import test from 'node:test';
import { ForbiddenException } from '@nestjs/common';
import { orbitContextRuntime } from '../orbit-architecture';
import { CardExecutionController } from './execution.controller';
import { CardExecutionService } from './execution.service';
import { composeExecutionHostOperations } from './host-adapters';
import { canExecuteCodeLocally, canUseAiCodeDevelopment } from './runtime-code-policy';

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
    () => controller.knowledgeImpact(request, 'card'),
    () => controller.knowledgeHistory(request, 'card', {}),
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

test('worker rejects local code execution outside Forge before accessing dependencies', {
  skip: canExecuteCodeLocally(orbitContextRuntime),
}, async () => {
  const worker = Object.create(CardExecutionService.prototype) as CardExecutionService;
  const database = new Proxy({}, { get: () => assert.fail('Worker accessed the database before rejecting local execution') });
  Object.assign(worker, { hostOperations: composeExecutionHostOperations(database as never) });
  for (const dependency of ['controllers', 'db', 'runs', 'layouts', 'executors']) {
    Object.defineProperty(worker, dependency, {
      get: () => assert.fail(`Worker accessed ${dependency} before rejecting local execution`),
    });
  }

  await assert.rejects(
    () => worker.processRun({ id: 'queued-run', card_id: 'card', user_id: 'actor' } as never),
    error => error instanceof ForbiddenException && error.getStatus() === 403,
  );
});

test('POST forwards the expected technical revision independently from the base revision',{
  skip:!canUseAiCodeDevelopment(orbitContextRuntime),
},async()=>{
  const request={expected_card_revision:12,expected_development_facet_revision:2,request_key:'technical'};
  const service={enqueue:async (...args:unknown[])=>{assert.deepEqual(args,['card','actor',request]);return {id:'run',status:'queued'}}};
  const controller=new CardExecutionController(service as never,{user:()=> 'actor'} as never,{} as never);
  assert.deepEqual(await controller.run({} as never,'card',request),{id:'run',status:'queued'});
});
