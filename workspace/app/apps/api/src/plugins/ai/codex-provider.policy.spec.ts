import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpException } from '@nestjs/common';
import { orbitContextRuntime } from '../../orbit-architecture';
import { aiCodeAssistanceUnavailableMessage, canUseAiCodeDevelopment } from '../../execution/runtime-code-policy';
import { CodexAiService } from './codex-provider';

test('Codex text and prompt boundaries preserve product restrictions without invoking a provider', async t => {
  if (canUseAiCodeDevelopment(orbitContextRuntime)) return t.skip('Engineering runtimes retain code development capability.');
  const service = new CodexAiService();
  let calls = 0;
  const internal = service as unknown as { run: (...args: unknown[]) => Promise<string | { output: string; sessionId: string | null; fileChanges: never[]; activities: never[] }> };
  internal.run = async () => { calls++; return 'Texto de assistência.'; };

  await assert.rejects(() => service.complete('Gere um componente React para cadastro.'), (error: unknown) => error instanceof HttpException && error.getStatus() === 403);
  assert.equal(calls, 0);
  assert.equal(await service.complete('Resuma este fluxo administrativo.'), 'Texto de assistência.');

  internal.run = async () => { calls++; return '```typescript\nexport const enabled = true;\n```'; };
  assert.equal(await service.complete('Organize os dados do quadro.'), aiCodeAssistanceUnavailableMessage());
  let effectiveMode: unknown;
  internal.run = async (...args) => {
    calls++;
    effectiveMode = args[8];
    return { output: 'Texto de assistência retomada.', sessionId: null, fileChanges: [], activities: [] };
  };
  const resumed = await service.execute(
    'Resuma o cartão.', process.cwd(), 'gpt-6-luna', 'low', undefined, undefined, undefined, undefined,
    'bypass', [], ['src/generated.ts'], [['npm', 'test']],
  );
  assert.equal(resumed.output, 'Texto de assistência retomada.');
  assert.equal(effectiveMode, 'planning');
  assert.equal(calls, 3);

  for (const result of [
    { output: 'Atualização concluída.', sessionId: 'run-files', fileChanges: [{ path: 'src/generated.ts', kind: 'add', additions: 1, deletions: 0, diff: '+export const changed = true;' }], activities: [] },
    { output: 'Verificação concluída.', sessionId: 'run-command', fileChanges: [], activities: [{ id: 'command-1', kind: 'command', command: 'npm test', output: 'pass', status: 'completed' }] },
  ]) {
    internal.run = async () => { calls++; return result as never; };
    await assert.rejects(
      () => service.execute('Resuma o cartão.', process.cwd(), 'gpt-6-luna', 'low', undefined, undefined, undefined, undefined, 'planning'),
      (error: unknown) => error instanceof HttpException && error.getStatus() === 403,
    );
  }
  assert.equal(calls, 5);
});
