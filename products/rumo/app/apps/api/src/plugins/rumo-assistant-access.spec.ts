import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HttpException } from '@nestjs/common';
import { RumoAssistantService } from './rumo-assistant';
import { PostgresAssistant } from '../infrastructure/rumo-assistant';
import { PromptSessionNotFoundError } from './prompts/session-lifecycle';
const id = '11111111-1111-4111-8111-111111111111';
for (const kind of ['finance', 'nutrition', 'unknown'])
  for (const enabled of [true, false]) {
    test('history checks current permission before reading ' + kind + ' messages, enabled=' + enabled, async () => {
      let reads = 0;
      const grants: string[] = [];
      const db = {
        one: async () => ({ id, agent_id: kind }),
        query: async () => {
          reads++;
          return [];
        },
      };
      const plugins = { isEnabled: (name: string) => name !== 'rumo-' + kind || enabled };
      const access = {
        isProfileSimulation: () => false,
        require: async (user: string, permission: string) => {
          assert.equal(user, 'owner');
          grants.push(permission);
          if (permission !== 'plugin.rumo-assistant.read') throw new HttpException('revoked', 403);
        },
      };
      const service = new RumoAssistantService(
        db as never,
        plugins as never,
        access as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );
      await assert.rejects(
        service.conversation('owner', id),
        (e) => e instanceof HttpException && e.getStatus() === 403,
      );
      assert.deepEqual(grants, [
        'plugin.rumo-assistant.read',
        ...(enabled && kind !== 'unknown' ? ['plugin.rumo-' + kind + '.read'] : []),
      ]);
      assert.equal(reads, 0);
    });
  }
test('turn refuses a changed agent and foreign owners', async () => {
  const session = new PostgresAssistant({
    one: async () => ({ agent_id: 'general', agent_key: 'different' }),
  } as never).sessions(async () => {}, { ownerId: 'owner', conversationId: id, agentKey: 'general', kind: 'general' });
  assert.equal(await session.owns('owner', id), false);
  await assert.rejects(session.history('foreign', id, 6), PromptSessionNotFoundError);
});
test('a stale turn cannot report a successful finish', async () => {
  const session = new PostgresAssistant({ one: async () => null } as never).sessions(async () => {}, {
    ownerId: 'owner',
    conversationId: id,
    agentKey: 'general',
    kind: 'general',
  });
  await assert.rejects(
    session.finish({ ownerId: 'owner', conversationId: id, messageId: id, status: 'success', content: 'test' }),
    PromptSessionNotFoundError,
  );
});
