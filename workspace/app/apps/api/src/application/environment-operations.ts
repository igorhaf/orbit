import type { EnvironmentPorts, OperationBody } from '../ports/environment-operations';
import { isProjectInput, metricDays, validAction } from '../domain/environment-operations';
export class EnvironmentRequests {
  constructor(private readonly ports: EnvironmentPorts) {}
  private enabled() {
    if (!this.ports.enabled()) this.ports.fail('A gestão de ambientes está desativada.', 409);
  }
  private async authorize(user: string, body?: OperationBody) {
    this.enabled();
    if (user !== 'system') await this.ports.authorize(user, body ? 'environments.manage' : 'environments.read');
  }
  async request(user: string, path: string, body?: Record<string, unknown>, authorization = '') {
    await this.authorize(user, body);
    const [route, query = ''] = path.split('?');
    if (route === '/overview' && !body) return this.ports.host.overview();
    if (route === '/rag' && !body) return this.ports.rag.overview();
    if (route === '/ai-metrics' && !body) {
      const days = metricDays(new URLSearchParams(query).get('days'));
      if (days === null) return this.ports.fail('Período inválido; use 7, 30 ou 90 dias.', 400);
      return this.ports.rag.aiEconomy(days);
    }
    if (
      (route === '/environments' && !body) ||
      (route === '/jobs' && !body) ||
      (route === '/plans' && body) ||
      (route === '/jobs' && body) ||
      /^\/jobs\/[0-9a-f-]{36}(?:\/log|\/recover)?$/i.test(route)
    )
      return this.ports.releases.handle(path, body ? 'POST' : 'GET', user, body, authorization);
    const action = /^\/applications\/([a-z][a-z0-9-]{0,79})\/actions$/.exec(route);
    if (action && body && Object.keys(body).every((key) => key === 'action'))
      return this.dispatchAction(user, action[1], body.action);
    if (route === '/provision/environments' && body) return this.ports.provisioning.createEnvironment(body);
    if (route === '/provision/workspaces' && !body) return this.ports.provisioning.workspaceGroups(authorization);
    if (route === '/provision/options' && !body) return this.ports.provisioning.provisioningOptions(authorization);
    if (route === '/provision/workspace-project' && body)
      return isProjectInput(body)
        ? this.ports.provisioning.createWorkspaceProject(body, authorization)
        : this.ports.fail('Solicitação de projeto inválida.', 400);
    return this.ports.fail('Recurso de operações inexistente.', 404);
  }
  async requestSpider(user: string, path: string, body?: Record<string, unknown>) {
    await this.authorize(user, body);
    if (!path) return this.ports.spider.overview();
    const [route, query = ''] = path.split('?');
    let match = /^\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/logs$/.exec(route);
    if (match) return this.ports.spider.logs(match[1], new URLSearchParams(query).get('after') || undefined);
    match = /^\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/demands$/.exec(route);
    if (match) return this.ports.spider.demands(match[1]);
    match = /^\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/demands\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/approve$/.exec(
      route,
    );
    if (match && body && typeof body.reason === 'string')
      return this.ports.spider.approveDemand(match[1], match[2], body.reason);
    match = /^\/jobs\/([a-zA-Z0-9][a-zA-Z0-9._:-]{0,119})\/actions$/.exec(route);
    if (match && body && (body.action === 'retry' || body.action === 'intervene') && typeof body.reason === 'string')
      return this.ports.spider.action(match[1], body.action, body.reason);
    return this.ports.fail('Recurso de rastreio inexistente.', 404);
  }

  private dispatchAction(user:string, id: string, action: unknown) {
    if (!validAction(action)) return this.ports.fail('Ação inválida.', 400);
    if(this.ports.host.authorizedAction)return this.ports.host.authorizedAction(user,id,action);
    return this.ports.host.action(id, action);
  }
  async action(user: string, id: string, action: unknown) {
    this.enabled();
    await this.ports.authorize(user, 'environments.manage');
    return this.dispatchAction(user, id, action);
  }
}
