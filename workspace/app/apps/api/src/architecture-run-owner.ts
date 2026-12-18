import {HttpException} from '@nestjs/common';
import type {Db} from './db';
import type {AccessService} from './access/access';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const sha=/^[a-f0-9]{64}$/;
type OwnerRow={id:string;card_id:string;project_id:string;card_revision:number;dispatch_digest:string;context_manifest_id:string;context_manifest_hash:string};
/** The signed Forge request verifies ownership in the source database, where Workspace user IDs are authoritative. */
export async function architectureRunOwner(db:Pick<Db,'one'>,access:Pick<AccessService,'accountByEmail'|'require'>,payload:Record<string,unknown>){
 if(Object.keys(payload).some(key=>!['operation','actorEmail','runId'].includes(key))||typeof payload.actorEmail!=='string'||payload.actorEmail.length>254||typeof payload.runId!=='string'||!uuid.test(payload.runId))throw new HttpException('Solicitação de propriedade inválida.',400);
 const actor=await access.accountByEmail(payload.actorEmail);await access.require(actor.id,'environments.manage');
 const row=await db.one<OwnerRow>(`SELECT id,card_id,project_id,card_revision,metadata #>> '{forge_remote,dispatch_digest}' AS dispatch_digest,
   metadata #>> '{forge_remote,context_manifest_id}' AS context_manifest_id,metadata #>> '{forge_remote,context_manifest_hash}' AS context_manifest_hash
   FROM card_runs WHERE id=$1 AND user_id=$2 AND status='success' AND metadata ? 'forge_remote'`,[payload.runId,actor.id]);
 if(!row)throw new HttpException('Execução concluída indisponível para este ator.',404);
 if(![row.id,row.card_id,row.project_id,row.context_manifest_id].every(value=>typeof value==='string'&&uuid.test(value))||!Number.isSafeInteger(row.card_revision)||row.card_revision<1||![row.dispatch_digest,row.context_manifest_hash].every(value=>typeof value==='string'&&sha.test(value)))throw new HttpException('Identidade da execução incompleta.',409);
 return {status:'available',actorId:actor.id,runId:row.id,cardId:row.card_id,projectId:row.project_id,cardRevision:row.card_revision,dispatchDigest:row.dispatch_digest,contextManifestId:row.context_manifest_id,contextManifestHash:row.context_manifest_hash};
}
