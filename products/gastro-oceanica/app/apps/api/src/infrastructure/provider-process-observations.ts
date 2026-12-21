import type {DatabasePort} from '../database-port';
import type {ProviderProcessObserver} from '../ports/provider-process-observation';
import {isProcessResourceReceipt,isInteractiveProcessResources} from '../execution/process-resource-contract';

const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const identity=(value:string|null|undefined)=>value&&uuid.test(value)?value:null;
const label=(value:string|null|undefined)=>value&&/^[a-z0-9][a-z0-9._:/-]{0,99}$/i.test(value)?value:null;
const integer=(value:number|null|undefined)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=1_000_000_000?value:null;

export function createProviderProcessObserver(db:Pick<DatabasePort,'query'>):ProviderProcessObserver{
  return async observation=>{
    const resources=(observation.source==='interactive'?isInteractiveProcessResources(observation.resources):isProcessResourceReceipt(observation.resources))?observation.resources:null;
    await db.query(`INSERT INTO provider_process_observations(id,source,run_id,card_id,project_id,actor_id,card_revision,agent,model,effort,turn,status,duration_ms,resources)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb) ON CONFLICT(id) DO NOTHING`,[
      observation.id,observation.source,identity(observation.runId),identity(observation.cardId),identity(observation.projectId),identity(observation.actorId),integer(observation.cardRevision),label(observation.agent),label(observation.model),label(observation.effort),integer(observation.turn),observation.status,observation.durationMs,resources?JSON.stringify(resources):null,
    ]);
  };
}
