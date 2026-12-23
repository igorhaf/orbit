import type { Db } from '../db';
import type { SpiderJob } from '../domain/external-spider';
import type { SpiderStore, ApprovedSource } from '../ports/external-spider';
export class PostgresSpider implements SpiderStore {
  constructor(private readonly db: Db) {}
  interrupt() {
    return this.db.query<{ id: string }>(
      "UPDATE external_spider_jobs SET status='failed',last_error_code='interrupted_by_restart',updated_at=now() WHERE status IN ('queued','running') RETURNING id",
    );
  }
  event(jobId: string, level: string, stage: string, message: string) {
    return this.db.query('INSERT INTO external_spider_job_events(job_id,level,stage,message) VALUES($1,$2,$3,$4)', [
      jobId,
      level,
      stage.slice(0, 80),
      message.slice(0, 500),
    ]);
  }
  workspace(workspaceId: string) {
    return this.db.one<{ id: string }>('SELECT id FROM workspaces WHERE id=$1 AND archived_at IS NULL', [workspaceId]);
  }
  jobs(workspaceId: string) {
    return this.db.query(
      `SELECT id,workspace_id,saas_plugin_id,source_url,status,max_depth,max_pages,pages_seen,pages_succeeded,last_error_code,created_by,created_at,updated_at FROM external_spider_jobs WHERE workspace_id=$1 ORDER BY created_at DESC LIMIT 100`,
      [workspaceId],
    );
  }
  create(
    workspaceId: string,
    saasPluginId: string,
    sourceUrl: string,
    hostname: string,
    maxDepth: number,
    maxPages: number,
    userId: string,
  ) {
    return this.db.one<SpiderJob>(
      `INSERT INTO external_spider_jobs(workspace_id,saas_plugin_id,source_url,allowed_hostname,status,max_depth,max_pages,created_by) VALUES($1,$2,$3,$4,'queued',$5,$6,$7) RETURNING *`,
      [workspaceId, saasPluginId, sourceUrl, hostname, maxDepth, maxPages, userId],
    );
  }
  claim(id: string, status: string) {
    return this.db.one<SpiderJob>(
      `UPDATE external_spider_jobs SET status='queued',last_error_code=NULL,updated_at=now() WHERE id=$1 AND status=$2 RETURNING *`,
      [id, status],
    );
  }
  workerError(id: string) {
    return this.db.query(
      "UPDATE external_spider_jobs SET status='failed',last_error_code='worker_error',updated_at=now() WHERE id=$1 AND status IN ('queued','running')",
      [id],
    );
  }
  begin(id: string) {
    return this.db.one<{ id: string }>(
      `UPDATE external_spider_jobs SET status='running',pages_seen=0,pages_succeeded=0,updated_at=now() WHERE id=$1 AND status='queued' RETURNING id`,
      [id],
    );
  }
  seen(id: string, size: number) {
    return this.db.query('UPDATE external_spider_jobs SET pages_seen=$2,updated_at=now() WHERE id=$1', [id, size]);
  }
  saveEvidence(
    id: string,
    url: string,
    depth: number,
    status: number,
    digest: string,
    title: string,
    excerpt: string,
    signals: string[],
  ) {
    return this.db.query(
      `INSERT INTO external_spider_evidence(job_id,source_url,depth,http_status,content_sha256,title,excerpt,sensitive_signals) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(job_id,source_url) DO UPDATE SET depth=EXCLUDED.depth,http_status=EXCLUDED.http_status,content_sha256=EXCLUDED.content_sha256,title=EXCLUDED.title,excerpt=EXCLUDED.excerpt,sensitive_signals=EXCLUDED.sensitive_signals,review_state='pending_review',fetched_at=now()`,
      [id, url, depth, status, digest, title, excerpt, signals],
    );
  }
  succeeded(id: string, succeeded: number) {
    return this.db.query('UPDATE external_spider_jobs SET pages_succeeded=$2,updated_at=now() WHERE id=$1', [
      id,
      succeeded,
    ]);
  }
  rejected(id: string, url: string, depth: number, code: string) {
    return this.db.query(
      `INSERT INTO external_spider_evidence(job_id,source_url,depth,http_status,title,excerpt,sensitive_signals,review_state) VALUES($1,$2,$3,NULL,'','Conteúdo não armazenado; a página não passou pelas verificações públicas.',ARRAY[$4]::text[],'rejected') ON CONFLICT(job_id,source_url) DO UPDATE SET http_status=NULL,content_sha256=NULL,title='',depth=EXCLUDED.depth,excerpt=EXCLUDED.excerpt,sensitive_signals=EXCLUDED.sensitive_signals,review_state='rejected',fetched_at=now()`,
      [id, url, depth, code],
    );
  }
  finish(id: string, succeeded: number) {
    return this.db.query(`UPDATE external_spider_jobs SET status=$2,last_error_code=$3,updated_at=now() WHERE id=$1`, [
      id,
      succeeded ? 'completed' : 'failed',
      succeeded ? null : 'no_public_pages',
    ]);
  }
  failJob(id: string, code: string) {
    return this.db.query(
      "UPDATE external_spider_jobs SET status='failed',last_error_code=$2,updated_at=now() WHERE id=$1",
      [id, code],
    );
  }
  job(id: string) {
    return this.db.one<SpiderJob>('SELECT * FROM external_spider_jobs WHERE id=$1', [id]);
  }
  evidence(id: string) {
    return this.db.query(
      'SELECT id,source_url,depth,http_status,content_sha256,title,excerpt,sensitive_signals,review_state,fetched_at FROM external_spider_evidence WHERE job_id=$1 ORDER BY depth,source_url LIMIT 400',
      [id],
    );
  }
  demands(id: string) {
    return this.db.query(
      'SELECT id,category,classification,title,description,evidence_note,source_evidence_ids,review_state,created_by,created_at,reviewed_by,reviewed_at FROM external_spider_demands WHERE job_id=$1 ORDER BY created_at,id LIMIT 500',
      [id],
    );
  }
  findEvidence(evidenceId: string) {
    return this.db.one<{ id: string; job_id: string }>('SELECT id,job_id FROM external_spider_evidence WHERE id=$1', [
      evidenceId,
    ]);
  }
  reviewEvidence(id: string, state: string) {
    return this.db.query('UPDATE external_spider_evidence SET review_state=$2 WHERE id=$1', [id, state]);
  }
  sources(id: string) {
    return this.db.query<ApprovedSource>(
      `SELECT id::text,source_url,title,excerpt,fetched_at::text
 FROM external_spider_evidence WHERE job_id=$1 AND review_state='approved_for_ai'
 ORDER BY depth,source_url LIMIT 20`,
      [id],
    );
  }
  drafts(id: string, candidates: Record<string, unknown>[], userId: string, sources: ApprovedSource[]) {
    // Recheck the entire prompt snapshot under row locks, including evidence not cited by the response.
    return this.db.query<{ id: string; title: string }>(
      `WITH current_sources AS MATERIALIZED (
 SELECT e.id FROM external_spider_evidence e
 JOIN jsonb_to_recordset($4::jsonb) AS src(id uuid,fetched_at timestamptz)
 ON e.id=src.id AND e.fetched_at=src.fetched_at
 WHERE e.job_id=$1 AND e.review_state='approved_for_ai' ORDER BY e.id FOR SHARE OF e
 )
 INSERT INTO external_spider_demands(job_id,category,classification,title,description,evidence_note,source_evidence_ids,created_by)
 SELECT $1,d.category,d.classification,d.title,d.description,d.evidence_note,d.source_evidence_ids,$3
 FROM jsonb_to_recordset($2::jsonb) AS d(category text,classification text,title text,description text,evidence_note text,source_evidence_ids uuid[])
 WHERE (SELECT count(*) FROM current_sources)=jsonb_array_length($4::jsonb)
 RETURNING id,title`,
      [
        id,
        JSON.stringify(candidates),
        userId,
        JSON.stringify(sources.map(({ id, fetched_at }) => ({ id, fetched_at }))),
      ],
    );
  }
  findDemand(demandId: string) {
    return this.db.one<{ id: string; job_id: string }>('SELECT id,job_id FROM external_spider_demands WHERE id=$1', [
      demandId,
    ]);
  }
  reviewDemand(id: string, state: string, userId: string) {
    return this.db.query(
      'UPDATE external_spider_demands SET review_state=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$1',
      [id, state, userId],
    );
  }
  page(after: string | null, limit: number) {
    return this.db.query<SpiderJob>(
      `SELECT j.* FROM external_spider_jobs j
WHERE $1::uuid IS NULL OR (j.created_at,j.id)<(SELECT anchor.created_at,anchor.id FROM external_spider_jobs anchor WHERE anchor.id=$1)
ORDER BY j.created_at DESC,j.id DESC LIMIT $2`,
      [after, limit],
    );
  }
  exists(id: string) {
    return this.db.one<{ id: string }>('SELECT id FROM external_spider_jobs WHERE id=$1', [id]);
  }
  logs(id: string, after: string) {
    return this.db.query<{ id: string; at: Date; level: string; stage: string; message: string }>(
      'SELECT id::text,at,level,stage,message FROM external_spider_job_events WHERE job_id=$1 AND id>$2 ORDER BY external_spider_job_events.id LIMIT 200',
      [id, after],
    );
  }
  operationsDemands(id: string) {
    return this.db.query<{
      id: string;
      title: string;
      description: string;
      category: string;
      classification: 'observed' | 'inferred' | 'gap';
      review_state: string;
      evidence_url: string | null;
      evidence_excerpt: string | null;
    }>(
      `SELECT d.id::text,d.title,d.description,d.category,d.classification,d.review_state,e.source_url AS evidence_url,e.excerpt AS evidence_excerpt FROM external_spider_demands d LEFT JOIN external_spider_evidence e ON e.id=d.source_evidence_ids[1] AND e.job_id=d.job_id AND e.review_state='approved_for_ai' WHERE d.job_id=$1 ORDER BY d.created_at,d.id LIMIT 500`,
      [id],
    );
  }
  decision(demandKey: string, id: string) {
    return this.db.one<{
      id: string;
      job_id: string;
      classification: string;
      source_evidence_ids: string[];
      review_state: string;
    }>(
      'SELECT id,job_id,classification,source_evidence_ids,review_state FROM external_spider_demands WHERE id=$1 AND job_id=$2',
      [demandKey, id],
    );
  }
  async approve(jobId: string, demandId: string, message: string) {
    const logged = await this.db.one(
      `WITH evidence AS MATERIALIZED (
 SELECT e.id FROM external_spider_evidence e
 JOIN external_spider_demands d ON d.job_id=e.job_id AND e.id=ANY(d.source_evidence_ids)
 WHERE d.id=$2 AND d.job_id=$1 AND e.review_state='approved_for_ai' ORDER BY e.id FOR SHARE OF e
), decision AS (
 UPDATE external_spider_demands d SET review_state='approved',reviewed_by=NULL,reviewed_at=now()
 WHERE d.id=$2 AND d.job_id=$1 AND d.review_state='review_required'
 AND (d.classification<>'observed' OR cardinality(d.source_evidence_ids)>0)
 AND cardinality(d.source_evidence_ids)=(SELECT count(*) FROM evidence)
 RETURNING d.job_id
)
INSERT INTO external_spider_job_events(job_id,level,stage,message)
SELECT job_id,'info','demand_approved',$3 FROM decision RETURNING id`,
      [jobId, demandId, message],
    );
    return Boolean(logged);
  }
}
