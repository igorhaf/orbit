import {randomUUID} from 'node:crypto';
import type {DatabasePort} from '../database-port';
import type {PluginOperationObserver} from '../ports/plugin-registry';

const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const identity=(value:string)=>uuid.test(value)?value:null;
const manifestId=(value:string)=>value.length<=80&&/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(value)?value:'unclassified';

/** One content-free write at completion, outside the measured action duration. */
export function createPluginOperationObserver(db:Pick<DatabasePort,'query'>):PluginOperationObserver{
  return async observation=>{
    try{
      await db.query(`INSERT INTO plugin_operation_observations(id,plugin_id,action_id,project_id,card_id,run_id,invoked,status,duration_ms)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,[randomUUID(),manifestId(observation.pluginId),manifestId(observation.actionId),identity(observation.projectId),identity(observation.cardId),identity(observation.runId),observation.invoked,observation.status,observation.durationMs]);
    }catch{console.warn('Plugin operation observation unavailable.');}
  };
}
