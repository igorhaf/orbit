import { HttpException } from '@nestjs/common';
import type { Db } from '../../db';
import type { AccessService } from '../../access/access';
import type { EnvironmentControl, CoreCompatibilityReport } from './environment-management';
import type { EnvironmentProvisioningService } from './provisioning';
import type { SpiderOperationsService } from '../spider-operations/spider-operations.service';
import type { ControlServiceRequest } from './control-service-gateway';

export type ControlServiceDispatchDependencies = {
  db: Db;
  access: AccessService;
  control: EnvironmentControl;
  report: CoreCompatibilityReport;
  provisioning: EnvironmentProvisioningService;
  spider: SpiderOperationsService;
};

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpException('Solicitação inválida.', 400);
  return value as Record<string, unknown>;
}

export async function dispatchControlServiceRequest(request: ControlServiceRequest, services: ControlServiceDispatchDependencies) {
  const actor = await services.db.one<{ id: string }>('SELECT id FROM users WHERE is_root=true AND NOT disabled ORDER BY created_at,id LIMIT 1');
  if (!actor) throw new HttpException('O Control ainda não possui um perfil ROOT ativo para autorizar a ponte.', 503);
  const write = request.method === 'POST';
  await services.access.require(actor.id, write ? 'environments.manage' : 'environments.read');
  const target = new URL(request.path, 'http://control.invalid');
  const path = target.pathname;
  const body = request.body;

  if (path.startsWith('/environment-management')) {
    const suffix = path.slice('/environment-management'.length);
    if (path === '/environment-management/runtime' && !write) return services.report.report();
    if (path === '/environment-management/provision/workspaces' && !write) return services.provisioning.workspaceGroups();
    if (path === '/environment-management/provision/options' && !write) return services.provisioning.provisioningOptions();
    if (path === '/environment-management/provision/environments' && write) return services.provisioning.createEnvironment(object(body));
    if (path === '/environment-management/provision/workspace-project' && write) {
      const value = object(body);
      if (Object.keys(value).some(key => !['requestId', 'title', 'groupId', 'environmentId', 'lists', 'sourceJobId', 'demandIds'].includes(key))
        || typeof value.requestId !== 'string' || typeof value.title !== 'string' || typeof value.groupId !== 'string'
        || typeof value.environmentId !== 'string' || value.lists !== undefined && !Array.isArray(value.lists)
        || value.demandIds !== undefined && !Array.isArray(value.demandIds)) throw new HttpException('Solicitação de projeto inválida.', 400);
      return services.provisioning.createWorkspaceProject({
        requestId: value.requestId, title: value.title, groupId: value.groupId, environmentId: value.environmentId,
        lists: Array.isArray(value.lists) ? value.lists.map(String) : undefined,
        sourceJobId: typeof value.sourceJobId === 'string' ? value.sourceJobId : undefined,
        demandIds: Array.isArray(value.demandIds) ? value.demandIds.map(String) : undefined,
      });
    }
    const action = path.match(/^\/environment-management\/applications\/([a-z][a-z0-9-]{0,79})\/actions$/);
    if (action && write) return services.control.action(actor.id, action[1], object(body).action);
    const docker = path.match(/^\/environment-management\/docker\/([a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127})\/stop$/);
    if (docker && write) return services.control.stopDocker(actor.id, docker[1]);
    const localPath = suffix || '/environments';
    return services.control.request(actor.id, `${localPath}${target.search}`, write ? object(body) : undefined);
  }

  if (path === '/spider-operations' && !write) return services.spider.overview();
  const logs = path.match(/^\/spider-operations\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/logs$/);
  if (logs && !write) return services.spider.logs(logs[1], target.searchParams.get('after') || undefined);
  const demands = path.match(/^\/spider-operations\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/demands$/);
  if (demands && !write) return services.spider.demands(demands[1]);
  const approve = path.match(/^\/spider-operations\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/demands\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/approve$/);
  if (approve && write) {
    const value = object(body);
    if (Object.keys(value).some(key => key !== 'reason') || typeof value.reason !== 'string' || !value.reason.trim() || value.reason.length > 4000) throw new HttpException('Solicitação de aprovação inválida.', 400);
    const result = await services.spider.approveDemand(approve[1], approve[2], value.reason.trim());
    await services.access.audit(actor.id, 'spider.demand.approved', `${approve[1]}:${approve[2]} via Workspace ${request.actorId}`);
    return result;
  }
  const action = path.match(/^\/spider-operations\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/actions$/);
  if (action && write) {
    const value = object(body);
    if (Object.keys(value).some(key => !['action', 'reason'].includes(key)) || !['retry', 'intervene'].includes(String(value.action))
      || typeof value.reason !== 'string' || !value.reason.trim() || value.reason.length > 4000) throw new HttpException('Solicitação de intervenção inválida.', 400);
    const result = await services.spider.action(action[1], value.action as 'retry' | 'intervene', value.reason.trim());
    await services.access.audit(actor.id, 'spider.job.action', `${action[1]}:${String(value.action)} via Workspace ${request.actorId}`);
    return result;
  }
  throw new HttpException('Recurso do Control inexistente.', 404);
}
