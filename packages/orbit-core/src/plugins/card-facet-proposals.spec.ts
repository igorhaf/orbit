import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {PoolClient} from 'pg';
import {createCardFacetProposal,readCardFacetProposal,transitionCardFacetProposal,validateProposal,reserveFacetProposalRequest,finishFacetProposalRequest} from './card-facet-proposals';

const input={sourceFacet:'development' as const,destinationFacet:'management' as const,sourceRevision:1,destinationRevision:0,sourceHash:'a'.repeat(64),destinationHash:'b'.repeat(64),proposal:{functional_guidance:'Guia',objective:'Teste'},requestKey:'key'};
function store() {
 let row:{id:string;card_id:unknown;actor_id:unknown;values:unknown[];state:unknown} | undefined; const events:unknown[]=[];
 const client={query:async(sql:string,args:unknown[])=>{
  if(sql.startsWith('WITH created')) {if(row)return {rows:[]}; events.push('proposed'); row={id:'id',card_id:args[0],actor_id:args[1],values:args.slice(2,9),state:'proposed'};return {rows:[{...row}]};}
  if(sql.startsWith('SELECT *, ')) return {rows:row && row.card_id===args[0] && row.actor_id===args[1] ? [{...row,matches:JSON.stringify(row.values)===JSON.stringify(args.slice(2,9))}]:[]};
  if(sql.startsWith('SELECT *')) return {rows:row && row.id===args[0] && row.card_id===args[1] && row.actor_id===args[2]?[row]:[]};
  if(sql.startsWith('WITH changed')) {if(!row || row.id!==args[0] || row.card_id!==args[1] || row.actor_id!==args[2] || row.state!==args[3])return {rows:[]};row.state=args[4];events.push(args[4]);return {rows:[row]};}
  throw Error(sql);
 }};
 return {client:client as unknown as Pick<PoolClient, 'query'>,events};
}
test('idempotent creation, divergent key, actor scope and CAS',async()=>{
 const {client,events}=store();
 await createCardFacetProposal(client,'card','actor',input);
 await createCardFacetProposal(client,'card','actor',input);
 await assert.rejects(()=>createCardFacetProposal(client,'card','actor',{...input,proposal:{functional_guidance:'Guia',objective:'Outro'}}),{status:409});
 assert.equal(await readCardFacetProposal(client,'card','other','id'),null);
 assert.ok(await readCardFacetProposal(client,'card','actor','id'));
 await transitionCardFacetProposal(client,'card','actor','id','proposed','accepted');
 await assert.rejects(()=>transitionCardFacetProposal(client,'card','actor','id','proposed','rejected'),{status:409});
 assert.deepEqual(events,['proposed','accepted']);
});
test('requires meaningful direction-specific fields and validates all fields',()=>{
 const development={...input,sourceFacet:'management' as const,destinationFacet:'development' as const,proposal:{objective:'Objetivo',expected_result:'Resultado esperado',acceptance_criteria:'Critérios',functional_summary:'Resumo',scope_impact:'Impacto',delivered_result:''}};
 assert.doesNotThrow(()=>validateProposal(input));
 assert.doesNotThrow(()=>validateProposal(development));
 assert.throws(()=>validateProposal({...input,proposal:development.proposal}));
 assert.throws(()=>validateProposal({...development,proposal:input.proposal}));
 for(const proposal of [{objective:'Objetivo'}, {functional_guidance:' ',objective:'Objetivo'}, {functional_guidance:'Guia',objective:'Objetivo',extra:'x'}, {functional_guidance:'Guia',objective:1}, {functional_guidance:'Guia',objective:'x'.repeat(12001)}]) assert.throws(()=>validateProposal({...input,proposal}));
 for(const proposal of [{functional_summary:'Resumo'}, {...development.proposal,functional_summary:' '}, {...development.proposal,scope_impact:'\t'}]) assert.throws(()=>validateProposal({...development,proposal}));
});
test('rejects invalid direction, payload, size and revisions',()=>{
 for(const invalid of [{...input,destinationFacet:'development'}, {...input,proposal:[]}, {...input,proposal:{x:'x'.repeat(60001)}}, {...input,proposal:{x:NaN}}, {...input,sourceRevision:-1}, {...input,sourceHash:'bad'}, {...input,requestKey:' '}]) assert.throws(()=>validateProposal(invalid as Parameters<typeof validateProposal>[0]));
});
test('migration constrains payload, direction, state and protects events',()=>{
 const sql=readFileSync(join(__dirname,'../../sql/migrations/241_card_facet_reconciliation_proposals.sql'),'utf8');
 assert.match(sql,/octet_length\(proposal::text\) <= 65536/);
 assert.match(sql,/destination_facet <> source_facet/);
 assert.match(sql,/BEFORE UPDATE OR DELETE ON card_facet_proposal_events/);
 assert.match(sql,/BEFORE UPDATE OR DELETE ON card_facet_proposals/);
 assert.match(sql,/proposal fields are immutable/);
 assert.match(sql,/state IN \('proposed', 'accepted', 'rejected', 'obsolete'\)/);
});

test('request reservation is actor scoped, idempotent and transitions with CAS',async()=>{
 const rows=new Map<string,{fingerprint:string;status:string}>();
 const client={query:async(sql:string,args:unknown[])=>{
  const key=args.slice(0,3).join(':');
  if(sql.startsWith('INSERT INTO card_facet_proposal_requests')){if(rows.has(key))return {rows:[]};const row={fingerprint:String(args[3]),status:'generating'};rows.set(key,row);return {rows:[row]}}
  if(sql.startsWith('SELECT * FROM card_facet_proposal_requests'))return {rows:rows.has(key)?[rows.get(key)]:[]};
  if(sql.startsWith('UPDATE card_facet_proposal_requests')){const row=rows.get(key);if(!row||row.status!=='generating')return {rows:[]};row.status=String(args[3]);return {rows:[row]}}
  throw Error(sql);
 }} as unknown as Pick<PoolClient,'query'>;
 const fingerprint='a'.repeat(64);
 assert.equal((await reserveFacetProposalRequest(client,'card','actor','key',fingerprint)).created,true);
 assert.equal((await reserveFacetProposalRequest(client,'card','actor','key',fingerprint)).created,false);
 await assert.rejects(()=>reserveFacetProposalRequest(client,'card','actor','key','b'.repeat(64)),{status:409});
 assert.equal((await reserveFacetProposalRequest(client,'card','other','key',fingerprint)).created,true);
 await finishFacetProposalRequest(client,'card','actor','key','proposal',null);
 await assert.rejects(()=>finishFacetProposalRequest(client,'card','actor','key',null,'erro'),{status:409});
 await finishFacetProposalRequest(client,'card','other','key',null,'erro');
});

test('rejects the source facet schema in both directions',()=>{
 assert.throws(()=>validateProposal({...input,proposal:{functional_summary:'Resumo',scope_impact:'Impacto'}}));
 assert.throws(()=>validateProposal({...input,sourceFacet:'management',destinationFacet:'development',proposal:{functional_guidance:'Guia',objective:'Objetivo'}}));
});
