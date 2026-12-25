import {orbitContextRuntime} from '../runtime-identity';
import type { Db } from '../db';
import type { GitStore, Repo, Target, CardContext, Provider } from '../ports/git-store';
// Existing Git endpoints enforce card/project access before reading the history.
const repositoryIdentity = String(orbitContextRuntime)==='prod'
  ? `(SELECT code FROM workspace_identities WHERE kind='REPO' AND entity_key=gc.repository_id::text) AS repository_code,
     (SELECT json_agg(json_build_object('revision',w.revision,'branch',w.branch,
       'source_sha',w.source_sha,'tag_ref',w.tag_ref,'release',rel.code,'execution',ex.code)
       ORDER BY w.revision,w.id)
      FROM workspace_delivery_refs w
      LEFT JOIN workspace_identities rel ON rel.kind='REL' AND rel.entity_key=w.release_id::text
      LEFT JOIN workspace_identities ex ON ex.kind='RUN' AND ex.entity_key=w.run_id::text
      WHERE w.card_id=gc.card_id AND w.repository_id=gc.repository_id AND w.result_sha=gc.sha) AS delivery_refs,`
  : '';

export class PostgresGitStore implements GitStore {
  constructor(private readonly db: Db) {}
  project(project: string, owner: string) {
    return this.db.one<{ id: string; local_path: string }>(
      'SELECT id,local_path FROM ai_projects WHERE id=$1 AND owner_id=$2',
      [project, owner],
    );
  }
  ownedRepository(repo: string, owner: string) {
    return this.db.one<Repo>(
      'SELECT r.*,p.local_path FROM git_repositories r JOIN ai_projects p ON p.id=r.project_id WHERE r.id=$1 AND r.owner_id=$2 AND p.owner_id=$2',
      [repo, owner],
    );
  }
  projectRepository(repo: string, project: string) {
    return this.db.one<Repo>(
      'SELECT r.*,p.local_path FROM git_repositories r JOIN ai_projects p ON p.id=r.project_id WHERE r.id=$1 AND r.project_id=$2',
      [repo, project],
    );
  }
  ownedTarget(target: string, owner: string) {
    return this.db.one<Target>(
      'SELECT t.* FROM git_pipeline_targets t JOIN git_repositories r ON r.id=t.repository_id JOIN ai_projects p ON p.id=r.project_id WHERE t.id=$1 AND t.owner_id=$2 AND p.owner_id=$2',
      [target, owner],
    );
  }
  cardContext(card: string) {
    return this.cardContextWithIdentity(card);
  }
  private async cardContextWithIdentity(card: string) {
    let identities=false;
    try {
      const table=await this.db.one<{present:boolean}>("SELECT to_regclass('public.workspace_identities') IS NOT NULL AS present");
      identities=table?.present===true;
    } catch {
      // Older isolated runtimes and contract fixtures may not expose Workspace identity storage.
    }
    const identity=identities
      ? 'LEFT JOIN workspace_identities ci ON ci.kind=\'CARD\' AND ci.entity_key=c.id::text'
      : '';
    const fields=identities?',ci.code AS card_code':'';
    return this.db.one<CardContext>(
      `SELECT COALESCE(c.ai_project_id,b.ai_default_project_id) AS project_id,l.board_id,c.list_id,c.title,c.card_revision${fields} FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id ${identity} WHERE c.id=$1`,
      [card],
    );
  }
  branchPolicies(repo: string) {
    return this.db.query<{ branches: string[] }>(
      'SELECT branches FROM git_pipeline_targets WHERE repository_id=$1 AND active',
      [repo],
    );
  }
  defaultRepository(project: string, owner: string) {
    return this.db.one<{ default_git_repository_id: string | null }>(
      'SELECT default_git_repository_id FROM ai_projects WHERE id=$1 AND owner_id=$2',
      [project, owner],
    );
  }
  repositories(project: string, owner: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT id,project_id,name,relative_path,remote_name,branches,created_at FROM git_repositories WHERE project_id=$1 AND owner_id=$2 ORDER BY name',
      [project, owner],
    );
  }
  targets(project: string, owner: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT t.id,t.repository_id,t.name,t.provider,t.base_url,t.external_project,t.pipeline_ref,t.branches,t.stages,t.deployment_method,t.git_flow,t.active,t.created_at FROM git_pipeline_targets t JOIN git_repositories r ON r.id=t.repository_id WHERE r.project_id=$1 AND t.owner_id=$2 ORDER BY t.name',
      [project, owner],
    );
  }
  columns(project: string, owner: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT l.id,l.title,b.id AS board_id,b.title AS board_title FROM lists l JOIN boards b ON b.id=l.board_id WHERE b.ai_default_project_id=$1 AND b.owner_id=$2 AND l.archived_at IS NULL AND b.closed_at IS NULL ORDER BY b.title,l.position',
      [project, owner],
    );
  }
  mappings(project: string, owner: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT cs.list_id,cs.target_id,cs.stage_key FROM git_column_stages cs JOIN git_pipeline_targets t ON t.id=cs.target_id JOIN git_repositories r ON r.id=t.repository_id WHERE r.project_id=$1 AND cs.owner_id=$2',
      [project, owner],
    );
  }
  setDefault(project: string, owner: string, repo: string) {
    return this.db.one<Record<string, unknown>>(
      'UPDATE ai_projects SET default_git_repository_id=$3,updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING default_git_repository_id',
      [project, owner, repo],
    );
  }
  repositoryAtPath(project: string, path: string) {
    return this.db.one<Record<string, unknown>>(
      'SELECT id FROM git_repositories WHERE project_id=$1 AND relative_path=$2',
      [project, path],
    );
  }
  insertRepository(owner: string, project: string, name: string, path: string, remote: string, branches: string[]) {
    return this.db.one<{ id: string }>(
      'INSERT INTO git_repositories(owner_id,project_id,name,relative_path,remote_name,branches) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,name,project_id,relative_path,remote_name,branches',
      [owner, project, name, path, remote, branches],
    );
  }
  setFirstDefault(project: string, repo: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE ai_projects SET default_git_repository_id=$2 WHERE id=$1 AND default_git_repository_id IS NULL',
      [project, repo],
    );
  }
  detectedRepository(project: string, owner: string, path: string) {
    return this.db.one<Record<string, unknown>>(
      'SELECT id,name,project_id,relative_path,remote_name,branches FROM git_repositories WHERE project_id=$1 AND owner_id=$2 AND relative_path=$3',
      [project, owner, path],
    );
  }
  deleteRepository(repo: string, owner: string) {
    return this.db.query<Record<string, unknown>>('DELETE FROM git_repositories WHERE id=$1 AND owner_id=$2', [
      repo,
      owner,
    ]);
  }
  repairDefault(project: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE ai_projects SET default_git_repository_id=(SELECT id FROM git_repositories WHERE project_id=$1 ORDER BY created_at,id LIMIT 1) WHERE id=$1 AND default_git_repository_id IS NULL',
      [project],
    );
  }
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
  ) {
    return this.db.one<Record<string, unknown>>(
      'INSERT INTO git_pipeline_targets(owner_id,repository_id,name,provider,base_url,external_project,pipeline_ref,branches,stages,credentials_encrypted,deployment_method,git_flow) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id,repository_id,name,provider,base_url,external_project,pipeline_ref,branches,stages,deployment_method,git_flow,active',
      [owner, repo, name, provider, base, project, ref, branches, stages, ciphertext, method, flow],
    );
  }
  deleteTarget(target: string, owner: string) {
    return this.db.query<Record<string, unknown>>('DELETE FROM git_pipeline_targets WHERE id=$1 AND owner_id=$2', [
      target,
      owner,
    ]);
  }
  column(list: string, owner: string) {
    return this.db.one<{ board_id: string; ai_default_project_id: string | null }>(
      'SELECT l.board_id,b.ai_default_project_id FROM lists l JOIN boards b ON b.id=l.board_id WHERE l.id=$1 AND b.owner_id=$2 AND l.archived_at IS NULL AND b.closed_at IS NULL',
      [list, owner],
    );
  }
  mapColumn(list: string, target: string, stage: string, owner: string) {
    return this.db.one<Record<string, unknown>>(
      'INSERT INTO git_column_stages(list_id,target_id,stage_key,owner_id) VALUES($1,$2,$3,$4) ON CONFLICT(list_id,target_id) DO UPDATE SET stage_key=$3 RETURNING list_id,target_id,stage_key',
      [list, target, stage, owner],
    );
  }
  unmapColumn(list: string, target: string, owner: string) {
    return this.db.query<Record<string, unknown>>(
      'DELETE FROM git_column_stages WHERE list_id=$1 AND target_id=$2 AND owner_id=$3',
      [list, target, owner],
    );
  }
  cardHistory(card: string) {
    return this.db.query<Record<string, unknown>>(
      `SELECT ${repositoryIdentity}gc.id,gc.repository_id,gc.sha,gc.branch,gc.title,gc.comments,gc.files,gc.merge,gc.url,gc.action,gc.target_sha,gc.created_at,r.name AS repository,(SELECT action FROM git_card_commits operation WHERE operation.card_id=gc.card_id AND operation.repository_id=gc.repository_id AND operation.target_sha=gc.sha ORDER BY operation.created_at DESC,operation.id DESC LIMIT 1) AS latest_action FROM git_card_commits gc JOIN git_repositories r ON r.id=gc.repository_id WHERE gc.card_id=$1 ORDER BY gc.created_at DESC LIMIT 100`,
      [card],
    );
  }
  cardRepositories(project: string) {
    return this.db.query<{ id: string; name: string; branches: string[] }>(
      'SELECT id,name,branches FROM git_repositories WHERE project_id=$1 ORDER BY name',
      [project],
    );
  }
  cardDefault(project: string) {
    return this.db.one<{ default_git_repository_id: string | null }>(
      'SELECT default_git_repository_id FROM ai_projects WHERE id=$1',
      [project],
    );
  }
  cardTargets(project: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT t.id,t.repository_id,t.name,t.provider,t.branches,t.stages,t.deployment_method,t.git_flow FROM git_pipeline_targets t JOIN git_repositories r ON r.id=t.repository_id WHERE r.project_id=$1 AND t.active ORDER BY t.name',
      [project],
    );
  }
  columnStages(list: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT target_id,stage_key FROM git_column_stages WHERE list_id=$1',
      [list],
    );
  }
  cardRuns(card: string) {
    return this.db.query<Record<string, unknown>>(
      'SELECT r.id,r.target_id,r.stage_key,r.branch,r.status,r.logs,r.error,r.created_at,r.updated_at,t.name AS target_name FROM git_pipeline_runs r JOIN git_pipeline_targets t ON t.id=r.target_id WHERE r.card_id=$1 ORDER BY r.created_at DESC LIMIT 30',
      [card],
    );
  }
  projectOwner(project: string, owner: string) {
    return this.db.one<Record<string, unknown>>('SELECT id FROM ai_projects WHERE id=$1 AND owner_id=$2', [
      project,
      owner,
    ]);
  }
  cardCommits(card: string, offset: number, limit: number) {
    return this.db.query<Record<string, unknown>>(
      `SELECT ${repositoryIdentity}gc.id,gc.repository_id,gc.sha,gc.branch,gc.title,gc.comments,gc.files,gc.merge,gc.url,gc.action,gc.target_sha,gc.created_at,r.name AS repository,(SELECT action FROM git_card_commits operation WHERE operation.card_id=gc.card_id AND operation.repository_id=gc.repository_id AND operation.target_sha=gc.sha ORDER BY operation.created_at DESC,operation.id DESC LIMIT 1) AS latest_action FROM git_card_commits gc JOIN git_repositories r ON r.id=gc.repository_id WHERE gc.card_id=$1 ORDER BY gc.created_at DESC LIMIT $3 OFFSET $2`,
      [card, offset, limit],
    );
  }
  lastCommit(card: string, repo: string) {
    return this.db.one<{ created_at: string }>(
      'SELECT created_at FROM git_card_commits WHERE card_id=$1 AND repository_id=$2 ORDER BY created_at DESC LIMIT 1',
      [card, repo],
    );
  }
  successfulRuns(card: string, project: string, status: string, since: string | null) {
    return this.db.query<{
      summary: string | null;
      file_changes: Array<{ path: string; kind: string }>;
      suggested_commit_type: string | null;
      suggested_commit_name: string | null;
      suggested_commit_summary: string | null;
    }>(
      'SELECT summary,file_changes,suggested_commit_type,suggested_commit_name,suggested_commit_summary FROM card_ai_runs WHERE card_id=$1 AND project_id=$2 AND status=$3 AND ($4::timestamptz IS NULL OR finished_at>$4) ORDER BY finished_at DESC LIMIT 30',
      [card, project, status, since],
    );
  }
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
  ) {
    return this.db.one<Record<string, unknown>>(
      'INSERT INTO git_card_commits(card_id,repository_id,sha,branch,title,comments,files,merge,url) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
      [card, repo, sha, branch, subject, comments, files, merge, url],
    );
  }
  originalCommit(card: string, repo: string, sha: string) {
    return this.db.one<{ sha: string; branch: string; action: string; merge: boolean; title: string }>(
      'SELECT sha,branch,action,merge,title FROM git_card_commits WHERE card_id=$1 AND repository_id=$2 AND sha=$3',
      [card, repo, sha],
    );
  }
  lastReversal(card: string, repo: string, sha: string) {
    return this.db.one<{ sha: string; action: 'undo' | 'redo' }>(
      'SELECT sha,action FROM git_card_commits WHERE card_id=$1 AND repository_id=$2 AND target_sha=$3 ORDER BY created_at DESC,id DESC LIMIT 1',
      [card, repo, sha],
    );
  }
  reversalEvidence(event: string, actor: string, details: string) {
    return this.db.one<Record<string, unknown>>(
      'SELECT id FROM delivery_audit WHERE event=$1 AND actor_id=$2 AND details @> $3::jsonb ORDER BY id DESC LIMIT 1',
      [event, actor, details],
    );
  }
  recordReversal(actor: string, event: string, details: string) {
    return this.db.query<Record<string, unknown>>(
      'INSERT INTO delivery_audit(actor_id,event,details) VALUES($1,$2,$3::jsonb)',
      [actor, event, details],
    );
  }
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
  ) {
    return this.db.one<Record<string, unknown>>(
      'INSERT INTO git_card_commits(card_id,repository_id,sha,branch,title,comments,files,merge,url,action,target_sha) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *',
      [card, repo, sha, branch, subject, comments, files, merge, url, action, original],
    );
  }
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
  ) {
    return this.db.one<Record<string, unknown>>(
      'INSERT INTO git_card_commits(card_id,repository_id,sha,branch,title,comments,files,merge,url) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(card_id,repository_id,sha) DO UPDATE SET title=$5,comments=$6,files=$7,merge=$8,url=$9 RETURNING *',
      [card, repo, sha, branch, subject, comments, files, merge, url],
    );
  }
  mappedStage(list: string, target: string) {
    return this.db.one<{ stage_key: string }>(
      'SELECT stage_key FROM git_column_stages WHERE list_id=$1 AND target_id=$2',
      [list, target],
    );
  }
  insertRun(target: string, card: string, optionalStage: string | null, branch: string, status: string) {
    return this.db.one<{ id: string }>(
      'INSERT INTO git_pipeline_runs(target_id,card_id,stage_key,branch,status) VALUES($1,$2,$3,$4,$5) RETURNING id',
      [target, card, optionalStage, branch, status],
    );
  }
  updateRun(run: string, external: string | null, status: string, logs: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE git_pipeline_runs SET external_run_id=$2,status=$3,logs=$4,updated_at=now() WHERE id=$1',
      [run, external, status, logs],
    );
  }
  failRun(run: string, status: string, message: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE git_pipeline_runs SET status=$2,error=$3,updated_at=now() WHERE id=$1',
      [run, status, message],
    );
  }
  runDetail(run: string, owner: string) {
    return this.db.one<{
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
    }>(
      'SELECT r.*,t.provider,t.base_url,t.external_project,t.pipeline_ref,t.credentials_encrypted FROM git_pipeline_runs r JOIN git_pipeline_targets t ON t.id=r.target_id WHERE r.id=$1 AND t.owner_id=$2',
      [run, owner],
    );
  }
  ownedRun(run: string, owner: string) {
    return this.db.one<{
      id: string;
      target_id: string;
      external_run_id: string | null;
      branch: string;
      status: string;
    }>(
      'SELECT r.id,r.target_id,r.external_run_id,r.branch,r.status FROM git_pipeline_runs r JOIN git_pipeline_targets t ON t.id=r.target_id WHERE r.id=$1 AND t.owner_id=$2',
      [run, owner],
    );
  }
  refreshRun(run: string, external: string | null, status: string, logs: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE git_pipeline_runs SET external_run_id=COALESCE($2,external_run_id),status=$3,logs=$4,updated_at=now() WHERE id=$1',
      [run, external, status, logs],
    );
  }
  refreshFailure(run: string, message: string) {
    return this.db.query<Record<string, unknown>>(
      'UPDATE git_pipeline_runs SET error=$2,updated_at=now() WHERE id=$1',
      [run, message],
    );
  }
}
