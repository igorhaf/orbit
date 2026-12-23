import test from 'node:test';
import assert from 'node:assert/strict';
import { preparePromptSession, submitSavedComment } from './prompt-session';
import { type CardContext, type SavedComment, promptSelection } from '../domain/prompt-session';
import type { PromptSessionReader } from '../ports/prompt-session';
const fail = (message: string, status?: number): never => {
  throw new Error(String(status) + ' ' + message);
};
const card = {
  id: 'id',
  card_revision: 1,
  title: 'title',
  description: '',
  ai_execution_mode: 'planning',
  ai_model: 'card',
  ai_effort: null,
  ai_project_id: null,
  ai_default_project_id: 'default',
  ai_default_model: 'board',
  ai_default_effort: null,
  project_ai_default_model: 'project',
  project_ai_default_effort: 'low',
  user_ai_default_model: 'global',
  user_ai_default_effort: 'medium',
} satisfies CardContext;
const saved: SavedComment = { card_id: 'card', author_id: 'user', author_label: null, job_status: null };
const reader: PromptSessionReader = {
  comment: async () => saved,
  project: async (id, user) =>
    user === 'user' ? { id, name: 'name', local_path: 'path', is_internal_orbit: false } : null,
};
test('prompt settings retain per-field precedence and project authorization', async () => {
  const reply = { project_id: 'comment', model: 'reply', effort: 'high' as const };
  assert.deepEqual(promptSelection(card, undefined, undefined, fail), {
    model: 'card',
    effort: 'low',
    projectId: 'default',
  });
  assert.deepEqual(promptSelection(card, { ...reply, model: 'resume', effort: 'low' }, reply, fail), {
    model: 'resume',
    effort: 'low',
    projectId: 'comment',
  });
  assert.equal((await preparePromptSession(reader, 'user', card, undefined, reply, fail)).model, 'reply');
  await assert.rejects(preparePromptSession(reader, 'other', card, undefined, reply, fail), /404/);
  assert.throws(() => promptSelection({ ...card, ai_default_project_id: null }, undefined, undefined, fail), /409/);
});
test('rejected saved comments cannot prepare, enqueue or start a prompt', async () => {
  const calls: string[] = [];
  const host = {
    commentSettings: async () => {
      calls.push('settings');
      return { projectId: 'p', model: 'm', effort: 'low' as const };
    },
    enqueueComment: async () => {
      calls.push('enqueue');
    },
    startCommentQueue: async () => {
      calls.push('start');
    },
  };
  for (const comment of [
    null,
    { ...saved, author_id: 'other' },
    { ...saved, author_label: 'GPT' },
    { ...saved, job_status: 'running' },
  ]) {
    await assert.rejects(
      submitSavedComment({ ...reader, comment: async () => comment }, 'id', 'user', host, fail),
      /40[349]/,
    );
  }
  assert.deepEqual(calls, []);
  await submitSavedComment(reader, 'id', 'user', host, fail);
  assert.deepEqual(calls, ['settings', 'enqueue', 'start']);
});
