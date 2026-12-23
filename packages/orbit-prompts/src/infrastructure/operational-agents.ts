import type { DatabasePort } from '../database-port';
import type {
  AgentStore,
  OperationalModel,
  OperationalAgent,
  OperationalUsage,
  OperationalBudgetReceipt,
  OperationalTool,
} from '../ports/operational-agents';
export class PostgresAgentStore implements AgentStore {
  constructor(private db: DatabasePort) {}
  providerUsage(userId: string, title: string) {
    return this.db.one<{
      provider_input_tokens: number | null;
      provider_output_tokens: number | null;
      provider_cached_input_tokens: number | null;
    }>(
      "SELECT provider_input_tokens,provider_output_tokens,provider_cached_input_tokens FROM ai_activity_events WHERE actor_id=$1 AND kind='assistant' AND title=$2 ORDER BY created_at DESC LIMIT 1",
      [userId, title],
    );
  }
  async recoverInterrupted() {
    await this.db.query(`WITH interrupted AS (
      UPDATE operational_agent_runs SET status='error',failure_code='interrupted',finished_at=now() WHERE status='running' AND heartbeat_at<now()-interval '2 minutes' RETURNING id
    ) UPDATE operational_agent_steps SET status='error',finished_at=now() WHERE run_id IN (SELECT id FROM interrupted) AND status='running'`);
  }

  list(ownerId: string, namespace: string) {
    return this.db.query<{ agent_key: string; configuration: string }>(
      'SELECT agent_key,configuration FROM operational_agents WHERE owner_id=$1 AND namespace=$2 ORDER BY agent_key',
      [ownerId, namespace],
    );
  }
  async save(ownerId: string, namespace: string, key: string, agent: OperationalAgent, encrypted: string) {
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const written = await client.query(
        `INSERT INTO operational_agents(owner_id,namespace,agent_key,kind,configuration) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(owner_id,namespace,agent_key) DO UPDATE SET configuration=EXCLUDED.configuration,updated_at=now()
        WHERE operational_agents.kind=EXCLUDED.kind RETURNING agent_key`,
        [ownerId, namespace, key, agent.kind, encrypted],
      );

      if (!written.rows.length) {
        await client.query('ROLLBACK');
        return false;
      }
      await client.query(
        'DELETE FROM operational_agent_event_subscriptions WHERE owner_id=$1 AND namespace=$2 AND agent_key=$3',
        [ownerId, namespace, key],
      );
      if (agent.enabled && agent.triggers.includes('event') && agent.eventTypes?.length)
        await client.query(
          `INSERT INTO operational_agent_event_subscriptions(owner_id,namespace,agent_key,event_type) SELECT $1,$2,$3,unnest($4::text[])`,
          [ownerId, namespace, key, agent.eventTypes],
        );
      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
  async recentRuns(ownerId: string, namespace: string) {
    return this.db.query(
      `SELECT r.id,r.agent_key,r.trigger,r.status,r.failure_code,r.created_at,r.finished_at,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('position',s.position,'agentKey',s.agent_key,'status',s.status,'model',s.model,'effort',s.effort,'configurationHash',s.configuration_hash,'tools',s.tools,'usage',s.usage,'createdAt',s.created_at,'finishedAt',s.finished_at) ORDER BY s.position) FROM operational_agent_steps s WHERE s.run_id=r.id),'[]'::jsonb) AS steps
      FROM operational_agent_runs r WHERE r.owner_id=$1 AND r.namespace=$2 ORDER BY r.created_at DESC,r.id LIMIT 50`,
      [ownerId, namespace],
    );
  }

  detail(ownerId: string, namespace: string, runId: string) {
    return this.db.one<{ id: string; agent_key: string; status: string; result: string | null; request_key: string }>(
      'SELECT id,agent_key,status,result,request_key FROM operational_agent_runs WHERE id=$1 AND owner_id=$2 AND namespace=$3',
      [runId, ownerId, namespace],
    );
  }
  lookup(ownerId: string, namespace: string, requestKey: string) {
    return this.db.one<{ id: string; status: string; input_hash: string; result: string | null }>(
      'SELECT id,status,input_hash,result FROM operational_agent_runs WHERE owner_id=$1 AND namespace=$2 AND request_key=$3',
      [ownerId, namespace, requestKey],
    );
  }
  async create(
    id: string,
    ownerId: string,
    namespace: string,
    key: string,
    trigger: string,
    requestKey: string,
    inputHash: string,
  ) {
    const created = await this.db.one(
      `INSERT INTO operational_agent_runs(id,owner_id,namespace,agent_key,trigger,request_key,input_hash,status)
      VALUES($1,$2,$3,$4,$5,$6,$7,'running') ON CONFLICT(owner_id,namespace,request_key) DO NOTHING RETURNING id`,
      [id, ownerId, namespace, key, trigger, requestKey, inputHash],
    );

    return Boolean(created);
  }
  async renew(id: string) {
    return Boolean(
      await this.db.one(
        "UPDATE operational_agent_runs SET heartbeat_at=now() WHERE id=$1 AND status='running' RETURNING id",
        [id],
      ),
    );
  }
  // Every transition locks the live parent first, in the same order as recovery.
  async start(
    stepId: string,
    id: string,
    step: number,
    key: string,
    configurationHash: string,
    encrypted: string,
    inputHash: string,
    selection: OperationalModel,
  ) {
    return Boolean(
      await this.db.one(
        `WITH active AS (UPDATE operational_agent_runs SET heartbeat_at=now() WHERE id=$2 AND status='running' RETURNING id)
 INSERT INTO operational_agent_steps(id,run_id,position,agent_key,configuration_hash,snapshot,input_hash,status,model,effort)
 SELECT $1,id,$3,$4,$5,$6,$7,'running',$8,$9 FROM active RETURNING id`,
        [stepId, id, step, key, configurationHash, encrypted, inputHash, selection.model, selection.effort],
      ),
    );
  }
  async budget(stepId: string, id: string, receipt: OperationalBudgetReceipt) {
    return Boolean(
      await this.db.one(
        `WITH active AS (UPDATE operational_agent_runs SET heartbeat_at=now() WHERE id=$2 AND status='running' RETURNING id)
 UPDATE operational_agent_steps s SET usage=$3::jsonb FROM active WHERE s.id=$1 AND s.run_id=active.id AND s.status='running' AND s.usage IS NULL RETURNING s.id`,
        [
          stepId,
          id,
          JSON.stringify({ status: 'unknown', input: null, output: null, cachedInput: null, budget: receipt }),
        ],
      ),
    );
  }
  async finishStep(
    stepId: string,
    id: string,
    status: 'success' | 'error',
    outputHash: string | null,
    tools: OperationalTool[],
    usage: OperationalUsage,
    budget?: OperationalBudgetReceipt,
  ) {
    return Boolean(
      await this.db.one(
        `WITH active AS (SELECT id FROM operational_agent_runs WHERE id=$2 AND status='running' FOR UPDATE)
 UPDATE operational_agent_steps s SET status=$3,output_hash=$4,tools=$5::jsonb,usage=$6::jsonb,finished_at=now() FROM active WHERE s.id=$1 AND s.run_id=active.id AND s.status='running' RETURNING s.id`,
        [
          stepId,
          id,
          status,
          outputHash,
          JSON.stringify(tools),
          JSON.stringify({ ...usage, ...(budget ? { budget } : {}) }),
        ],
      ),
    );
  }
  async finish(id: string, encrypted: string) {
    return Boolean(
      await this.db.one(
        "UPDATE operational_agent_runs SET status='success',result=$2,finished_at=now() WHERE id=$1 AND status='running' RETURNING id",
        [id, encrypted],
      ),
    );
  }
  async fail(id: string) {
    await this.db.query(
      `WITH failed AS (UPDATE operational_agent_runs SET status='error',failure_code='execution_failed',finished_at=now() WHERE id=$1 AND status='running' RETURNING id)
 UPDATE operational_agent_steps SET status='error',finished_at=now() WHERE run_id IN (SELECT id FROM failed) AND status='running'`,
      [id],
    );
  }
}
