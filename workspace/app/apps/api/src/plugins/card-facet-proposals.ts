import {HttpException} from '@nestjs/common';
import {PoolClient} from 'pg';
import {CardFacet} from './card-facet-store';

// The caller supplies an authenticated actor and an already authorized card, and
// owns the transaction. Proposal content is never treated as an authorization.
type Client = Pick<PoolClient, 'query'>;
type State = 'proposed' | 'accepted' | 'rejected' | 'obsolete';
type Input = {sourceFacet:CardFacet; destinationFacet:CardFacet; sourceRevision:number; destinationRevision:number; sourceHash:string; destinationHash:string; proposal:Record<string,unknown>; requestKey:string};

export function validateFacetProposalContent(destination:CardFacet, proposal:unknown): asserts proposal is Record<string,string> {
 const fields=destination==='management'?['functional_guidance','objective','expected_result','acceptance_criteria']:destination==='development'?['objective','expected_result','acceptance_criteria','functional_summary','delivered_result','scope_impact','components','dependencies']:[];
 const required=destination==='management'?['functional_guidance','objective']:['objective','expected_result','acceptance_criteria','functional_summary','scope_impact'];
 if(!fields.length || !proposal || typeof proposal!=='object' || Array.isArray(proposal) || Object.getPrototypeOf(proposal)!==Object.prototype || Object.entries(proposal).some(([key,value])=>!fields.includes(key)||typeof value!=='string'||value.length>12000||value.includes('\0')) || required.some(key=>typeof (proposal as Record<string,unknown>)[key]!=='string'||!(proposal as Record<string,string>)[key].trim())) throw new HttpException('Conteúdo da proposta inválido.',400);
}

function jsonValue(value:unknown, seen = new Set<object>()):boolean {
 if (value === null || typeof value === 'boolean') return true;
 if (typeof value === 'string') return !value.includes('\0');
 if (typeof value === 'number') return Number.isFinite(value);
 if (typeof value !== 'object' || seen.has(value)) return false;
 if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype) return false;
 seen.add(value);
 const valid = Object.entries(value).every(([key,item]) => !key.includes('\0') && jsonValue(item,seen));
 seen.delete(value);
 return valid;
}
export function validateProposal(input:Input):string {
 if (!input || !['management','development'].includes(input.sourceFacet) || !['management','development'].includes(input.destinationFacet) || input.sourceFacet === input.destinationFacet || !Number.isSafeInteger(input.sourceRevision) || input.sourceRevision < 0 || !Number.isSafeInteger(input.destinationRevision) || input.destinationRevision < 0 || !/^[a-f0-9]{64}$/.test(input.sourceHash) || !/^[a-f0-9]{64}$/.test(input.destinationHash) || typeof input.requestKey !== 'string' || !input.requestKey.trim() || input.requestKey.length > 200 || input.requestKey.includes('\0') || !input.proposal || Array.isArray(input.proposal) || typeof input.proposal !== 'object' || !jsonValue(input.proposal)) throw new HttpException('Proposta inválida.',400);
 validateFacetProposalContent(input.destinationFacet,input.proposal);
 const payload=JSON.stringify(input.proposal);
 // Leave room for PostgreSQL jsonb's textual formatting overhead.
 if (Buffer.byteLength(payload,'utf8') > 60000) throw new HttpException('Proposta excede o limite.',400);
 return payload;
}
export async function createCardFacetProposal(client:Client, card:string, actor:string, input:Input) {
 const payload=validateProposal(input);
 const values=[card,actor,input.sourceFacet,input.destinationFacet,input.sourceRevision,input.destinationRevision,input.sourceHash,input.destinationHash,payload,input.requestKey];
 const inserted=await client.query(`WITH created AS (INSERT INTO card_facet_proposals (card_id,actor_id,source_facet,destination_facet,source_revision,destination_revision,source_hash,destination_hash,proposal,request_key) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) ON CONFLICT (card_id,actor_id,request_key) DO NOTHING RETURNING *), event AS (INSERT INTO card_facet_proposal_events (proposal_id,actor_id,from_state,to_state) SELECT id,$2,NULL,'proposed' FROM created RETURNING proposal_id) SELECT created.* FROM created JOIN event ON event.proposal_id=created.id`,values);
 if (inserted.rows.length) return inserted.rows[0];
 const existing=await client.query(`SELECT *, source_facet=$3 AND destination_facet=$4 AND source_revision=$5 AND destination_revision=$6 AND source_hash=$7 AND destination_hash=$8 AND proposal=$9::jsonb AS matches FROM card_facet_proposals WHERE card_id=$1 AND actor_id=$2 AND request_key=$10`,values);
 if (!existing.rows[0]?.matches) throw new HttpException('Chave de requisição já utilizada.',409);
 const row={...existing.rows[0]};
 delete row.matches;
 return row;
}
export async function readCardFacetProposal(client:Client, card:string, actor:string, id:string) {
 const result=await client.query('SELECT * FROM card_facet_proposals WHERE id=$1 AND card_id=$2 AND actor_id=$3',[id,card,actor]);
 return result.rows[0] ?? null;
}
export async function transitionCardFacetProposal(client:Client, card:string, actor:string, id:string, expected:State, next:State) {
 if (expected !== 'proposed' || !['accepted','rejected','obsolete'].includes(next)) throw new HttpException('Transição inválida.',400);
 // A single statement makes the CAS and its event atomic, including in a caller's transaction.
 const result=await client.query(`WITH changed AS (UPDATE card_facet_proposals SET state=$5,updated_at=now() WHERE id=$1 AND card_id=$2 AND actor_id=$3 AND state=$4 RETURNING *), event AS (INSERT INTO card_facet_proposal_events (proposal_id,actor_id,from_state,to_state) SELECT id,$3,$4,$5 FROM changed RETURNING proposal_id) SELECT changed.* FROM changed JOIN event ON event.proposal_id=changed.id`,[id,card,actor,expected,next]);
 if (!result.rows.length) throw new HttpException('Proposta ausente ou estado alterado.',409);
 return result.rows[0];
}

// These operations are performed inside transactions owned by the caller.
export async function reserveFacetProposalRequest(client:Client,card:string,actor:string,key:string,fingerprint:string) {
 if(typeof key!=='string'||!key.trim()||key.length>200||key.includes('\0')||!/^[a-f0-9]{64}$/.test(fingerprint)) throw new HttpException('Chave ou fingerprint inválido.',400);
 const values=[card,actor,key,fingerprint];
 const inserted=await client.query(`INSERT INTO card_facet_proposal_requests(card_id,actor_id,request_key,fingerprint,status) VALUES($1,$2,$3,$4,'generating') ON CONFLICT DO NOTHING RETURNING *`,values);
 if(inserted.rows.length)return {created:true,row:inserted.rows[0]};
 const existing=await client.query('SELECT * FROM card_facet_proposal_requests WHERE card_id=$1 AND actor_id=$2 AND request_key=$3',values.slice(0,3));
 if(!existing.rows[0]||existing.rows[0].fingerprint!==fingerprint)throw new HttpException('Chave de requisição já utilizada.',409);
 return {created:false,row:existing.rows[0]};
}
export async function finishFacetProposalRequest(client:Client,card:string,actor:string,key:string,proposalId:string|null,error:string|null) {
 const status=proposalId?'completed':'failed';
 if((proposalId===null)===(error===null)||error!==null&&(!error||error.length>500||error.includes('\0')))throw new HttpException('Resultado inválido.',400);
 const result=await client.query(`UPDATE card_facet_proposal_requests SET status=$4,proposal_id=$5,error=$6,updated_at=now() WHERE card_id=$1 AND actor_id=$2 AND request_key=$3 AND status='generating' RETURNING *`,[card,actor,key,status,proposalId,error]);
 if(!result.rows.length)throw new HttpException('Requisição ausente ou estado alterado.',409);
 return result.rows[0];
}
