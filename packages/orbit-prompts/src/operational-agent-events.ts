import {Inject,Injectable} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Db} from '../../db';

export type OperationalDomainEvent={ownerId:string;namespace:string;eventType:string;eventKey:string;resourceId:string;resourceRevision:number};
export type OperationalEventJob={id:string;owner_id:string;namespace:string;agent_key:string;event_type:string;event_key:string;resource_id:string;resource_revision:string|number;lease_id:string;attempts:number};
type Transaction={query<T extends Record<string,unknown>=Record<string,unknown>>(sql:string,args?:unknown[]):Promise<{rows:T[]}>};
/** Called inside the product transaction. No external call or inference occurs
 * here, and events with no enabled subscriber do not create queue entries. */
export async function enqueueOperationalDomainEvent(client:Transaction,event:OperationalDomainEvent){
  await client.query(`INSERT INTO operational_agent_event_jobs(owner_id,namespace,agent_key,event_type,event_key,resource_id,resource_revision)
    SELECT owner_id,namespace,agent_key,event_type,$4,$5,$6 FROM operational_agent_event_subscriptions
    WHERE owner_id=$1 AND namespace=$2 AND event_type=$3
    ON CONFLICT(owner_id,namespace,agent_key,event_type,event_key) DO NOTHING`,[event.ownerId,event.namespace,event.eventType,event.eventKey,event.resourceId,event.resourceRevision]);
}
@Injectable()
export class OperationalAgentEvents {
  constructor(@Inject(Db) private readonly db:Db){}
  async claim(namespace:string):Promise<OperationalEventJob|null>{
    await this.db.query(`UPDATE operational_agent_event_jobs SET state='error',failure_code='lease_exhausted',lease_id=NULL,lease_until=NULL,finished_at=now()
      WHERE namespace=$1 AND state='running' AND lease_until<=now() AND attempts>=3`,[namespace]);
    return this.db.one<OperationalEventJob>(`WITH candidate AS (
      SELECT id FROM operational_agent_event_jobs WHERE namespace=$1 AND attempts<3 AND (state='queued' OR state='running' AND lease_until<=now()) ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1
    ) UPDATE operational_agent_event_jobs j SET state='running',lease_id=$2,lease_until=now()+interval '90 seconds',attempts=j.attempts+1
      FROM candidate WHERE j.id=candidate.id RETURNING j.*`,[namespace,randomUUID()]);
  }
  async renew(job:OperationalEventJob){
    const rows=await this.db.query("UPDATE operational_agent_event_jobs SET lease_until=now()+interval '90 seconds' WHERE id=$1 AND lease_id=$2 AND state='running' AND lease_until>now() RETURNING id",[job.id,job.lease_id]);return rows.length===1;
  }
  async finish(job:OperationalEventJob,state:'success'|'error'|'cancelled',runId:string|null,failureCode:string|null){
    await this.db.query(`UPDATE operational_agent_event_jobs SET state=$3,run_id=$4,failure_code=$5,lease_id=NULL,lease_until=NULL,finished_at=now()
      WHERE id=$1 AND lease_id=$2 AND state='running'`,[job.id,job.lease_id,state,runId,failureCode]);
  }
  async associatedRun(job:OperationalEventJob){return this.db.one<{id:string;status:string}>('SELECT id,status FROM operational_agent_runs WHERE owner_id=$1 AND namespace=$2 AND request_key=$3',[job.owner_id,job.namespace,`domain-event:${job.id}`]);}
}
