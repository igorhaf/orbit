import assert from 'node:assert/strict';
import test from 'node:test';
import { PromptSessionsService } from './plugins/ai/prompt-sessions';

test('Workspace creates projects only from provisioned Core products, never arbitrary local paths', async () => {
  const service = new PromptSessionsService({ one: async () => null } as never, {} as never, {} as never, {} as never);

  await assert.rejects(
    () => service.createProject('user-1', { name: 'Legacy folder', local_path: '/tmp' }),
    (error: unknown) => {
      const detail = error as { status?: number; response?: { message?: string } };
      return detail.status === 400 && String(detail.response?.message).includes('produto Core em products/');
    },
  );
});
