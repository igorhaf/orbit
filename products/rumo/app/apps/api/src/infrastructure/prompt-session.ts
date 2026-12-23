import type { PoolClient } from 'pg';
import type { DatabasePort } from '../database-port';
import type { CardContext, CommentSettings, SavedComment } from '../domain/prompt-session';
import type { PromptSessionReader } from '../ports/prompt-session';
import { promptBudgetHistorySql } from '../plugins/prompts/card-prompt-store';
import type { PriorBudgetAttempt } from '../execution/token-budget';
import { principalAgentHistorySql, type AgentHistory } from '../execution/agent-resolution';
export class PromptSessionRepository implements PromptSessionReader {
  constructor(private readonly db: DatabasePort) {}
  interrupt(workerId: string) {
    return this.db.query(
      "UPDATE card_ai_runs SET status='error',error='A execução foi interrompida porque o servidor foi reiniciado.',finished_at=now() WHERE worker_id=$1 AND status IN ('queued','running')",
      [workerId],
    );
  }
  card(cardId: string, userId: string, withArchive = false) {
    return this.db.one<CardContext & { archived_at?: Date | null; list_archived_at?: Date | null }>(
      `SELECT c.id,b.workspace_id,${withArchive ? 'c.archived_at,l.archived_at AS list_archived_at,' : ''}c.card_revision,c.title,c.description,c.ai_project_id,c.ai_model,c.ai_effort,c.ai_execution_mode,b.ai_default_project_id,b.ai_default_model,b.ai_default_effort,p.ai_default_model AS project_ai_default_model,p.ai_default_effort AS project_ai_default_effort,u.ai_default_model AS user_ai_default_model,u.ai_default_effort AS user_ai_default_effort FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN users u ON u.id=$2 LEFT JOIN ai_projects p ON p.id=COALESCE(c.ai_project_id,b.ai_default_project_id) WHERE c.id=$1`,
      [cardId, userId],
    );
  }
  skills(cardId: string) {
    return this.db.one<{ skills: string[]; agent: string | null }>(
      'SELECT skills,agent FROM card_execution_configs WHERE card_id=$1',
      [cardId],
    );
  }
  comment(commentId: string) {
    return this.db.one<SavedComment>(
      'SELECT c.card_id,c.author_id,c.author_label,j.status AS job_status FROM comments c LEFT JOIN card_ai_comment_jobs j ON j.comment_id=c.id WHERE c.id=$1',
      [commentId],
    );
  }
  async enqueue(commentId: string, cardId: string, userId: string, settings: CommentSettings, client?: PoolClient) {
    const sql = `INSERT INTO card_ai_comment_jobs(comment_id,card_id,user_id,project_id,model,effort)
 SELECT c.id,c.card_id,c.author_id,$4,$5,$6 FROM comments c
 WHERE c.id=$1 AND c.card_id=$2 AND c.author_id=$3 AND c.author_label IS NULL
 ON CONFLICT(comment_id) DO NOTHING RETURNING comment_id`;
    const args = [commentId, cardId, userId, settings.projectId, settings.model, settings.effort];
    const rows = client ? (await client.query(sql, args)).rows : await this.db.query(sql, args);
    return rows.length === 1;
  }
  project(projectId: string, userId: string) {
    return this.db.one<{ id: string; name: string; local_path: string; is_internal_orbit: boolean }>(
      'SELECT id,name,local_path,is_internal_orbit FROM ai_projects WHERE id=$1 AND owner_id=$2',
      [projectId, userId],
    );
  }
  flags(projectId: string, userId: string) {
    return this.db.one<{ is_internal_orbit: boolean }>(
      'SELECT is_internal_orbit FROM ai_projects WHERE id=$1 AND owner_id=$2',
      [projectId, userId],
    );
  }
  async impact(cardId: string) {
    try {
      return {
        impactSchemaAvailable: true,
        currentImpact: await this.db.one<{ classification_source: 'manual' | 'ai' | 'deterministic' }>(
          'SELECT classification_source FROM card_change_impacts WHERE card_id=$1',
          [cardId],
        ),
      };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '42P01')
        return { impactSchemaAvailable: false, currentImpact: null };
      throw error;
    }
  }
  previousAgent(cardId: string, projectId: string, revision: number) {
    return this.db.one<AgentHistory>(principalAgentHistorySql('previous'), [cardId, projectId, revision]);
  }
  async pinnedAgent(cardId: string, revision: number, client?: PoolClient) {
    const sql = principalAgentHistorySql('pinned'),
      params = [cardId, revision];
    return client
      ? ((await client.query<AgentHistory>(sql, params)).rows[0] ?? null)
      : this.db.one<AgentHistory>(sql, params);
  }
  async budget(args: [string, number, string], client?: PoolClient) {
    return client
      ? (await client.query<PriorBudgetAttempt>(promptBudgetHistorySql, args)).rows
      : this.db.query<PriorBudgetAttempt>(promptBudgetHistorySql, args);
  }
}
