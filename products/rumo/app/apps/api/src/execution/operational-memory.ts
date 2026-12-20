import type {DatabasePort} from '../database-port';
import type {ContextManifestIdentity} from './context-manifest';
import {redactContext} from './security';
import {selectOperationalMemory} from '../application/operational-memory';
import type {MemorySelection,MemoryRow,OperationalMemoryReader} from '../ports/operational-memory';
export {newOperationalMemorySelection,operationalMemorySelection} from '../application/operational-memory';

/** PostgreSQL adapter queries authorized, terminal, versioned history only. */
export function createOperationalMemoryReader(db:Pick<DatabasePort,'query'>):OperationalMemoryReader{
  return (scope,selection)=>selectOperationalMemory((scope,selection,memoryLimit)=>{
    return db.query<MemoryRow>(`WITH authorized AS (
    SELECT c.id FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
    JOIN authorized_board_members am ON am.board_id=b.id AND am.user_id=$2
    WHERE c.id=$1 AND b.workspace_id=$4 AND b.closed_at IS NULL AND c.archived_at IS NULL AND l.archived_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)
  ), terminal AS (
    SELECT 'card_runs'::text AS queue,r.id,r.status,r.finished_at,r.card_revision,r.input->>'selected_model' AS model,r.agent
    FROM card_runs r JOIN authorized a ON a.id=r.card_id WHERE r.user_id=$2 AND r.project_id=$3 AND r.status IN ('success','failed','cancelled') AND r.finished_at<=$6 AND r.card_revision<$5
    UNION ALL
    SELECT 'card_ai_runs'::text,r.id,r.status,r.finished_at,r.card_revision,r.model,NULL::text
    FROM card_ai_runs r JOIN authorized a ON a.id=r.card_id WHERE r.user_id=$2 AND r.project_id=$3 AND r.status IN ('success','error','cancelled') AND r.finished_at<=$6 AND r.card_revision<$5
  ) SELECT m.id,m.queue,m.run_id,t.status,t.finished_at,m.manifest,m.integrity_hash,t.model,t.agent
    FROM terminal t JOIN LATERAL (
      SELECT m.* FROM context_run_manifests m WHERE m.queue=t.queue AND m.run_id=t.id AND m.card_id=$1 AND m.actor_id=$2
        AND m.project_id=$3 AND m.workspace_id=$4 AND m.card_revision=t.card_revision AND m.runtime_id=$7 AND m.created_at<=$6
        AND m.manifest #>> '{configuration,collaborationAgent,strategy}' IS DISTINCT FROM 'registered_review'
      ORDER BY m.turn DESC LIMIT 1
    ) m ON true
    WHERE t.id::text<>$8 ORDER BY t.finished_at DESC,t.id DESC LIMIT $9`,[scope.cardId,scope.actorId,scope.projectId,scope.workspaceId,scope.cardRevision,selection.cutoff,scope.runtimeId,scope.runId,memoryLimit]);
  },redactContext,scope,selection);
}

/** Compatibility entry point retained for the Prompt Engine hosts. */
export function retrieveOperationalMemory(db:Pick<DatabasePort,'query'>,scope:ContextManifestIdentity,selection:MemorySelection|null){
  return createOperationalMemoryReader(db)(scope,selection);
}
