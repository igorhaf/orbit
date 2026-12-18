import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import { assertGastroAiRegistryPolicy, isGastroAiRoute } from './gastro-ai-policy';
import { PromptSessionsService } from './plugins/ai/prompt-sessions';
import { AlexaOrbitService } from './alexa-orbit/alexa-orbit.service';

test('Gastro blocks direct AI, Codex, planner suggestion, card prompt and tooling endpoints', () => {
  for (const path of [
    '/ai/models', '/ai/schedule', '/codex/queues', '/cards/ai/merge',
    '/cards/00000000-0000-4000-8000-000000000001/ai',
    '/cards/00000000-0000-4000-8000-000000000001/comments/ai',
    '/cards/00000000-0000-4000-8000-000000000001/prompt',
    '/cards/00000000-0000-4000-8000-000000000001/prompt-preview',
    '/cards/00000000-0000-4000-8000-000000000001/prompt-contexts',
    '/cards/00000000-0000-4000-8000-000000000001/prompt-settings',
    '/cards/00000000-0000-4000-8000-000000000001/prompt-runs',
    '/boards/00000000-0000-4000-8000-000000000001/prompt-settings',
    '/prompt-contexts',
    '/cards/00000000-0000-4000-8000-000000000001/prompt-notifications/read',
    '/comments/00000000-0000-4000-8000-000000000001/execute', '/tools/diagnostics',
  ]) assert.equal(isGastroAiRoute(path), true, path);
  for (const path of ['/health', '/planner', '/planner/focus-events', '/cards/00000000-0000-4000-8000-000000000001']) {
    assert.equal(isGastroAiRoute(path), false, path);
  }
});

test('Gastro registry cannot publish AI or AI planner capabilities', () => {
  assert.doesNotThrow(() => assertGastroAiRegistryPolicy({list: () => [{id:'planner',capabilities:[{id:'plan.read'},{id:'plan.write'}]}]}));
  assert.throws(() => assertGastroAiRegistryPolicy({list: () => [{id:'ai'}]}), /plugin ai cannot be registered/);
  assert.throws(() => assertGastroAiRegistryPolicy({list: () => [{id:'planner',capabilities:[{id:'plan.suggest'}]}]}), /planner cannot expose AI suggestions/);
});

test('Gastro prompt session service does not start an AI queue worker or query the database', async () => {
  const service = Object.create(PromptSessionsService.prototype) as PromptSessionsService;
  let databaseCalls = 0;
  Object.assign(service, {
    staleRunTimer: null,
    db: { async query() { databaseCalls++; return []; } },
    codex: { isAvailable() { return true; } },
  });
  await service.onModuleInit();
  assert.equal(Reflect.get(service, 'staleRunTimer'), null);
  const maintain = Reflect.get(service, 'maintainAiQueues') as () => Promise<void>;
  await maintain.call(service);
  assert.equal(databaseCalls, 0);
});

test('Gastro does not start the disabled Alexa AI queue timer', () => {
  const service = Object.create(AlexaOrbitService.prototype) as AlexaOrbitService;
  Object.assign(service, {
    plugins: { isEnabled: () => false },
    ai: {},
    vault: {},
    timer: undefined,
  });
  service.onModuleInit();
  assert.equal(Reflect.get(service, 'timer'), undefined);
});

test('Gastro production composition enforces the AI-free registry, Planner and route boundary without an AI retention worker', () => {
  const source = readFileSync('src/main.ts', 'utf8');
  const promptSessions = readFileSync('src/plugins/ai/prompt-sessions.ts', 'utf8');
  assert.doesNotMatch(source, /registry\.register\(aiPluginDefinition/);
  assert.doesNotMatch(source, /OrbitKnowledgeRetentionService/);
  assert.match(source, /assertGastroAiRegistryPolicy\(registry\)/);
  assert.match(source, /new PlannerPlugin\(db,features,undefined,projects\)/);
  assert.match(source, /app\.get\(CodexAiService\)\.setAvailability\(\(\)=>false\)/);
  assert.match(source, /resolveHostPluginRoute\(plugins,path,\{override:isGastroAiRoute\(path\)\?'ai':undefined\}\)/);
  assert.match(promptSessions, /async onModuleInit\(\)\{\s*if\(String\(orbitContextRuntime\)==='gastro-oceanica'\)return;/);
  assert.match(promptSessions, /private async maintainAiQueues\(\)\{\s*if\(String\(orbitContextRuntime\)==='gastro-oceanica'\)return;/);
});
