import { ConflictException, HttpException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { isIP } from 'node:net';
import { promisify } from 'node:util';
import { SpiderOperationsService, type SpiderDemand } from './spider-operations';
import { readRegistry } from './model';

const execute = promisify(execFile);
const slugPattern = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const safeText = (value: unknown, max: number) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max ? value.trim() : '';

type ProductProfile = { id: string; name: string; app: string; basedOn: string; coreValidationEnvironment?: string; ports: { web: number; api: number }; database: { name: string }; plugins: { enabled: string[] } };
export type WorkspaceProjectInput = { requestId: string; title: string; groupId: string; environmentId: string; lists?: string[]; sourceJobId?: string; demandIds?: string[] };
const redactPublicText = (value: string) => value
  .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[e-mail removido]')
  .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[CPF removido]')
  .replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '[CNPJ removido]')
  .replace(/\b(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4}\b/g, '[telefone removido]');

/** Creates product scaffolds and Workspace boards through the product's public API.
 * It never installs dependencies, applies migrations, starts services, or writes to another runtime's database.
 */
@Injectable()
export class EnvironmentProvisioningService {
  private pending = new Set<string>();
  private workspaceImportActive = false;
  private readonly root = resolve(process.env.ORBIT_ROOT_DIR || resolve(process.cwd(), '../../../..'));
  constructor(@Inject(SpiderOperationsService) private readonly spider: SpiderOperationsService) {}

  private async persistRequestHistory(path: string, history: Record<string, { status: string; boardId?: string; title?: string }>) {
    const temporary = `${path}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(history, null, 2), { mode: 0o600, flag: 'wx' });
    try { await rename(temporary, path); }
    catch (error) { await unlink(temporary).catch(() => undefined); throw error; }
  }

  private async repositoryReady() {
    const cli = resolve(this.root, 'tools/orbit/cli.mjs');
    try {
      const stat = await lstat(cli);
      if (!stat.isFile() || stat.isSymbolicLink()) throw new Error();
      return cli;
    } catch {
      throw new ServiceUnavailableException('A criação de ambientes requer ORBIT_ROOT_DIR apontando para a raiz do monorepo.');
    }
  }

  async createEnvironment(input: Record<string, unknown>) {
    if (Object.keys(input).some(key => !['id', 'name'].includes(key))) throw new HttpException('Use somente identificador e nome do novo ambiente.', 400);
    const id = safeText(input.id, 48).toLowerCase();
    const name = safeText(input.name, 80);
    if (!slugPattern.test(id) || !name) throw new HttpException('Identificador ou nome inválido.', 400);
    if (['core', 'control', 'forge', 'workspace', 'dev', 'prod', 'safdoulas', 'suinda', 'gastro-oceanica', 'rumo', 'adope'].includes(id)) throw new ConflictException('Este identificador pertence a um ambiente existente ou reservado.');
    if (this.pending.has(id)) throw new ConflictException('Já existe uma criação deste ambiente em andamento.');
    this.pending.add(id);
    try {
      const cli = await this.repositoryReady();
      const destination = resolve(this.root, 'products', id);
      if (!destination.startsWith(`${resolve(this.root, 'products')}/`)) throw new HttpException('Destino inválido.', 400);
      let alreadyGenerated=false;
      try {
        const destinationInfo=await lstat(destination);
        if(destinationInfo.isSymbolicLink()||!destinationInfo.isDirectory())throw new ConflictException('O destino do produto já existe e não é uma pasta gerada pela Orbita.');
        const profilePath=resolve(destination,'product.profile.json'),profileInfo=await lstat(profilePath);
        if(profileInfo.isSymbolicLink()||!profileInfo.isFile()||profileInfo.size>100_000)throw new ConflictException('O manifesto do produto não é válido.');
        const existingProfile=JSON.parse(await readFile(profilePath,'utf8')) as ProductProfile;
        if(existingProfile.id!==id||existingProfile.name!==name||existingProfile.app!==`products/${id}/app`||existingProfile.basedOn!=='core')throw new ConflictException('Já existe um produto diferente com este identificador.');
        alreadyGenerated=true;
      } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }

      if(!alreadyGenerated)await execute(process.execPath, [cli, 'generate', 'product', id, '--name', name, '--base', 'core', '--plugins', 'none', '--write'], {
        cwd: this.root,
        timeout: 120_000,
        maxBuffer: 8 * 1024 * 1024,
        env: { PATH: process.env.PATH || '', HOME: process.env.HOME || '', ORBIT_ROOT_DIR: this.root },
      });

      const profileFile = resolve(destination, 'product.profile.json');
      const profile = JSON.parse(await readFile(profileFile, 'utf8')) as ProductProfile;
      if (profile.id !== id || profile.name !== name || profile.app !== `products/${id}/app` || profile.basedOn !== 'core' || profile.coreValidationEnvironment !== 'core' || profile.plugins?.enabled?.includes('ai') || profile.plugins?.enabled?.includes('codex-ide')) {
        throw new ConflictException('Perfil gerado não corresponde ao produto assistivo solicitado; cadastro interrompido.');
      }
      if (!readRegistry(this.root).applications.some(app => app.id === id && app.path === profile.app && app.monitoringOnly)) throw new ConflictException('A instância física do produto está incompleta; o cadastro não foi disponibilizado.');
      return { ok: true, environment: { id, name, path: profile.app, ports: profile.ports, status: alreadyGenerated?'already-generated':'created-not-started', monitoringOnly: true, enabledPlugins: profile.plugins.enabled } };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      const code = (error as NodeJS.ErrnoException).code;
      if(error instanceof Error&&/Evidência de aprovação Core/.test(error.message))throw new ConflictException('A aprovação do scaffold Core está ausente ou desatualizada. Atualize a validação Core antes de criar novos produtos.');
      throw new HttpException(code === 'ETIMEDOUT' ? 'A geração do produto excedeu o tempo permitido.' : 'Não foi possível gerar e cadastrar o ambiente. Consulte os registros de operação do Workspace.', 409);
    } finally { this.pending.delete(id); }
  }

  private workspaceApi(authorization: string) {
    const raw = process.env.ORBIT_WORKSPACE_API_URL || 'http://127.0.0.1:4000';
    let url: URL;
    try { url = new URL(raw); } catch { throw new ServiceUnavailableException('Configure ORBIT_WORKSPACE_API_URL para conectar a automação local ao Workspace.'); }
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/' || url.protocol === 'http:' && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
      throw new ServiceUnavailableException('A URL de serviço do Workspace precisa ser HTTPS ou loopback HTTP, sem credenciais ou caminhos.');
    }
    if (!/^Bearer\s+[^\s]{24,8192}$/i.test(authorization)) throw new ServiceUnavailableException('A sessão autenticada do Workspace não está disponível para concluir a operação.');
    return { base: url.origin, authorization };
  }

  private async workspaceRequest<T>(base: string, authorization: string, path: string, method: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers: { Authorization: authorization, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(5_000),
        redirect: 'error',
      });
    } catch { throw new ServiceUnavailableException('Não foi possível conectar à API do Workspace.'); }
    const text = await response.text();
    if (text.length > 1_000_000) throw new ServiceUnavailableException('Resposta do Workspace excedeu o limite.');
    if (!response.ok) throw new HttpException(`Workspace respondeu ${response.status}; confira o token e as permissões do grupo.`, response.status >= 400 && response.status < 500 ? response.status : 502);
    try { return (text ? JSON.parse(text) : {}) as T; } catch { throw new ServiceUnavailableException('Workspace retornou uma resposta inválida.'); }
  }

  async createWorkspaceProject(input: WorkspaceProjectInput, authorization: string) {
    if (!input || !uuidPattern.test(input.requestId) || !uuidPattern.test(input.groupId)) throw new HttpException('Solicitação ou grupo do Workspace inválido.', 400);
    const requestedTitle = safeText(input.title, 120);
    const environmentId = safeText(input.environmentId, 80);
    const environment = environmentId ? readRegistry().applications.find(item => item.id === environmentId) : undefined;
    if (!slugPattern.test(environmentId) || !environment) throw new HttpException('Selecione um ambiente listado no Workspace.', 400);
    const title = requestedTitle && environment ? `${environment.name} · ${requestedTitle}`.slice(0, 160) : requestedTitle;
    const demandIds = input.demandIds ?? [];
    if (!title || !Array.isArray(demandIds) || demandIds.length > 500 || new Set(demandIds).size !== demandIds.length || demandIds.some(id => !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(id)) || Boolean(demandIds.length) !== Boolean(input.sourceJobId) || input.sourceJobId && !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(input.sourceJobId)) throw new HttpException('Título ou referências de demandas inválidos.', 400);
    const requestFile = resolve(process.env.ORBIT_ENVIRONMENT_STATE_DIR || resolve(this.root, 'workspace/app/data/environment-management'), 'workspace-board-requests.json');
    if (this.pending.has(input.requestId)) throw new ConflictException('Esta criação de quadro já está em andamento.');
    if (this.workspaceImportActive) throw new ConflictException('Outra importação está em andamento no Workspace.');
    this.workspaceImportActive = true;
    this.pending.add(input.requestId);
    try {
      await mkdir(dirname(requestFile), { recursive: true });
      let history: Record<string, { status: string; boardId?: string; title?: string }> = {};
      try { history = JSON.parse(await readFile(requestFile, 'utf8')) as typeof history; } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
      const previous = history[input.requestId];
      if (previous?.status === 'complete') return { ok: true, duplicate: true, boardId: previous.boardId, title: previous.title };
      if (previous) throw new ConflictException('Esta solicitação já foi iniciada. Verifique o Workspace antes de reenviar.');
      const cards: SpiderDemand[] = demandIds.length ? await this.spider.approvedDemands(input.sourceJobId!, demandIds) : [];
      if (cards.length !== demandIds.length) throw new ConflictException('O Forge não confirmou aprovação para todas as demandas selecionadas.');
      const derivedLists = [...new Set(cards.map(card => safeText(card.list, 100) || 'Descoberta'))];
      const listTitles = input.lists ?? (derivedLists.length ? derivedLists : ['Descoberta', 'Em desenvolvimento', 'Validação', 'Concluído']);
      if (!Array.isArray(listTitles) || listTitles.length < 1 || listTitles.length > 20 || listTitles.some(item => !safeText(item, 100)) || cards.some(card => !listTitles.includes(safeText(card.list, 100) || 'Descoberta'))) throw new HttpException('Listas inválidas ou não correspondem às demandas aprovadas.', 400);
      const service = this.workspaceApi(authorization);
      history[input.requestId] = { status: 'pending', title };
      await this.persistRequestHistory(requestFile, history);
      let boardId: string | undefined;
      try {
        const board = await this.workspaceRequest<{ id: string; project_environment_id: string }>(service.base, service.authorization, '/boards', 'POST', { title, workspace_id: input.groupId, background: 'blue', project_environment_id: environment.id, project_environment_name: environment.name });
        if (!board.id || !uuidPattern.test(board.id)) throw new ServiceUnavailableException('Workspace não retornou um identificador de quadro válido.');
        boardId = board.id;
        const createdLists = new Map<string, string>();
        for (const [position, listTitle] of listTitles.entries()) {
          const list = await this.workspaceRequest<{ id: string }>(service.base, service.authorization, `/boards/${boardId}/lists`, 'POST', { title: safeText(listTitle, 100), position });
          if (!list.id || !uuidPattern.test(list.id)) throw new ServiceUnavailableException('Workspace não retornou uma lista válida.');
          createdLists.set(listTitle, list.id);
        }
        let cardCount = 0;
        const concurrency = 8;
        for (let start = 0; start < cards.length; start += concurrency) {
          const batch = cards.slice(start, start + concurrency);
          const results = await Promise.allSettled(batch.map(async card => {
            const listId = createdLists.get(safeText(card.list, 100) || 'Descoberta')!;
            const created = await this.workspaceRequest<{ id: string }>(service.base, service.authorization, `/lists/${listId}/cards`, 'POST', { title: safeText(card.title, 300) });
            if (!created.id || !uuidPattern.test(created.id)) throw new ServiceUnavailableException('Workspace não retornou um card válido.');
            const evidenceUrl = safeEvidenceUrl(card.evidenceUrl);
            const evidence = [
              card.classification ? `Classificação da fonte: ${card.classification === 'observed' ? 'comportamento observado' : card.classification === 'inferred' ? 'inferência a validar' : 'lacuna a investigar'}.` : '',
              evidenceUrl ? `Fonte pública: ${evidenceUrl}` : '',
              card.evidenceExcerpt ? `Trecho aprovado: ${redactPublicText(card.evidenceExcerpt.slice(0, 1200))}` : '',
              `Demanda Spider: ${redactPublicText(card.id.slice(0, 120))}`,
            ].filter(Boolean).join('\n');
            const description = [redactPublicText(card.description || ''), evidence].filter(Boolean).join('\n\n');
            if (description) await this.workspaceRequest(service.base, service.authorization, `/cards/${created.id}`, 'PATCH', { description });
          }));
          const failed = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
          if (failed) throw failed.reason;
          cardCount += batch.length;
        }
        history[input.requestId] = { status: 'complete', boardId, title };
        await this.persistRequestHistory(requestFile, history);
        const webBase = process.env.ORBIT_WORKSPACE_WEB_URL || service.base.replace(/:4000$/, ':3000');
        return { ok: true, boardId, title, environmentId: environment.id, listCount: listTitles.length, cardCount, workspaceUrl: `${webBase.replace(/\/$/, '')}/boards/${boardId}` };
      } catch (error) {
        if (boardId) {
          try { await this.workspaceRequest(service.base, service.authorization, `/boards/${boardId}`, 'DELETE'); history[input.requestId] = { status: 'rolled-back', boardId, title }; await this.persistRequestHistory(requestFile, history); }
          catch { history[input.requestId] = { status: 'manual-review', boardId, title }; await this.persistRequestHistory(requestFile, history); }
        } else { delete history[input.requestId]; await this.persistRequestHistory(requestFile, history); }
        throw error;
      }
    } finally { this.pending.delete(input.requestId); this.workspaceImportActive = false; }
  }

  async workspaceGroups(authorization: string) {
    const service = this.workspaceApi(authorization);
    const groups = await this.workspaceRequest<Array<{ id: string; name: string }>>(service.base, service.authorization, '/workspaces', 'GET');
    if (!Array.isArray(groups) || groups.length > 500 || groups.some(group => !group || typeof group.id !== 'string' || typeof group.name !== 'string')) {
      throw new ServiceUnavailableException('Workspace retornou uma lista de Grupos inválida.');
    }
    return groups;
  }

  async provisioningOptions(authorization: string) {
    const registry = readRegistry();
    const service = this.workspaceApi(authorization);
    const [groups, projects] = await Promise.all([
      this.workspaceGroups(authorization),
      this.workspaceRequest<Array<{id:string;name:string;board_id:string|null;available:boolean}>>(service.base,service.authorization,'/project-environments','GET'),
    ]);
    const byId = new Map(projects.map(project=>[project.id,project]));
    const environments = registry.applications.map(app => ({
      id: app.id,
      name: app.name,
      monitoringOnly: app.monitoringOnly === true,
      available: byId.get(app.id)?.available ?? true,
      boardId: byId.get(app.id)?.board_id ?? null,
    }));
    return { groups, environments };
  }
}

function safeEvidenceUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !isPublicHost(url.hostname)) return null;
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch { return null; }
}

function isPublicHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return false;
  const version = isIP(host);
  if (version === 4) {
    const [a, b] = host.split('.').map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 100 && b >= 64 && b <= 127 || a === 198 && [18, 19].includes(b));
  }
  if (version === 6) return !(/^(?:fc|fd|fe[89ab]|ff)/i.test(host) || host === '::' || host === '::1' || host.startsWith('::ffff:') || host.startsWith('2001:db8:'));
  return true;
}
