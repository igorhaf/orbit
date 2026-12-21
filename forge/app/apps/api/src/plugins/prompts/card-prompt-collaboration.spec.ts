import {redact} from '../../execution/security';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createContextManifest, hashContextText, hashContextValue } from '../../execution/context-manifest';
import { observedContextSource } from '../../execution/context-runtime';
import type { Project, ProjectRegistry } from '../../execution/project-registry';
import type { DocumentResource } from '../../execution/types';
import { prepareRegisteredReview, selectPromptCollaboration } from './card-prompt-collaboration';

const agent = (id: string, permissions: string[]): DocumentResource => ({ id, kind: 'agents', name: id,
  body: 'Assess evidence and report defects.', metadata: { executor: 'codex', action: 'review-code', permissions }, hash: hashContextText(id) });
const docs = [agent('principal', ['filesystem.read']), agent('writer', ['filesystem.read', 'filesystem.write']), agent('reviewer', ['filesystem.read', 'process.execute'])];
const project: Project = { id: 'project', name: 'Fixture', root: '/fixture', resourcesRoot: '/fixture/.orbit',
  config: { agents: docs.map(doc => doc.id), prompt_collaboration: { reviewers: ['principal', 'writer', 'reviewer'] } }, resources: docs, warnings: [] };
const projects = {
  document: async (_project: Project, kind: string, id: string) => { const doc = docs.find(item => item.kind === kind && item.id === id); if (!doc) throw Error('unknown'); return doc; },
  documentSource: (_project: Project, doc: DocumentResource, actorId: string, scope: { workspaceId?: string }) => observedContextSource({ actorId, projectId: project.id, runtimeId: 'dev', workspaceId: scope.workspaceId ?? null }, `document:${doc.kind}/${doc.id}`, doc.kind, doc.body),
} as unknown as ProjectRegistry;
const permissions = ['filesystem.read', 'filesystem.write', 'process.execute'];

test('only a registered, authorized reviewer distinct from the principal may be selected', async () => {
  const result = await selectPromptCollaboration(projects, project, 'principal', permissions);
  assert.equal(result?.plan.agentId, 'reviewer');
  assert.deepEqual(result?.plan.permissions, ['filesystem.read', 'process.execute']);
  assert.equal(await selectPromptCollaboration(projects, project, 'principal', ['filesystem.read']), null);
  assert.equal(await selectPromptCollaboration(projects, { ...project, config: { agents: ['reviewer'] } }, 'principal', permissions), null);
  const changed = await selectPromptCollaboration(projects, { ...project, config: { ...project.config, prompt_collaboration: { reviewers: ['reviewer'], max_input: 8000 } } }, 'principal', permissions);
  assert.notEqual(hashContextValue(result?.plan), hashContextValue(changed?.plan));
});

test('the reviewer receives a bounded, attributable context from the demand and primary result', async () => {
  const selected = await selectPromptCollaboration(projects, project, 'principal', permissions);
  assert.ok(selected);
  const identity = { queue: 'card_ai_runs' as const, runId: 'run', cardId: 'card', cardRevision: 1, projectId: project.id, workspaceId: null, actorId: 'actor', runtimeId: 'dev', executor: 'codex', executionType: 'prompt' };
  const manifest = createContextManifest({ identity, sources: [], configuration: {}, git: null, checkout: null, assemblyPolicy: 'test', material: { contextHash: hashContextText(''), promptHash: hashContextText('') } });
  const prepared = prepareRegisteredReview({ id: 'parent', queue: 'card_ai_runs', runId: 'run', turn: 0, parentId: null, manifest, createdAt: manifest.capturedAt }, selected,
    { output: 'Primary response', fileChanges: [{ path: 'file.ts', kind: 'update', additions: 1, deletions: 0, diff: '+new code' }] }, { title: 'Demand', description: 'Acceptance criteria', instruction: 'Specific request', checklist: 'Check one' }, projects, project,redact);
  assert.equal(prepared.compilation.status, 'ready');
  for (const text of ['Specific request', 'Acceptance criteria', 'Primary response', 'new code', 'Assess evidence']) assert.ok(prepared.compilation.text.includes(text), text);
  assert.equal(prepared.compilation.turn, 1);
  assert.ok(prepared.compilation.metrics.compiledEstimatedTokens <= selected.plan.maxInput);
  assert.ok(prepared.sources.some(source => source.id === 'collaboration:parent' && source.trust === 'result'));
});
