export type Provider = 'github_actions' | 'gitlab_ci' | 'bamboo';
export type PipelineTarget = { provider: Provider; base_url: string; external_project: string; pipeline_ref: string };
export type Repo = {
  id: string;
  owner_id: string;
  project_id: string;
  name: string;
  relative_path: string;
  remote_name: string;
  branches: string[];
  local_path: string;
};
export type Target = PipelineTarget & {
  id: string;
  owner_id: string;
  repository_id: string;
  name: string;
  branches: string[];
  stages: string[];
  credentials_encrypted: string;
  active: boolean;
  deployment_method: string;
  git_flow: string;
};
export type CardContext = { project_id: string; board_id: string; list_id: string; title: string; card_code?: string|null; card_revision?: number };

export interface GitStore {
  project(project: string, owner: string): Promise<{ id: string; local_path: string } | null>;
  ownedRepository(repo: string, owner: string): Promise<Repo | null>;
  projectRepository(repo: string, project: string): Promise<Repo | null>;
  ownedTarget(target: string, owner: string): Promise<Target | null>;
  cardContext(card: string): Promise<CardContext | null>;
  branchPolicies(repo: string): Promise<{ branches: string[] }[]>;
  defaultRepository(project: string, owner: string): Promise<{ default_git_repository_id: string | null } | null>;
  repositories(project: string, owner: string): Promise<Record<string, unknown>[]>;
  targets(project: string, owner: string): Promise<Record<string, unknown>[]>;
  columns(project: string, owner: string): Promise<Record<string, unknown>[]>;
  mappings(project: string, owner: string): Promise<Record<string, unknown>[]>;
  setDefault(project: string, owner: string, repo: string): Promise<Record<string, unknown> | null>;
  repositoryAtPath(project: string, path: string): Promise<Record<string, unknown> | null>;
  insertRepository(
    owner: string,
    project: string,
    name: string,
    path: string,
    remote: string,
    branches: string[],
  ): Promise<{ id: string } | null>;
  setFirstDefault(project: string, repo: string): Promise<Record<string, unknown>[]>;
  detectedRepository(project: string, owner: string, path: string): Promise<Record<string, unknown> | null>;
  deleteRepository(repo: string, owner: string): Promise<Record<string, unknown>[]>;
  repairDefault(project: string): Promise<Record<string, unknown>[]>;
  insertTarget(
    owner: string,
    repo: string,
    name: string,
    provider: Provider,
    base: string,
    project: string,
    ref: string,
    branches: string[],
    stages: string[],
    ciphertext: string,
    method: unknown,
    flow: unknown,
  ): Promise<Record<string, unknown> | null>;
  deleteTarget(target: string, owner: string): Promise<Record<string, unknown>[]>;
  column(list: string, owner: string): Promise<{ board_id: string; ai_default_project_id: string | null } | null>;
  mapColumn(list: string, target: string, stage: string, owner: string): Promise<Record<string, unknown> | null>;
  unmapColumn(list: string, target: string, owner: string): Promise<Record<string, unknown>[]>;
  cardHistory(card: string): Promise<Record<string, unknown>[]>;
  cardRepositories(project: string): Promise<{ id: string; name: string; branches: string[] }[]>;
  cardDefault(project: string): Promise<{ default_git_repository_id: string | null } | null>;
  cardTargets(project: string): Promise<Record<string, unknown>[]>;
  columnStages(list: string): Promise<Record<string, unknown>[]>;
  cardRuns(card: string): Promise<Record<string, unknown>[]>;
  projectOwner(project: string, owner: string): Promise<Record<string, unknown> | null>;
  cardCommits(card: string, offset: number, limit: number): Promise<Record<string, unknown>[]>;
  lastCommit(card: string, repo: string): Promise<{ created_at: string } | null>;
  successfulRuns(
    card: string,
    project: string,
    status: string,
    since: string | null,
  ): Promise<
    {
      summary: string | null;
      file_changes: Array<{ path: string; kind: string }>;
      suggested_commit_type: string | null;
      suggested_commit_name: string | null;
      suggested_commit_summary: string | null;
    }[]
  >;
  insertCommit(
    card: string,
    repo: string,
    sha: string,
    branch: string,
    subject: string,
    comments: string,
    files: string,
    merge: boolean,
    url: string | null,
  ): Promise<Record<string, unknown> | null>;
  originalCommit(
    card: string,
    repo: string,
    sha: string,
  ): Promise<{ sha: string; branch: string; action: string; merge: boolean; title: string } | null>;
  lastReversal(card: string, repo: string, sha: string): Promise<{ sha: string; action: 'undo' | 'redo' } | null>;
  reversalEvidence(event: string, actor: string, details: string): Promise<Record<string, unknown> | null>;
  recordReversal(actor: string, event: string, details: string): Promise<Record<string, unknown>[]>;
  insertReversal(
    card: string,
    repo: string,
    sha: string,
    branch: string,
    subject: string,
    comments: string,
    files: string,
    merge: boolean,
    url: string | null,
    action: string,
    original: string,
  ): Promise<Record<string, unknown> | null>;
  linkCommit(
    card: string,
    repo: string,
    sha: string,
    branch: string,
    subject: string,
    comments: string,
    files: string,
    merge: boolean,
    url: string | null,
  ): Promise<Record<string, unknown> | null>;
  mappedStage(list: string, target: string): Promise<{ stage_key: string } | null>;
  insertRun(
    target: string,
    card: string,
    optionalStage: string | null,
    branch: string,
    status: string,
  ): Promise<{ id: string } | null>;
  updateRun(run: string, external: string | null, status: string, logs: string): Promise<Record<string, unknown>[]>;
  failRun(run: string, status: string, message: string): Promise<Record<string, unknown>[]>;
  runDetail(
    run: string,
    owner: string,
  ): Promise<{
    id: string;
    target_id: string;
    external_run_id: string | null;
    branch: string;
    status: string;
    stage_key: string | null;
    logs: string;
    error: string | null;
    provider: Provider;
    base_url: string;
    external_project: string;
    pipeline_ref: string;
    credentials_encrypted: string;
  } | null>;
  ownedRun(
    run: string,
    owner: string,
  ): Promise<{ id: string; target_id: string; external_run_id: string | null; branch: string; status: string } | null>;
  refreshRun(run: string, external: string | null, status: string, logs: string): Promise<Record<string, unknown>[]>;
  refreshFailure(run: string, message: string): Promise<Record<string, unknown>[]>;
}
