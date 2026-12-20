import type { DatabasePort } from '../../database-port';
import type { PromptCommitMetadata } from '../../prompt-result';
import type { PromptActivity, PromptFileChange } from '../ai-port';

type Artifacts = { fileChanges: PromptFileChange[]; activities: PromptActivity[] };
type CompletedPrompt = Artifacts & {
  output: string;
  summary: string | null;
  sessionId: string | null;
  commit: PromptCommitMetadata;
};

type CardLock =
  | { status: 'retry' | 'inactive' }
  | { status: 'acquired'; release(): Promise<void> };

/** Streaming snapshots use the same worker fence as terminal writes. */
export async function persistCardPromptProgress(
  db: Pick<DatabasePort, 'query'>, runId: string, workerId: string,
  output: string | null, files: string | null, activities: string | null,
) {
  await db.query(`UPDATE card_ai_runs SET output=COALESCE($3::text,output),file_changes=COALESCE($4::jsonb,file_changes),activities=COALESCE($5::jsonb,activities),heartbeat_at=now()
    WHERE id=$1 AND worker_id=$2 AND status='running'`, [runId, workerId, output, files, activities]);
}

export class CardPromptRunRepository {
  constructor(private readonly db: DatabasePort, private readonly runId: string, private readonly workerId: string) {}

  async status() {
    return (await this.db.one<{ status: string }>('SELECT status FROM card_ai_runs WHERE id=$1', [this.runId]))?.status;
  }

  async ownedStatus() {
    return (await this.db.one<{ status: string }>('SELECT status FROM card_ai_runs WHERE id=$1 AND worker_id=$2', [this.runId, this.workerId]))?.status;
  }

  async isActive() {
    const row = await this.db.one<{ status: string; worker_id: string }>('SELECT status,worker_id FROM card_ai_runs WHERE id=$1', [this.runId]);
    return row?.worker_id === this.workerId && ['queued', 'running'].includes(row.status);
  }

  async isRunning() {
    return Boolean(await this.db.one("SELECT 1 FROM card_ai_runs WHERE id=$1 AND worker_id=$2 AND status='running'", [this.runId, this.workerId]));
  }

  async heartbeat() {
    await this.db.query("UPDATE card_ai_runs SET heartbeat_at=now() WHERE id=$1 AND worker_id=$2 AND status IN ('queued','running')", [this.runId, this.workerId]);
  }

  async providerHeartbeat() {
    return (await this.db.query("UPDATE card_ai_runs SET heartbeat_at=now() WHERE id=$1 AND worker_id=$2 AND status='running' RETURNING id", [this.runId, this.workerId])).length > 0;
  }

  async tryCardLock(cardId: string, onLost: () => void): Promise<CardLock> {
    const name = `orbit-ai-card:${cardId}`;
    const client = await this.db.pool.connect();
    client.on('error', onLost);
    let held = false, failed = false;
    const unlock = () => client.query('SELECT pg_advisory_unlock(hashtext($1)::bigint)', [name]);
    try {
      const state = (await client.query<{ status: string }>("SELECT status FROM card_ai_runs WHERE id=$1 AND worker_id=$2", [this.runId, this.workerId])).rows[0];
      if (state?.status !== 'queued') return { status: 'inactive' };
      const acquired = (await client.query<{ locked: boolean }>('SELECT pg_try_advisory_lock(hashtext($1)::bigint) AS locked', [name])).rows[0]?.locked;
      if (!acquired) return { status: 'retry' };
      const first = (await client.query<{ id: string }>("SELECT id FROM card_ai_runs WHERE card_id=$1 AND status IN ('queued','waiting_answer') ORDER BY created_at,id LIMIT 1", [cardId])).rows[0];
      if (first?.id !== this.runId) {
        await unlock();
        return { status: 'retry' };
      }
      held = true;
      return {
        status: 'acquired',
        release: async () => {
          try { await unlock(); }
          finally { client.removeListener('error', onLost); client.release(true); }
        },
      };
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      if (!held) { client.removeListener('error', onLost); client.release(failed); }
    }
  }

  async recordCoordination(state: object) {
    await this.db.query('UPDATE card_ai_runs SET write_coordination=write_coordination||$2::jsonb WHERE id=$1 AND worker_id=$3', [this.runId, JSON.stringify(state), this.workerId]);
  }

  async previousSession(cardId: string, projectId: string, revision: number) {
    return (await this.db.one<{ codex_session_id: string }>('SELECT codex_session_id FROM card_ai_runs WHERE card_id=$1 AND project_id=$2 AND id<>$3 AND codex_session_id IS NOT NULL AND checkout_request IS NULL AND card_revision=$4 ORDER BY started_at DESC,id DESC LIMIT 1', [cardId, projectId, this.runId, revision]))?.codex_session_id;
  }

  async claim(prompt: string) {
    return Boolean(await this.db.one("UPDATE card_ai_runs SET status='running',prompt=$2,started_at=now(),heartbeat_at=now() WHERE id=$1 AND worker_id=$3 AND status='queued' RETURNING id", [this.runId, prompt, this.workerId]));
  }

  async recordPrompt(prompt: string) {
    await this.db.query("UPDATE card_ai_runs SET prompt=$2 WHERE id=$1 AND worker_id=$3 AND status='running'", [this.runId, prompt, this.workerId]);
  }

  async recordSession(sessionId: string) {
    await this.db.query("UPDATE card_ai_runs SET codex_session_id=$2 WHERE id=$1 AND worker_id=$3 AND status='running'", [this.runId, sessionId, this.workerId]);
  }

  async waitForAnswer(question: string, sessionId: string | null, artifacts: Artifacts) {
    return Boolean(await this.db.one("UPDATE card_ai_runs SET status='waiting_answer',output=$2,summary=NULL,codex_session_id=$3,file_changes=$4,activities=$5 WHERE id=$1 AND worker_id=$6 AND status='running' RETURNING id", [this.runId, question, sessionId, JSON.stringify(artifacts.fileChanges), JSON.stringify(artifacts.activities), this.workerId]));
  }

  async complete(result: CompletedPrompt, reply?: { cardId: string; userId: string; authorLabel: string; commentId: string; body: string }) {
    const sql = "UPDATE card_ai_runs SET status=$2,output=$3,summary=$4,file_changes=$5,activities=$6,error=$7,codex_session_id=$8,suggested_commit_type=$9,suggested_commit_name=$10,suggested_commit_summary=$11,finished_at=now() WHERE id=$1 AND worker_id=$12 AND status='running' RETURNING id";
    const params = [this.runId, 'success', result.output, result.summary, JSON.stringify(result.fileChanges), JSON.stringify(result.activities), null, result.sessionId, result.commit.type, result.commit.name, result.commit.summary, this.workerId];
    if (!reply) {
      if (!(await this.db.query(sql, params)).length) throw new Error('A execução deixou de pertencer a este worker.');
      return;
    }
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const answer = (await client.query<{ id: string }>('INSERT INTO comments(card_id,author_id,author_label,body) VALUES($1,$2,$3,$4) RETURNING id', [reply.cardId, reply.userId, reply.authorLabel, reply.body])).rows[0];
      if (!(await client.query(sql, params)).rows.length) throw new Error('A execução deixou de pertencer a este worker.');
      await client.query("UPDATE card_ai_comment_jobs SET status='success',answer_comment_id=$2,error=NULL,finished_at=now() WHERE comment_id=$1", [reply.commentId, answer.id]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }

  async projectPath(projectId: string, userId: string) {
    return (await this.db.one<{ local_path: string }>('SELECT local_path FROM ai_projects WHERE id=$1 AND owner_id=$2', [projectId, userId]))?.local_path;
  }

  async fail(message: string) {
    return Boolean(await this.db.one("UPDATE card_ai_runs SET status='error',error=$2,finished_at=now() WHERE id=$1 AND worker_id=$3 AND status IN ('queued','running') RETURNING id", [this.runId, message, this.workerId]));
  }

  async completeCommentJob(commentId: string) {
    await this.db.query("UPDATE card_ai_comment_jobs SET status='success',finished_at=now() WHERE comment_id=$1", [commentId]);
  }

  async failCommentJob(commentId: string, message: string) {
    await this.db.query("UPDATE card_ai_comment_jobs SET status='error',error=$2,finished_at=now() WHERE comment_id=$1 AND answer_comment_id IS NULL", [commentId, message]);
  }
}
