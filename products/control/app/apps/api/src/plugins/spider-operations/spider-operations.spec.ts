import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { SpiderOperationsController } from './spider-operations.controller';
import { SpiderOperationsService } from './spider-operations.service';

const originalUrl = process.env.ORBIT_SPIDER_FORGE_API_URL;
const originalToken = process.env.ORBIT_SPIDER_FORGE_API_TOKEN;
const originalFetch = globalThis.fetch;

afterEach(() => {
  if (originalUrl === undefined) delete process.env.ORBIT_SPIDER_FORGE_API_URL;
  else process.env.ORBIT_SPIDER_FORGE_API_URL = originalUrl;
  if (originalToken === undefined) delete process.env.ORBIT_SPIDER_FORGE_API_TOKEN;
  else process.env.ORBIT_SPIDER_FORGE_API_TOKEN = originalToken;
  globalThis.fetch = originalFetch;
});

test('reports disconnected without exposing an unconfigured Forge endpoint', async () => {
  delete process.env.ORBIT_SPIDER_FORGE_API_URL;
  delete process.env.ORBIT_SPIDER_FORGE_API_TOKEN;
  const report = await new SpiderOperationsService().overview();
  assert.equal(report.connection, 'disconnected');
  assert.deepEqual(report.jobs, []);
  assert.equal(JSON.stringify(report).includes('TOKEN'), false);
});

test('normalizes Forge activity and redacts credentials from structured messages', async () => {
  process.env.ORBIT_SPIDER_FORGE_API_URL = 'https://forge.example.test/api';
  process.env.ORBIT_SPIDER_FORGE_API_TOKEN = 'control-secret';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    assert.equal(String(input), 'https://forge.example.test/api/spider-operations/jobs?limit=100');
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer control-secret');
    return Response.json({ jobs: [{ id: 'spider-1', status: 'running', stage: 'crawl', summary: 'token=leak-me', updatedAt: '2026-11-26T12:00:00Z', raw: 'ignored' }] });
  }) as typeof fetch;
  const report = await new SpiderOperationsService().overview();
  assert.equal(report.connection, 'connected');
  assert.equal('summary' in (report.jobs[0] || {}), false);
  assert.equal(JSON.stringify(report).includes('leak-me'), false);
  assert.equal(JSON.stringify(report).includes('ignored'), false);
});

test('only returns explicitly approved demands for Workspace import and removes PII from evidence', async () => {
  process.env.ORBIT_SPIDER_FORGE_API_URL = 'https://forge.example.test/api';
  process.env.ORBIT_SPIDER_FORGE_API_TOKEN = 'control-secret';
  globalThis.fetch = (async (input: string | URL | Request) => {
    assert.equal(String(input), 'https://forge.example.test/api/spider-operations/jobs/job-1/demands?limit=501');
    return Response.json({ demands: [
      { id: 'demand-1', title: 'Criar fluxo de agenda para pessoa@example.com', description: 'Telefone +55 (81) 99999-1234 deve ser removido', list: 'Descoberta', evidenceUrl: 'https://saas.example.test/settings?token=private', evidenceExcerpt: 'login: ana password=private', confidence: 0.92, classification: 'observed', reviewStatus: 'approved' },
      { id: 'demand-2', title: 'Demanda ainda em revisão', description: '', list: 'Validação', confidence: null, classification: 'inferred', reviewStatus: 'proposed' },
    ] });
  }) as typeof fetch;
  const service = new SpiderOperationsService();
  const approved = await service.approvedDemands('job-1', ['demand-1']);
  assert.equal(approved.length, 1);
  assert.equal(approved[0]?.reviewStatus, 'approved');
  assert.match(approved[0]?.title || '', /\[email removido\]/);
  assert.match(approved[0]?.description || '', /\[telefone removido\]/);
  assert.equal(approved[0]?.evidenceUrl, 'https://saas.example.test');
  assert.match(approved[0]?.evidenceExcerpt || '', /\[redacted\]/);
  await assert.rejects(service.approvedDemands('job-1', ['demand-2']), /Todas as demandas precisam continuar aprovadas/);
  await assert.rejects(service.approvedDemands('job-1', ['demand-1', 'demand-1']), /únicas e válidas/);
});

test('approves a demand through Forge and validates its acknowledgement', async () => {
  process.env.ORBIT_SPIDER_FORGE_API_URL = 'https://forge.example.test/api';
  process.env.ORBIT_SPIDER_FORGE_API_TOKEN = 'control-secret';
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    assert.equal(String(input), 'https://forge.example.test/api/spider-operations/jobs/job-1/demands/demand-1/approve');
    assert.equal(init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(init?.body)), { reason: 'Validação concluída.' });
    return Response.json({ status: 'approved', extra: 'ignored' });
  }) as typeof fetch;
  const result = await new SpiderOperationsService().approveDemand('job-1', 'demand-1', 'Validação concluída.');
  assert.deepEqual(result, { status: 'approved' });
});

test('requires read and manage permissions in the controller before calling the client', async () => {
  const requested: string[] = [];
  const audited: string[] = [];
  let queried = 0;
  const access = { require: async (_actor: string, permission: string) => { requested.push(permission); }, audit: async (_actor: string, action: string, entity: string) => { audited.push(`${action}:${entity}`); } };
  const spider = { overview: async () => { queried += 1; return { connection: 'disconnected' }; }, action: async () => ({ ok: true }), demands: async () => ({ demands: [] }), approveDemand: async () => ({ status: 'approved' }) };
  const controller = new SpiderOperationsController(access as never, spider as never);
  await controller.overview({ orbitActor: 'root-1' } as never);
  await controller.action({ orbitActor: 'root-1' } as never, 'job-1', { action: 'retry', reason: 'Retry após revisão.' });
  await controller.approveDemand({ orbitActor: 'root-1' } as never, 'job-1', 'demand-1', { reason: 'Revisado.' });
  assert.deepEqual(requested, ['environments.read', 'environments.manage', 'environments.manage']);
  assert.deepEqual(audited, ['spider.demand.approved:job-1:demand-1']);
  assert.equal(queried, 1);
});
