import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processVoiceRequest } from '../application/voice-request';
import { response } from './model';

const key = { skill: 'fixture', id: 'id', owner: 'owner', hash: 'hash' };

test('voice replay with a mismatched owner or request hash never returns the previous reply', async () => {
  for (const row of [
    { owner_id: 'other', request_hash: key.hash },
    { owner_id: key.owner, request_hash: 'other' },
  ]) {
    const store = {
      claimRequest: async () => null,
      getRequest: async () => ({ ...row, response: response('private') }),
      completeRequest: async () => assert.fail(),
    };
    assert.deepEqual(
      await processVoiceRequest(
        store,
        key,
        async () => assert.fail(),
        () => assert.fail(),
      ),
      { kind: 'conflict' },
    );
  }
});

test('voice request records a failed dispatch once and replays its safe response', async () => {
  const value = response('failed');
  let previous: ReturnType<typeof response> | null = null;
  const store = {
    claimRequest: async () => (previous ? null : { request_id: key.id }),
    getRequest: async () => ({ owner_id: key.owner, request_hash: key.hash, response: previous }),
    completeRequest: async (skill: string, id: string, state: string, result: typeof value) => {
      assert.deepEqual([skill, id, state, result], [key.skill, key.id, 'failed', value]);
      previous = result;
      return [];
    },
  };
  let calls = 0;
  for (let i = 0; i < 2; i++) {
    const result = await processVoiceRequest(
      store,
      key,
      async () => {
        calls++;
        throw new Error('fixture');
      },
      () => value,
    );
    assert.deepEqual(result, { kind: 'reply', value });
  }
  assert.equal(calls, 1);
});
