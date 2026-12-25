import { currentWorkspaceWriteLease, assertWorkspaceWriteCoverage } from '../execution/workspace-coordinator';
import { runManagedProcess } from '../execution/managed-process';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  Inject,
  Injectable,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { lstat, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { SecretVault } from '../secrets';
import { redact } from '../execution/security';
import { PluginDefinition } from '../plugins/contract';
import { INTEGRATION_OBSERVER, type IntegrationObserver } from '../plugins/integration-observation';
import {
  allowedBranch,
  branchName,
  branches,
  commitDescription,
  conventionalMessage,
  gitPaths,
  validCommitType,
} from './rules';
import { dispatchPipeline, pipelineBase, pollPipeline, Provider } from './pipeline';
import { DeliveryGitService } from '../delivery/git-service';
import { compareText, mergeText } from './review';
import { GitIntegrationBlocked, ManagedGitIntegration, remoteRevision } from './integration-gate';

const runFile = promisify(execFile);
const id = (value: unknown) => {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))
    throw new HttpException('ID inválido.', 400);
  return value;
};
const text = (input: unknown, name: string, max = 300) => {
  if (typeof input !== 'string' || !input.trim() || input.length > max)
    throw new HttpException(`${name} inválido.`, 400);
  return input.trim();
};
const bad = (message: string, status = 400): never => {
  throw new HttpException(message, status);
};
const safeLog = (input: string) => redact(input).replace(/(https?:\/\/)[^/@\s]+@/gi, '$1[REDACTED]@');
const asRule = <T>(callback: () => T): T => {
  try {
    return callback();
  } catch (error) {
    return bad((error as Error).message);
  }
};
const stageName = (input: unknown) => {
  const name = text(input, 'Etapa', 120);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) bad('Etapa inválida.');
  return name;
};
const relativeRepo = (input: unknown) => {
  const path = input === undefined ? '.' : text(input, 'Pasta', 500);
  if (
    isAbsolute(path) ||
    path.includes('\\') ||
    path.includes('\0') ||
    path.split('/').some((part) => part === '..' || part === '.git')
  )
    bad('Pasta do repositório inválida.');
  return normalize(path);
};
const remoteName = (input: unknown) => {
  const name = input === undefined ? 'origin' : text(input, 'Remote', 80);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)) bad('Remote inválido.');
  return name;
};
import type { GitStore, Repo, CardContext } from '../ports/git-store';
import { PostgresGitStore } from '../infrastructure/git-store';
import { readGitProjectConfig } from '../application/git-project';
import {cardCommitMessage} from './versioning';
export const GIT_STORE = Symbol('GIT_STORE');
@Injectable()
export class GitPlugin {
  constructor(
    @Inject(Db) private db: Db,
    @Inject(FeaturesService) private features: FeaturesService,
    @Inject(SecretVault) private vault: SecretVault,
    @Optional() @Inject(INTEGRATION_OBSERVER) private observer?: IntegrationObserver,
    @Optional() @Inject(GIT_STORE) store?: GitStore,
  ) {
    this.store = store ?? new PostgresGitStore(db);
  }
  private readonly store: GitStore;
  private async project(projectId: string, userId: string) {
    const project = await this.store.project(id(projectId), userId);
    if (!project) bad('Projeto não encontrado.', 404);
    return project!;
  }
  private async repository(repoId: string, userId: string) {
    const repo = await this.store.ownedRepository(id(repoId), userId);
    if (!repo) bad('Repositório não encontrado.', 404);
    return repo!;
  }
  private async cardRepository(repoId: string, projectId: string) {
    const repo = await this.store.projectRepository(id(repoId), projectId);
    if (!repo) bad('Repositório não pertence ao projeto do cartão.', 404);
    return repo!;
  }
  private async target(targetId: string, userId: string) {
    const target = await this.store.ownedTarget(id(targetId), userId);
    if (!target) bad('Pipeline não encontrado.', 404);
    return target!;
  }
  private async card(cardId: string, userId: string): Promise<CardContext> {
    const boardId = await this.features.cardBoard(id(cardId), userId);
    const card = await this.store.cardContext(cardId);
    if (!card?.project_id) bad('Defina um projeto no cartão ou quadro.', 409);
    return { ...card!, board_id: boardId };
  }
  private async writableCard(cardId: string, userId: string) {
    const card = await this.card(cardId, userId);
    await this.project(card.project_id, userId);
    return card;
  }
  private async projectDirectory(projectPath: string, repositoryPath: string) {
    let root: string, dir: string;
    try {
      root = await realpath(projectPath);
      dir = await realpath(resolve(root, repositoryPath));
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENOENT' || code === 'ENOTDIR')
        bad(
          'A pasta do repositório não existe dentro do projeto. Use "." quando o projeto já é a raiz do repositório Git.',
          400,
        );
      if (code === 'EACCES' || code === 'EPERM')
        bad('A Orbita não tem permissão para acessar a pasta do repositório.', 403);
      throw error;
    }
    const rel = relative(root, dir);
    if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) bad('Repositório fora do projeto.', 400);
    return dir;
  }
  private async repoDir(repo: Repo) {
    const dir = await this.projectDirectory(repo.local_path, repo.relative_path);
    const top = (await this.git(dir, ['rev-parse', '--show-toplevel'])).trim();
    if ((await realpath(top)) !== dir) bad('A pasta não é a raiz do repositório Git.', 400);
    return dir;
  }
  private async git(dir: string, args: string[]): Promise<string> {
    try {
      const lease = currentWorkspaceWriteLease();
      if (lease) {
        await assertWorkspaceWriteCoverage(dir);
        const output = await runManagedProcess('git', args, {
          cwd: dir,
          timeoutMs: 60000,
          maxOutputBytes: 1024 * 1024,
          signal: lease.signal,
          env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        });
        if (output.code !== 0) throw new Error(output.stderr || 'Git falhou.');
        return output.stdout;
      }
      const output = await runFile('git', args, {
        cwd: dir,
        timeout: 60000,
        maxBuffer: 1024 * 1024,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
      });
      return output.stdout;
    } catch (error) {
      const output = error as Error & { stderr?: string };
      return bad(safeLog(output.stderr || output.message).slice(0, 1000), 409);
    }
  }
  private integration(repo: Repo, dir: string, cardId: string, userId: string) {
    return ManagedGitIntegration.open(
      this.db,
      {
        repositoryId: repo.id,
        projectId: repo.project_id,
        userId,
        cardId,
        projectRoot: repo.local_path,
        directory: dir,
      },
      (args) => this.git(dir, args),
    );
  }
  private async integrateCommit(
    repo: Repo,
    dir: string,
    cardId: string,
    userId: string,
    args: string[],
    paths: string[],
    body: Record<string, unknown>,
  ) {
    try {
      const gate = await this.integration(repo, dir, cardId, userId);
      if (gate)
        return (
          await gate.commit(
            () => this.git(dir, args),
            body.integration_milestone,
            body.integration_promotion === true,
            paths,
          )
        ).revision;
      await this.git(dir, args);
      return (await this.git(dir, ['rev-parse', 'HEAD'])).trim();
    } catch (error) {
      if (error instanceof GitIntegrationBlocked) bad(error.message, 409);
      throw error;
    }
  }
  private async allowedRepositoryBranch(repo: Repo, branch: string) {
    asRule(() => allowedBranch(branch, repo.branches));
    const targets = await this.store.branchPolicies(repo.id);
    if (targets.length && !targets.some((target) => target.branches.includes(branch)))
      bad('A branch não consta em nenhum pipeline configurado.', 409);
    return branch;
  }
  private async currentBranch(repo: Repo, dir: string) {
    const branch = (await this.git(dir, ['branch', '--show-current'])).trim();
    if (!branch) bad('Checkout em detached HEAD não é permitido.', 409);
    return this.allowedRepositoryBranch(repo, branch);
  }
  private async explicitFiles(dir: string, paths: string[]) {
    for (const path of paths) {
      try {
        const full = resolve(dir, path),
          info = await lstat(full);
        if (info.isDirectory()) bad('Selecione arquivos, não pastas.', 400);
        const real = await realpath(full),
          rel = relative(dir, real);
        if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) bad('Arquivo fora do repositório.', 400);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
  }
  async projectConfig(projectId: string, userId: string) {
    await this.project(projectId, userId);
    return readGitProjectConfig(this.store, projectId, userId);
  }
  async setDefaultRepository(projectId: string, userId: string, repositoryId: string) {
    await this.project(projectId, userId);
    const repo = await this.repository(id(repositoryId), userId);
    if (repo.project_id !== projectId) bad('Repositório não pertence ao projeto.', 409);
    return this.store.setDefault(projectId, userId, repo.id);
  }
  async addRepository(projectId: string, userId: string, body: Record<string, unknown>) {
    if (body.detect === true) return this.detectRepository(projectId, userId);
    const project = await this.project(projectId, userId),
      path = relativeRepo(body.relative_path),
      name = text(body.name, 'Nome', 120),
      remote = remoteName(body.remote_name),
      allowed = asRule(() => branches(body.branches));
    if (await this.store.repositoryAtPath(projectId, path)) bad('Esta pasta já está cadastrada como repositório.', 409);
    const dir = await this.projectDirectory(project.local_path, path);
    const top = (await this.git(dir, ['rev-parse', '--show-toplevel'])).trim();
    if ((await realpath(top)) !== dir) bad('Selecione a raiz de um repositório Git.');
    try {
      const repo = await this.store.insertRepository(userId, projectId, name, path, remote, allowed);
      if (repo) await this.store.setFirstDefault(projectId, repo.id);
      return repo;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') bad('Esta pasta já está cadastrada como repositório.', 409);
      throw error;
    }
  }
  async detectRepository(projectId: string, userId: string) {
    const project = await this.project(projectId, userId),
      root = await realpath(project.local_path);
    const top = await realpath((await this.git(root, ['rev-parse', '--show-toplevel'])).trim());
    const path = relative(root, top);
    if (path === '..' || path.startsWith('..' + sep) || isAbsolute(path))
      bad('O repositório Git está fora da pasta do projeto.', 409);
    const branch = (await this.git(top, ['branch', '--show-current'])).trim();
    if (!branch) bad('O repositório está em detached HEAD; faça checkout de uma branch antes de configurar Git.', 409);
    const allowed = [branch];
    const remotes = (await this.git(top, ['remote']))
      .split('\n')
      .map((value) => value.trim())
      .filter(Boolean);
    const remote = remotes.includes('origin') ? 'origin' : remotes[0] || 'origin';
    const relativePath = path.split(sep).join('/') || '.';
    const existing = await this.store.detectedRepository(projectId, userId, relativePath);
    if (existing) return existing;
    const repo = await this.store.insertRepository(
      userId,
      projectId,
      basename(top).slice(0, 120) || 'Repositório',
      relativePath,
      remote,
      allowed,
    );
    if (repo) await this.store.setFirstDefault(projectId, repo.id);
    return repo;
  }
  async removeRepository(repoId: string, userId: string) {
    const repo = await this.repository(repoId, userId);
    await this.store.deleteRepository(repoId, userId);
    await this.store.repairDefault(repo.project_id);
    return { ok: true };
  }
  async addTarget(repoId: string, userId: string, body: Record<string, unknown>) {
    const repo = await this.repository(repoId, userId),
      name = text(body.name, 'Nome', 120),
      provider = body.provider as Provider;
    if (!['github_actions', 'gitlab_ci', 'bamboo'].includes(provider)) bad('Provedor inválido.');
    const base = asRule(() => pipelineBase(body.base_url)),
      project = text(body.external_project, 'Projeto externo', 300),
      ref = text(body.pipeline_ref, 'Pipeline', 300),
      allowed = asRule(() => branches(body.branches));
    if (allowed.some((branch) => !repo.branches.includes(branch)))
      bad('O pipeline usa branch fora da configuração do repositório.');
    if (provider === 'bamboo' && allowed.length !== 1) bad('Configure um destino Bamboo por branch do plano.');
    const stages =
      body.stages === undefined
        ? []
        : Array.isArray(body.stages) && body.stages.length <= 30
          ? body.stages.map(stageName)
          : bad('Etapas inválidas.');
    if (new Set(stages).size !== stages.length) bad('Etapas repetidas.');
    const token = text(body.token, 'Token', 5000),
      method = body.deployment_method ?? 'provider',
      flow = body.git_flow ?? 'pipeline_only';
    if (!['provider', 'ssh', 'git'].includes(String(method))) bad('Método de deploy inválido.');
    if (!['pipeline_only', 'commit_push', 'pull_push'].includes(String(flow))) bad('Fluxo Git inválido.');
    return this.store.insertTarget(
      userId,
      repoId,
      name,
      provider,
      base,
      project,
      ref,
      allowed,
      stages,
      this.vault.seal({ token }),
      method,
      flow,
    );
  }
  async removeTarget(targetId: string, userId: string) {
    await this.target(targetId, userId);
    await this.store.deleteTarget(targetId, userId);
    return { ok: true };
  }
  async mapColumn(listId: string, targetId: string, userId: string, body: Record<string, unknown>) {
    const target = await this.target(targetId, userId),
      repo = await this.repository(target.repository_id, userId),
      list = await this.store.column(id(listId), userId);
    if (!list || list.ai_default_project_id !== repo.project_id)
      bad('A coluna não pertence ao quadro desse projeto.', 409);
    const stage = stageName(body.stage_key);
    if (!target.stages.includes(stage)) bad('Etapa não configurada no pipeline.');
    return this.store.mapColumn(listId, targetId, stage, userId);
  }
  async unmapColumn(listId: string, targetId: string, userId: string) {
    await this.target(targetId, userId);
    await this.store.unmapColumn(id(listId), targetId, userId);
    return { ok: true };
  }
  async cardHistory(cardId: string, userId: string) {
    const card = await this.card(cardId, userId);
    const commits = await this.store.cardHistory(cardId);
    const repositories = await this.store.cardRepositories(card.project_id);
    const project = await this.store.cardDefault(card.project_id);
    const targets = await this.store.cardTargets(card.project_id);
    const mappings = await this.store.columnStages(card.list_id);
    const runs = await this.store.cardRuns(cardId);
    const can_write = Boolean(await this.store.projectOwner(card.project_id, userId));
    const defaultRepositoryId =
      project?.default_git_repository_id || (repositories.length === 1 && repositories[0]?.id) || null;
    return { commits, repositories, default_repository_id: defaultRepositoryId, targets, mappings, runs, can_write };
  }
  async cardCommits(cardId: string, userId: string, offsetInput: unknown, limitInput: unknown = 5) {
    await this.card(cardId, userId);
    const offset = Number(offsetInput || 0);
    if (!Number.isInteger(offset) || offset < 0 || offset > 10000) bad('Página de commits inválida.');
    const limit = Number(limitInput || 5);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) bad('Tamanho da página inválido.');
    const commits = await this.store.cardCommits(cardId, offset, limit + 1);
    return { commits: commits.slice(0, limit), has_more: commits.length > limit };
  }
  async commitDraft(cardId: string, userId: string, repositoryId: string) {
    const card = await this.writableCard(cardId, userId),
      repo = await this.repository(id(repositoryId), userId);
    if (repo.project_id !== card.project_id) bad('Repositório não pertence ao projeto do cartão.', 409);
    const dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir);
    const raw = await this.git(dir, ['status', '--porcelain=v1', '-z', '--untracked-files=all']);
    const entries = raw.split('\0'),
      dirty: Array<{ path: string; status: string; staged: boolean }> = [];
    for (let index = 0; index < entries.length; index++) {
      const entry = entries[index];
      if (!entry || entry.length < 4) continue;
      const code = entry.slice(0, 2),
        path = entry.slice(3);
      if (code.includes('R') || code.includes('C')) index++;
      try {
        asRule(() => gitPaths([path]));
        dirty.push({
          path,
          status: code === '??' || code.includes('A') ? 'added' : code.includes('D') ? 'deleted' : 'modified',
          staged: code[0] !== ' ' && code[0] !== '?',
        });
      } catch {
        /* Arquivos ignorados pela política Git não são sugeridos. */
      }
    }
    const latest = await this.store.lastCommit(cardId, repo.id);
    const runs = await this.store.successfulRuns(cardId, repo.project_id, 'success', latest?.created_at || null);
    const changed = new Set<string>(),
      dirtySet = new Set(dirty.map((file) => file.path));
    let summary: string | null = null,
      aiCommit: (typeof runs)[number] | null = null;
    const prefix = repo.relative_path === '.' ? '' : repo.relative_path.replace(/^\.\//, '').replace(/\/$/, '') + '/';
    for (const run of runs) {
      let matched = false;
      for (const change of run.file_changes || []) {
        const projectPath = change.path.replace(/^\.\//, '');
        const path =
          prefix && projectPath.startsWith(prefix) ? projectPath.slice(prefix.length) : prefix ? '' : projectPath;
        if (dirtySet.has(path)) {
          changed.add(path);
          matched = true;
        }
      }
      if (matched && !aiCommit) {
        summary = run.summary;
        aiCommit = run;
      }
    }
    if (!summary) {
      const latestRun = runs.find(
        (run) =>
          run.summary?.trim() || run.suggested_commit_type || run.suggested_commit_name || run.suggested_commit_summary,
      );
      summary = latestRun?.summary || null;
      aiCommit = aiCommit || latestRun || null;
    }
    const aiType = validCommitType(aiCommit?.suggested_commit_type) ? aiCommit.suggested_commit_type : null;
    const aiSummary = aiCommit?.suggested_commit_summary?.trim() || '';
    const aiName = aiCommit?.suggested_commit_name?.trim() || '';
    const aiSubject = (aiSummary || aiName).replace(/\s+/g, ' ').slice(0, 100);
    const hasCommitSuggestion = Boolean(aiType && aiSubject);
    return {
      repository_id: repo.id,
      branch,
      files: dirty.map((file) => ({ ...file, suggested: changed.has(file.path) })),
      type: aiType || '',
      subject: aiSubject,
      description: '',
      has_commit_suggestion: hasCommitSuggestion,
      source: hasCommitSuggestion ? 'card_execution' : 'manual',
    };
  }
  async workingFileDiff(cardId: string, userId: string, repositoryId: string, pathInput: unknown) {
    const card = await this.writableCard(cardId, userId),
      repo = await this.repository(id(repositoryId), userId);
    if (repo.project_id !== card.project_id) bad('Repositório não pertence ao projeto do cartão.', 409);
    const path = asRule(() => gitPaths([pathInput]))[0],
      dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir);
    const status = await this.git(dir, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--', path]);
    if (!status) bad('O arquivo não possui alterações locais.', 409);
    const head = await this.git(dir, ['rev-parse', '--verify', 'HEAD']).catch(() => null);
    const headEntry = head
      ? (await this.git(dir, ['ls-tree', '-z', 'HEAD', '--', path]))
          .split('\0')
          .find((entry) => entry.endsWith(`\t${path}`))
      : undefined;
    const indexEntry = (await this.git(dir, ['ls-files', '--stage', '-z', '--', path]))
      .split('\0')
      .find((entry) => entry.endsWith(`\t${path}`));
    const headSha = headEntry?.match(/^\d+ blob ([a-f0-9]{40})\t/)?.[1],
      indexSha = indexEntry?.match(/^\d+ ([a-f0-9]{40}) 0\t/)?.[1];
    const mode = indexEntry?.match(/^(\d+) /)?.[1] || headEntry?.match(/^(\d+) /)?.[1] || '100644';
    const file = resolve(dir, path);
    let currentBuffer: Buffer | null = null,
      currentMode = mode;
    try {
      const info = await lstat(file);
      if (!info.isFile()) bad('Somente arquivos comuns podem ser revisados.', 400);
      const real = await realpath(file),
        rel = relative(dir, real);
      if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) bad('Arquivo fora do repositório.', 400);
      currentMode = info.mode & 0o111 ? '100755' : '100644';
      if (info.size <= 120_000) currentBuffer = await readFile(file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    const tooLarge =
      Boolean(
        currentBuffer === null &&
          (await lstat(file)
            .then((info) => info.size > 120_000)
            .catch(() => false)),
      ) ||
      Boolean(headSha && Number((await this.git(dir, ['cat-file', '-s', headSha])).trim()) > 120_000) ||
      Boolean(indexSha && Number((await this.git(dir, ['cat-file', '-s', indexSha])).trim()) > 120_000);
    if (tooLarge)
      return {
        path,
        branch,
        base: '',
        current: '',
        index: '',
        sections: [],
        staged_sections: [],
        too_large: true,
        binary: false,
        etag: '',
        staged: Boolean(indexSha && indexSha !== headSha),
        mode: currentMode,
      };
    const base = headSha ? await this.git(dir, ['show', `HEAD:${path}`]) : '',
      index = indexSha ? await this.git(dir, ['show', `:${path}`]) : '';
    let current = '';
    let binary = false;
    if (currentBuffer) {
      try {
        current = new TextDecoder('utf-8', { fatal: true }).decode(currentBuffer);
      } catch {
        binary = true;
      }
    }
    if (base.includes('\0') || index.includes('\0') || base.includes('\ufffd') || index.includes('\ufffd'))
      binary = true;
    if (binary)
      return {
        path,
        branch,
        base: '',
        current: '',
        index: '',
        sections: [],
        staged_sections: [],
        too_large: false,
        binary: true,
        etag: '',
        staged: index !== base,
        mode: currentMode,
      };
    const result = compareText(base, current),
      etag = createHash('sha256')
        .update(JSON.stringify([base, index, current, currentMode]))
        .digest('hex');
    return {
      path,
      branch,
      base,
      current,
      index,
      sections: result.sections,
      staged_sections: compareText(base, index).sections,
      too_large: result.tooLarge,
      binary: false,
      etag,
      staged: index !== base,
      mode: currentMode,
      current_exists: currentBuffer !== null,
      base_exists: Boolean(headSha),
    };
  }
  async stageHunks(cardId: string, userId: string, repositoryId: string, body: Record<string, unknown>) {
    const review = await this.workingFileDiff(cardId, userId, repositoryId, body.path);
    if (review.too_large || review.binary) bad('Este arquivo só pode ser adicionado por inteiro.', 409);
    if (typeof body.etag !== 'string' || body.etag !== review.etag)
      bad('O arquivo mudou desde a revisão. Atualize o diff.', 409);
    if (!Array.isArray(body.choices) || body.choices.some((choice) => typeof choice !== 'boolean'))
      bad('Seleção dos trechos inválida.');
    if (body.source !== undefined && body.source !== 'working' && body.source !== 'index')
      bad('Origem do diff inválida.');
    const content = asRule(() =>
      mergeText(body.source === 'index' ? review.staged_sections : review.sections, body.choices as boolean[]),
    );
    const repo = await this.repository(id(repositoryId), userId),
      dir = await this.repoDir(repo);
    if (!content && (!review.current_exists || !review.base_exists)) {
      await this.git(dir, ['update-index', '--force-remove', '--', review.path]);
    } else {
      const temp = await mkdtemp(join(tmpdir(), 'orbit-git-review-'));
      try {
        const file = join(temp, 'content');
        await writeFile(file, content, { mode: 0o600 });
        const sha = (await this.git(dir, ['hash-object', '-w', file])).trim();
        await this.git(dir, ['update-index', '--add', '--cacheinfo', review.mode, sha, review.path]);
      } finally {
        await rm(temp, { recursive: true, force: true });
      }
    }
    return {
      path: review.path,
      staged: true,
      files: (await this.git(dir, ['diff', '--cached', '--name-only', '--no-renames', '-z']))
        .split('\0')
        .filter(Boolean),
    };
  }
  async stageFiles(cardId: string, userId: string, repositoryId: string, body: Record<string, unknown>) {
    const card = await this.writableCard(cardId, userId),
      repo = await this.repository(id(repositoryId), userId);
    if (repo.project_id !== card.project_id) bad('Repositório não pertence ao projeto do cartão.', 409);
    const selected =
      body.paths === undefined || (Array.isArray(body.paths) && body.paths.length === 0)
        ? []
        : asRule(() => gitPaths(body.paths));
    const ignored =
      body.ignore_paths === undefined || (Array.isArray(body.ignore_paths) && body.ignore_paths.length === 0)
        ? []
        : asRule(() => gitPaths(body.ignore_paths));
    if (!selected.length && !ignored.length) bad('Selecione arquivos para adicionar ou ignorar.');
    if (ignored.includes('.gitignore') || ignored.some((path) => selected.includes(path)))
      bad('Um arquivo não pode ser adicionado e ignorado ao mesmo tempo.');
    const dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir);
    for (const path of [...selected, ...ignored])
      if (!(await this.git(dir, ['status', '--porcelain=v1', '--untracked-files=all', '--', path])).trim())
        bad(`O arquivo ${path} não possui alterações locais.`, 409);
    await this.explicitFiles(dir, [...selected, ...ignored]);
    const stagedBefore = (await this.git(dir, ['diff', '--cached', '--name-only', '--no-renames', '-z']))
      .split('\0')
      .filter(Boolean);
    if (stagedBefore.some((path) => ![...selected, ...ignored, '.gitignore'].includes(path)))
      bad('Há arquivos já preparados fora desta seleção. Revise o stage antes de continuar.', 409);
    if (ignored.length) {
      const ignoreFile = join(dir, '.gitignore');
      let content = '';
      try {
        const info = await lstat(ignoreFile);
        if (!info.isFile()) bad('O .gitignore não é um arquivo comum.', 409);
        content = await readFile(ignoreFile, 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
      const existing = new Set(content.split(/\r?\n/)),
        patterns = ignored.map((path) => `/${path}`);
      const additions = patterns.filter((pattern) => !existing.has(pattern));
      if (additions.length)
        await writeFile(
          ignoreFile,
          `${content}${content && !content.endsWith('\n') ? '\n' : ''}${additions.join('\n')}\n`,
        );
      for (const path of ignored) {
        const tracked = (await this.git(dir, ['ls-files', '--', path])).trim();
        if (tracked) await this.git(dir, ['rm', '--cached', '-f', '--', path]);
      }
      await this.git(dir, ['add', '--', '.gitignore']);
    }
    const toAdd = [];
    for (const path of selected) {
      const staged = (await this.git(dir, ['diff', '--cached', '--numstat', '--', path])).trim(),
        unstaged = (await this.git(dir, ['diff', '--numstat', '--', path])).trim();
      if (!(staged && unstaged)) toAdd.push(path);
    }
    if (toAdd.length) await this.git(dir, ['add', '--', ...toAdd]);
    const files = (await this.git(dir, ['diff', '--cached', '--name-only', '--no-renames', '-z']))
      .split('\0')
      .filter(Boolean);
    return { branch, files, ignored };
  }
  async commitPrepared(cardId: string, userId: string, body: Record<string, unknown>) {
    const card = await this.writableCard(cardId, userId),
      repo = await this.repository(id(body.repository_id), userId);
    if (repo.project_id !== card.project_id) bad('Repositório não pertence ao projeto do cartão.', 409);
    const dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir),
      expected = asRule(() => gitPaths(body.paths));
    const files = (await this.git(dir, ['diff', '--cached', '--name-only', '--no-renames', '-z']))
      .split('\0')
      .filter(Boolean);
    if (files.length !== expected.length || files.some((file) => !expected.includes(file)))
      bad('O stage mudou desde a revisão. Confira os arquivos antes de commitar.', 409);
    const stat = await this.git(dir, ['diff', '--cached', '--shortstat']),
      message = asRule(() => conventionalMessage(body.type, body.subject || card.title, files, stat)),
      description = asRule(() => commitDescription(body.description, message.body)),
      baseline = (await this.git(dir, ['rev-parse', 'HEAD'])).trim(),
      cardMessage = card.card_code ? cardCommitMessage({cardId,cardCode:card.card_code,title:card.title,revision:card.card_revision??1,executionId:typeof body.execution_id==='string'?body.execution_id:null,projectId:card.project_id,repositoryId:repo.id,componentIds:[],baseline},typeof body.subject==='string'&&body.subject.trim()?body.subject:card.title) : null,
      commitSubject = cardMessage?.subject ?? message.subject,
      commitBody = cardMessage ? `${description}\n\n${cardMessage.body}` : description;
    const sha = await this.integrateCommit(
        repo,
        dir,
        cardId,
        userId,
        ['commit', '-m', commitSubject, '-m', commitBody],
        files,
        body,
      ),
      metadata = await this.commitMetadata(repo, dir, sha, branch);
    return this.store.insertCommit(
      cardId,
      repo.id,
      sha,
      branch,
      metadata.subject,
      metadata.comments,
      JSON.stringify(metadata.files),
      metadata.merge,
      metadata.url,
    );
  }
  async toggleCardCommit(cardId: string, userId: string, repositoryId: string, shaInput: string) {
    const card = await this.writableCard(cardId, userId),
      repo = await this.repository(id(repositoryId), userId);
    if (repo.project_id !== card.project_id) bad('Repositório não pertence ao projeto do cartão.', 409);
    if (!/^[a-f0-9]{40}$/i.test(shaInput)) bad('SHA inválido.');
    const original = await this.store.originalCommit(cardId, repo.id, shaInput);
    if (!original || original.action !== 'commit')
      return bad('Este commit não pertence ao histórico original do cartão.', 404);
    const dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir),
      gate = await this.integration(repo, dir, cardId, userId);
    if (branch !== original.branch) bad('Abra a branch original do commit para desfazer ou refazer.', 409);
    await this.git(dir, ['merge-base', '--is-ancestor', original.sha, branch]);
    const latest = await this.store.lastReversal(cardId, repo.id, original.sha);
    const source = latest?.sha || original.sha,
      action = latest?.action === 'undo' ? 'redo' : 'undo';
    const commitArgs = [
      'commit',
      '-m',
      `chore: ${action === 'undo' ? 'desfazer' : 'refazer'} ${original.title.replace(/^[a-z]+(?:\([^)]+\))?!?:\s*/i, '').slice(0, 75)}`,
    ];
    const revertArgs =
      latest || !original.merge ? ['revert', '--no-commit', source] : ['revert', '--no-commit', '-m', '1', source];
    const dirty = Boolean((await this.git(dir, ['status', '--porcelain=v1'])).trim());
    let sha: string;
    if (!gate) {
      if (dirty) bad('A árvore de trabalho deve estar limpa para desfazer ou refazer.', 409);
      try {
        await this.git(dir, revertArgs);
        await this.git(dir, commitArgs);
        sha = (await this.git(dir, ['rev-parse', 'HEAD'])).trim();
      } catch (error) {
        try {
          await this.git(dir, ['revert', '--abort']);
        } catch {
          /* A operação pode ter falhado antes de iniciar o revert. */
        }
        return bad(
          `Não foi possível ${action === 'undo' ? 'desfazer' : 'refazer'} este commit: ${(error as Error).message}`,
          409,
        );
      }
    } else {
      sha = await gate.prepare('commit', async () => {
        const head = (await this.git(dir, ['rev-parse', 'HEAD'])).trim();
        const hasChanges = Boolean((await this.git(dir, ['status', '--porcelain=v1'])).trim());
        if (hasChanges) {
          const tree = (await this.git(dir, ['write-tree'])).trim();
          const prepared = await this.store.reversalEvidence(
            'integration.reversal.prepared',
            userId,
            JSON.stringify({ repositoryId: repo.id, cardId, source, action, head, tree }),
          );
          if (
            !prepared ||
            (await this.git(dir, ['diff', '--name-only'])).trim() ||
            (await this.git(dir, ['ls-files', '--others', '--exclude-standard'])).trim()
          )
            bad('A árvore contém alterações fora da reversão preparada.', 409);
        } else {
          try {
            await this.git(dir, revertArgs);
          } catch (error) {
            try {
              await this.git(dir, ['revert', '--abort']);
            } catch {
              /* Conflito já reportado. */
            }
            throw error;
          }
          const tree = (await this.git(dir, ['write-tree'])).trim();
          await this.store.recordReversal(
            userId,
            'integration.reversal.prepared',
            JSON.stringify({ repositoryId: repo.id, cardId, source, action, head, tree }),
          );
        }
        const paths = (await this.git(dir, ['diff', '--cached', '--name-only', '--no-renames', '-z']))
          .split('\0')
          .filter(Boolean);
        try {
          return (await gate.commit(() => this.git(dir, commitArgs), undefined, false, paths)).revision;
        } catch (error) {
          if (error instanceof GitIntegrationBlocked)
            bad(`${error.message} A reversão está preparada para revisão.`, 409);
          throw error;
        }
      });
    }
    const metadata = await this.commitMetadata(repo, dir, sha, branch);
    return this.store.insertReversal(
      cardId,
      repo.id,
      sha,
      branch,
      metadata.subject,
      metadata.comments,
      JSON.stringify(metadata.files),
      metadata.merge,
      metadata.url,
      action,
      original.sha,
    );
  }
  async repositoryHistory(
    cardId: string,
    userId: string,
    repositoryId: string,
    offsetInput: unknown = 0,
    limitInput: unknown = 5,
  ) {
    const card = await this.card(cardId, userId),
      repo = await this.cardRepository(repositoryId, card.project_id);
    const offset = Number(offsetInput || 0);
    if (!Number.isInteger(offset) || offset < 0 || offset > 10000) bad('Página de commits inválida.');
    const limit = Number(limitInput || 5);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) bad('Tamanho da página inválido.');
    const dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir);
    const shas = (
      await this.git(dir, ['log', '-n', String(limit + 1), '--skip', String(offset), '--format=%H', branch])
    )
      .trim()
      .split('\n')
      .filter(Boolean);
    const commits = [];
    for (const sha of shas.slice(0, limit)) {
      const metadata = await this.commitMetadata(repo, dir, sha, branch);
      const createdAt = (await this.git(dir, ['show', '-s', '--format=%aI', sha])).trim();
      commits.push({
        repository_id: repo.id,
        sha,
        branch,
        title: metadata.subject,
        comments: metadata.comments.slice(0, 2000),
        files: metadata.files,
        merge: metadata.merge,
        url: metadata.url,
        created_at: createdAt,
        repository: repo.name,
      });
    }
    return { repository_id: repo.id, branch, commits, has_more: shas.length > limit };
  }
  async commitDiff(cardId: string, userId: string, repositoryId: string, shaInput: string) {
    const card = await this.card(cardId, userId),
      repo = await this.cardRepository(repositoryId, card.project_id);
    if (!/^[a-f0-9]{7,40}$/i.test(shaInput)) bad('SHA inválido.');
    const dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir);
    await this.git(dir, ['merge-base', '--is-ancestor', shaInput, branch]);
    const sha = (await this.git(dir, ['rev-parse', '--verify', `${shaInput}^{commit}`])).trim();
    const parents = (await this.git(dir, ['show', '-s', '--format=%P', sha])).trim().split(/\s+/).filter(Boolean);
    const args = parents.length
      ? ['diff', '--no-ext-diff', '--no-color', '--unified=3', parents[0], sha, '--']
      : ['show', '--format=', '--no-ext-diff', '--no-color', '--root', '--unified=3', sha, '--'];
    const patch = safeLog(await this.git(dir, args));
    return { sha, branch, patch: patch.slice(0, 120_000), truncated: patch.length > 120_000 };
  }
  private async commitMetadata(repo: Repo, dir: string, sha: string, branch: string) {
    if (!/^[a-f0-9]{7,40}$/i.test(sha)) bad('SHA inválido.');
    const parents = (await this.git(dir, ['show', '-s', '--format=%P', sha])).trim().split(/\s+/).filter(Boolean);
    const subject = (await this.git(dir, ['show', '-s', '--format=%s', sha])).trim();
    const comments = (await this.git(dir, ['show', '-s', '--format=%b', sha])).trim();
    const files = (
      await this.git(
        dir,
        parents.length > 1
          ? ['diff', '--name-only', `${sha}^1`, sha]
          : ['diff-tree', '--root', '--no-commit-id', '--name-only', '-r', sha],
      )
    )
      .trim()
      .split('\n')
      .filter(Boolean);
    let remote = '';
    try {
      remote = (await this.git(dir, ['remote', 'get-url', repo.remote_name])).trim();
    } catch {
      /* Histórico local também funciona sem remote. */
    }
    let url: string | null = null;
    try {
      const parsed = new URL(remote);
      if (
        parsed.protocol === 'https:' &&
        !parsed.username &&
        !parsed.password &&
        /^\/[\w.-]+\/[\w.-]+(?:\.git)?$/.test(parsed.pathname)
      )
        url = `${parsed.origin}${parsed.pathname.replace(/\.git$/, '')}/commit/${sha}`;
    } catch {
      url = null;
    }
    return { subject, comments, files, merge: parents.length > 1, url, branch };
  }
  async linkCommit(cardId: string, userId: string, body: Record<string, unknown>) {
    const card = await this.writableCard(cardId, userId),
      repo = await this.repository(id(body.repository_id), userId);
    if (repo.project_id !== card.project_id) bad('Repositório não pertence ao projeto do cartão.', 409);
    const dir = await this.repoDir(repo),
      branch = asRule(() => branchName(body.branch));
    await this.allowedRepositoryBranch(repo, branch);
    const sha = text(body.sha, 'SHA', 40);
    await this.git(dir, ['merge-base', '--is-ancestor', sha, branch]);
    const metadata = await this.commitMetadata(repo, dir, sha, branch);
    return this.store.linkCommit(
      cardId,
      repo.id,
      sha,
      branch,
      metadata.subject,
      metadata.comments,
      JSON.stringify(metadata.files),
      metadata.merge,
      metadata.url,
    );
  }
  async commit(cardId: string, userId: string, body: Record<string, unknown>) {
    const card = await this.writableCard(cardId, userId),
      repo = await this.repository(id(body.repository_id), userId);
    if (repo.project_id !== card.project_id) bad('Repositório não pertence ao projeto do cartão.', 409);
    const dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir),
      paths = asRule(() => gitPaths(body.paths));
    await this.explicitFiles(dir, paths);
    const before = (await this.git(dir, ['diff', '--cached', '--name-only', '--no-renames', '-z']))
      .split('\0')
      .filter(Boolean);
    if (before.some((file) => !paths.some((path) => file === path || file.startsWith(path + '/'))))
      bad('Há arquivos preparados fora dos caminhos selecionados.', 409);
    await this.git(dir, ['add', '--', ...paths]);
    const files = (await this.git(dir, ['diff', '--cached', '--name-only', '--no-renames', '-z']))
      .split('\0')
      .filter(Boolean);
    if (!files.length) bad('Nenhuma alteração para commitar.', 409);
    if (files.some((file) => !paths.includes(file))) bad('O stage contém arquivos fora da seleção.', 409);
    const stat = await this.git(dir, ['diff', '--cached', '--shortstat']);
    const message = asRule(() => conventionalMessage(body.type, body.subject || card.title, files, stat));
    const description = asRule(() => commitDescription(body.description, message.body));
    const baseline = (await this.git(dir, ['rev-parse', 'HEAD'])).trim();
    const cardMessage = card.card_code ? cardCommitMessage({cardId,cardCode:card.card_code,title:card.title,revision:card.card_revision??1,executionId:typeof body.execution_id==='string'?body.execution_id:null,projectId:card.project_id,repositoryId:repo.id,componentIds:[],baseline},typeof body.subject==='string'&&body.subject.trim()?body.subject:card.title) : null;
    const sha = await this.integrateCommit(
      repo,
      dir,
      cardId,
      userId,
      ['commit', '-m', cardMessage?.subject??message.subject, '-m', cardMessage?`${description}\n\n${cardMessage.body}`:description],
      files,
      body,
    );
    const metadata = await this.commitMetadata(repo, dir, sha, branch);
    return this.store.insertCommit(
      cardId,
      repo.id,
      sha,
      branch,
      metadata.subject,
      metadata.comments,
      JSON.stringify(metadata.files),
      metadata.merge,
      metadata.url,
    );
  }
  async gitOperation(cardId: string, userId: string, body: Record<string, unknown>) {
    const card = await this.writableCard(cardId, userId),
      repo = await this.repository(id(body.repository_id), userId);
    if (repo.project_id !== card.project_id) bad('Repositório não pertence ao projeto do cartão.', 409);
    const dir = await this.repoDir(repo),
      branch = await this.currentBranch(repo, dir),
      operation = body.operation;
    if (operation === 'add') {
      const paths = asRule(() => gitPaths(body.paths));
      await this.explicitFiles(dir, paths);
      await this.git(dir, ['add', '--', ...paths]);
      return {
        operation,
        branch,
        files: (await this.git(dir, ['diff', '--cached', '--name-only', '--no-renames', '-z']))
          .split('\0')
          .filter(Boolean),
      };
    }
    try {
      const gate = await this.integration(repo, dir, cardId, userId),
        promotion = body.integration_promotion === true;
      if (operation === 'push') {
        const output = gate
          ? await gate.advance(
              'push',
              async () => ({
                base: remoteRevision(
                  await this.git(dir, ['ls-remote', '--refs', repo.remote_name, `refs/heads/${branch}`]),
                  branch,
                ),
                head: (await this.git(dir, ['rev-parse', `refs/heads/${branch}`])).trim(),
              }),
              (range) => this.git(dir, ['push', repo.remote_name, `${range.head}:refs/heads/${branch}`]),
              promotion,
            )
          : await this.git(dir, ['push', repo.remote_name, branch]);
        return { operation, branch, output: safeLog(output).slice(0, 4000) };
      }
      if (operation === 'pull') {
        const clean = async () => {
          if ((await this.git(dir, ['status', '--porcelain'])).trim())
            bad('A árvore de trabalho deve estar limpa para executar pull.', 409);
        };
        await clean();
        const output = gate
          ? await gate.advance(
              'pull',
              async () => {
                await this.git(dir, ['fetch', '--no-tags', repo.remote_name, `refs/heads/${branch}`]);
                return {
                  base: (await this.git(dir, ['rev-parse', 'HEAD'])).trim(),
                  head: (await this.git(dir, ['rev-parse', 'FETCH_HEAD'])).trim(),
                };
              },
              async (range) => {
                await clean();
                return this.git(dir, ['merge', '--ff-only', range.head]);
              },
              promotion,
            )
          : await this.git(dir, ['pull', '--ff-only', repo.remote_name, branch]);
        return { operation, branch, output: safeLog(output).slice(0, 4000) };
      }
      return bad('Operação Git inválida.');
    } catch (error) {
      if (error instanceof GitIntegrationBlocked) bad(error.message, 409);
      throw error;
    }
  }
  async deploy(cardId: string, userId: string, body: Record<string, unknown>) {
    const card = await this.writableCard(cardId, userId),
      target = await this.target(id(body.target_id), userId),
      repo = await this.repository(target.repository_id, userId);
    if (repo.project_id !== card.project_id) bad('Pipeline não pertence ao projeto do cartão.', 409);
    if (!target.active) bad('Pipeline desativado.', 409);
    const branch = asRule(() => branchName(body.branch));
    asRule(() => allowedBranch(branch, repo.branches, target.branches));
    const mapping = await this.store.mappedStage(card.list_id, target.id);
    const stage = body.stage_key === undefined ? mapping?.stage_key : stageName(body.stage_key);
    if (stage && !target.stages.includes(stage)) bad('Etapa não configurada no pipeline.');
    const row = await this.store.insertRun(target.id, cardId, stage || null, branch, 'queued');
    try {
      let localLog = '';
      if (target.git_flow !== 'pipeline_only') {
        const dir = await this.repoDir(repo),
          actual = await this.currentBranch(repo, dir);
        if (actual !== branch) bad('A branch local deve corresponder à branch do pipeline.', 409);
        if (target.git_flow === 'commit_push') {
          const created = await this.commit(cardId, userId, {
            repository_id: repo.id,
            type: body.type ?? 'chore',
            subject: body.subject ?? card.title,
            paths: body.paths,
            integration_milestone: body.integration_milestone,
            integration_promotion: true,
          });
          localLog = `Commit ${String((created as { sha: string } | null)?.sha || '')} criado e enviado.\n`;
          await this.gitOperation(cardId, userId, {
            repository_id: repo.id,
            operation: 'push',
            integration_promotion: true,
          });
        } else if (target.git_flow === 'pull_push') {
          await this.gitOperation(cardId, userId, {
            repository_id: repo.id,
            operation: 'pull',
            integration_promotion: true,
          });
          await this.gitOperation(cardId, userId, {
            repository_id: repo.id,
            operation: 'push',
            integration_promotion: true,
          });
          localLog = 'Pull e push concluídos.\n';
        }
      }
      const token = this.vault.open<{ token: string }>(target.credentials_encrypted).token;
      const dispatch = () => dispatchPipeline(target, branch, token, stage, this.observer);
      const gate = await this.integration(repo, resolve(repo.local_path, repo.relative_path), cardId, userId);
      const result = gate
        ? await gate.advance(
            'deploy',
            async () => {
              const head = remoteRevision(
                await this.git(resolve(repo.local_path, repo.relative_path), [
                  'ls-remote',
                  '--refs',
                  repo.remote_name,
                  `refs/heads/${branch}`,
                ]),
                branch,
              );
              return { base: head, head };
            },
            dispatch,
            true,
          )
        : await dispatch();
      await this.store.updateRun(
        row!.id,
        result.externalId,
        result.status,
        redact(localLog + result.logs)
          .split(token)
          .join('[REDACTED]'),
      );
      return this.runDetail(row!.id, userId);
    } catch (error) {
      await this.store.failRun(row!.id, 'failed', redact((error as Error).message).slice(0, 2000));
      if (error instanceof GitIntegrationBlocked) bad(error.message, 409);
      throw error;
    }
  }
  async runDetail(runId: string, userId: string) {
    const row = await this.store.runDetail(id(runId), userId);
    if (!row) bad('Execução não encontrada.', 404);
    return {
      id: row!.id,
      target_id: row!.target_id,
      branch: row!.branch,
      stage_key: row!.stage_key,
      status: row!.status,
      logs: row!.logs,
      error: row!.error,
    };
  }
  async refreshRun(runId: string, userId: string) {
    const run = await this.store.ownedRun(id(runId), userId);
    if (!run) bad('Execução não encontrada.', 404);
    if (run!.status === 'success' || run!.status === 'failed') return this.runDetail(runId, userId);
    const target = await this.target(run!.target_id, userId);
    try {
      const token = this.vault.open<{ token: string }>(target.credentials_encrypted).token;
      const result = await pollPipeline(target, run!.external_run_id, run!.branch, token, this.observer);
      await this.store.refreshRun(
        runId,
        result.externalId,
        result.status,
        redact(result.logs).split(token).join('[REDACTED]'),
      );
      return this.runDetail(runId, userId);
    } catch (error) {
      await this.store.refreshFailure(runId, redact((error as Error).message).slice(0, 2000));
      return this.runDetail(runId, userId);
    }
  }
}

export const gitPluginDefinition = (git: GitPlugin, deliveryGit?: DeliveryGitService): PluginDefinition => ({
  id: 'git',
  name: 'Git',
  version: '1.1.0',
  scope: 'account',
  capabilities: [
    { id: 'history.read', name: 'Ler histórico Git', permissions: ['repository.read'] },
    { id: 'commit.write', name: 'Criar commits', permissions: ['repository.write'] },
    { id: 'pipeline.run', name: 'Executar pipelines', permissions: ['process.execute'] },
  ],
  actions: [
    {
      id: 'history',
      name: 'Consultar commits do card',
      requiredCapabilities: ['history.read'],
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      async execute(_input, context) {
        if (!context.userId || !context.cardId) throw new Error('Card e usuário obrigatórios.');
        return { type: 'git', label: 'Histórico Git', value: await git.cardHistory(context.cardId, context.userId) };
      },
    },
    {
      id: 'commit',
      name: 'Criar commit Conventional Commits',
      requiredCapabilities: ['commit.write'],
      inputSchema: {
        type: 'object',
        required: ['repository_id', 'type', 'paths'],
        properties: {
          repository_id: { type: 'string' },
          type: { enum: ['feat', 'fix', 'chore'] },
          subject: { type: 'string' },
          description: { type: 'string' },
          integration_milestone: { type: 'string' },
          paths: { type: 'array', items: { type: 'string' }, minItems: 1 },
        },
        additionalProperties: false,
      },
      async execute(input, context) {
        if (!context.userId || !context.cardId) throw new Error('Card e usuário obrigatórios.');
        return { type: 'git', label: 'Commit criado', value: await git.commit(context.cardId, context.userId, input) };
      },
    },
    {
      id: 'operation',
      name: 'Executar add, push ou pull',
      requiredCapabilities: ['commit.write'],
      inputSchema: {
        type: 'object',
        required: ['repository_id', 'operation'],
        properties: {
          repository_id: { type: 'string' },
          operation: { enum: ['add', 'push', 'pull'] },
          paths: { type: 'array', items: { type: 'string' } },
        },
        additionalProperties: false,
      },
      async execute(input, context) {
        if (!context.userId || !context.cardId) throw new Error('Card e usuário obrigatórios.');
        return {
          type: 'git',
          label: 'Operação Git',
          value: await git.gitOperation(context.cardId, context.userId, input),
        };
      },
    },
    {
      id: 'repository_operation',
      name: 'Operações Git de Delivery',
      requiredCapabilities: ['commit.write'],
      inputSchema: {
        type: 'object',
        required: ['repositoryId', 'operation'],
        properties: {
          repositoryId: { type: 'string' },
          operation: {
            enum: ['status', 'add', 'commit', 'push', 'pull', 'fetch', 'checkout', 'switch', 'merge', 'tag', 'log'],
          },
          remoteId: { type: 'string' },
          branch: { type: 'string' },
          source: { type: 'string' },
          paths: { type: 'array', items: { type: 'string' } },
          message: { type: 'string' },
          tag: { type: 'string' },
          integrationMilestone: { type: 'string' },
          integrationPromotion: { type: 'boolean' },
          executor: { enum: ['local', 'ssh'] },
          serverId: { type: 'string' },
          workingDirectory: { type: 'string' },
        },
        additionalProperties: false,
      },
      async execute(input, context) {
        if (!deliveryGit || !context.userId) throw new Error('Serviço Git indisponível.');
        return {
          type: 'git',
          label: 'Operação Git',
          value: await deliveryGit.direct(
            context.userId,
            String(input.repositoryId),
            `git.${String(input.operation)}`,
            input,
          ),
        };
      },
    },
    {
      id: 'deploy',
      name: 'Executar pipeline do projeto',
      requiredCapabilities: ['pipeline.run'],
      inputSchema: {
        type: 'object',
        required: ['target_id', 'branch'],
        properties: {
          target_id: { type: 'string' },
          branch: { type: 'string' },
          paths: { type: 'array', items: { type: 'string' } },
          type: { enum: ['feat', 'fix', 'chore'] },
          subject: { type: 'string' },
          integration_milestone: { type: 'string' },
        },
        additionalProperties: false,
      },
      async execute(input, context) {
        if (!context.userId || !context.cardId) throw new Error('Card e usuário obrigatórios.');
        return {
          type: 'git',
          label: 'Pipeline disparado',
          value: await git.deploy(context.cardId, context.userId, input),
        };
      },
    },
  ],
  contributions: {
    settings: [{ id: 'git', label: 'Git e deploy', href: '/profile?tab=projects' }],
    resourceRenderers: [{ resourceTypes: ['commit', 'pipeline_run'], component: 'git-resource' }],
  },
});

@Controller('git')
export class GitController {
  constructor(
    @Inject(GitPlugin) private gitPlugin: GitPlugin,
    @Inject(FeaturesService) private features: FeaturesService,
  ) {}
  private user(req: Request) {
    return this.features.user(req);
  }
  @Get('projects/:id') project(@Req() req: Request, @Param('id') projectId: string) {
    return this.gitPlugin.projectConfig(projectId, this.user(req));
  }
  @Patch('projects/:id/default-repository') defaultRepository(
    @Req() req: Request,
    @Param('id') projectId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.setDefaultRepository(projectId, this.user(req), id(body.repository_id));
  }
  @Post('projects/:id/repositories') addRepository(
    @Req() req: Request,
    @Param('id') projectId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.addRepository(projectId, this.user(req), body);
  }
  @Delete('repositories/:id') removeRepository(@Req() req: Request, @Param('id') repoId: string) {
    return this.gitPlugin.removeRepository(repoId, this.user(req));
  }
  @Post('repositories/:id/targets') addTarget(
    @Req() req: Request,
    @Param('id') repoId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.addTarget(repoId, this.user(req), body);
  }
  @Delete('targets/:id') removeTarget(@Req() req: Request, @Param('id') targetId: string) {
    return this.gitPlugin.removeTarget(targetId, this.user(req));
  }
  @Patch('columns/:listId/stages/:targetId') mapColumn(
    @Req() req: Request,
    @Param('listId') listId: string,
    @Param('targetId') targetId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.mapColumn(listId, targetId, this.user(req), body);
  }
  @Delete('columns/:listId/stages/:targetId') unmapColumn(
    @Req() req: Request,
    @Param('listId') listId: string,
    @Param('targetId') targetId: string,
  ) {
    return this.gitPlugin.unmapColumn(listId, targetId, this.user(req));
  }
  @Get('cards/:id') card(@Req() req: Request, @Param('id') cardId: string) {
    return this.gitPlugin.cardHistory(cardId, this.user(req));
  }
  @Get('cards/:id/commits') cardCommits(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Query('offset') offset: string,
    @Query('limit') limit: string,
  ) {
    return this.gitPlugin.cardCommits(cardId, this.user(req), offset, limit);
  }
  @Post('cards/:id/repositories/:repositoryId/commits/:sha/toggle') toggleCardCommit(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Param('repositoryId') repositoryId: string,
    @Param('sha') sha: string,
  ) {
    return this.gitPlugin.toggleCardCommit(cardId, this.user(req), repositoryId, sha);
  }
  @Get('cards/:id/repositories/:repositoryId/commits') repositoryHistory(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Param('repositoryId') repositoryId: string,
    @Query('offset') offset: string,
    @Query('limit') limit: string,
  ) {
    return this.gitPlugin.repositoryHistory(cardId, this.user(req), repositoryId, offset, limit);
  }
  @Get('cards/:id/repositories/:repositoryId/commits/:sha/diff') commitDiff(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Param('repositoryId') repositoryId: string,
    @Param('sha') sha: string,
  ) {
    return this.gitPlugin.commitDiff(cardId, this.user(req), repositoryId, sha);
  }
  @Get('cards/:id/repositories/:repositoryId/commit-draft') commitDraft(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Param('repositoryId') repositoryId: string,
  ) {
    return this.gitPlugin.commitDraft(cardId, this.user(req), repositoryId);
  }
  @Get('cards/:id/repositories/:repositoryId/files/diff') workingFileDiff(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Param('repositoryId') repositoryId: string,
    @Query('path') path: string,
  ) {
    return this.gitPlugin.workingFileDiff(cardId, this.user(req), repositoryId, path);
  }
  @Post('cards/:id/repositories/:repositoryId/files/stage-hunks') stageHunks(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Param('repositoryId') repositoryId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.stageHunks(cardId, this.user(req), repositoryId, body);
  }
  @Post('cards/:id/repositories/:repositoryId/stage') stageFiles(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Param('repositoryId') repositoryId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.stageFiles(cardId, this.user(req), repositoryId, body);
  }
  @Post('cards/:id/commits/prepared') commitPrepared(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.commitPrepared(cardId, this.user(req), body);
  }
  @Post('cards/:id/commits') commit(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.commit(cardId, this.user(req), body);
  }
  @Post('cards/:id/link-commit') linkCommit(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.linkCommit(cardId, this.user(req), body);
  }
  @Post('cards/:id/operations') operation(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.gitOperation(cardId, this.user(req), body);
  }
  @Post('cards/:id/deploys') deploy(
    @Req() req: Request,
    @Param('id') cardId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.gitPlugin.deploy(cardId, this.user(req), body);
  }
  @Get('runs/:id') run(@Req() req: Request, @Param('id') runId: string) {
    return this.gitPlugin.runDetail(runId, this.user(req));
  }
  @Post('runs/:id/refresh') refresh(@Req() req: Request, @Param('id') runId: string) {
    return this.gitPlugin.refreshRun(runId, this.user(req));
  }
}
