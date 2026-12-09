import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { applyBatches, planBackfill, sourceHash, Source } from './card-facet-backfill';
function row(id:string, type='software-development'):Source { return {id,list_id:'list',board_id:'board',board_title:'Board',card_type_id:type,title:`title ${id}`,description:`description ${id}`,card_archived:false,list_archived:false,board_closed:false}; }
test('plan includes archived cards and closed boards, counts and stable source hash',()=>{
 const a=row('a'),b={...row('b','business-management'),card_archived:true,list_archived:true,board_closed:true};
 const p=planBackfill([b,a]); assert.equal(p.planHash,planBackfill([a,b]).planHash); assert.notEqual(p.planHash,planBackfill([a,{...b,description:'changed'}]).planHash);
 assert.equal(p.counts.cards,2); assert.equal(p.counts.cardArchived,1); assert.equal(p.counts.listArchived,1); assert.equal(p.counts.boardClosed,1); assert.equal(p.counts.byBoard.board.count,2); assert.equal(p.counts.toCreate,2); assert.deepEqual(p.items.map(x=>x.facet),['development','management']);
});
test('classifies manual, equivalent, unknown, oversized, orphan and conflicting facets',()=>{
 const a=row('a'),b=row('b'),c=row('c','other'),d={...row('d'),description:'x'.repeat(60001)},e={...row('e'),board_id:null},f=row('f');
 const p=planBackfill([a,b,c,d,e,f],[{card_id:'a',facet:'development',origin:'manual',request_key:'x',content:{}},{card_id:'b',facet:'development',origin:'migration',request_key:'facet-backfill-v1:b:development',provenance:{source_hash:sourceHash(b)},content:{description:b.description,title:b.title}},{card_id:'f',facet:'development',origin:'migration',request_key:'x',content:{}}]);
 assert.equal(p.counts.manualPreserved,1); assert.equal(p.counts.equivalent,1); assert.deepEqual(p.counts.conflicts,{unknownType:1,limit:1,orphan:1,facet:1});
});
function fake(rows:Source[], failInsert=false) {
 const facets:{card_id:string;facet:'management'|'development';origin:string;request_key:string;content:unknown;provenance:unknown}[]=[]; let snapshot=0; let rollbacks=0;
 const client={query:async(sql:string,args?:unknown[])=>{
  if(sql.startsWith('BEGIN')) snapshot=facets.length;
  if(sql==='ROLLBACK'){facets.splice(snapshot);rollbacks++}
  if(sql.includes('to_regclass')) return {rows:[{present:true}]};
  if(sql.includes('FROM cards c')) return {rows};
  if(sql.startsWith('SELECT card_id::text')) return {rows:facets};
  if(sql.startsWith('INSERT INTO card_facets')) {if(failInsert && facets.length===1) throw Error('insert failed'); facets.push({card_id:args![0] as string,facet:args![1] as 'management'|'development',content:JSON.parse(args![2] as string),origin:'migration',provenance:JSON.parse(args![3] as string),request_key:args![4] as string});}
  return {rows:[]};
 }};
 return {client:client as never,facets,rollbacks:()=>rollbacks};
}
test('applies multiple batches and repeats without new revisions',async()=>{
 const rows=[row('a'),row('b','business-management'),row('c')],db=fake(rows),hash=planBackfill(rows).planHash;
 assert.equal(await applyBatches(db.client,hash,2),3); assert.equal(db.facets.length,3); assert.equal((db.facets[0].provenance as {source_hash:string}).source_hash,sourceHash(rows[0])); assert.equal(await applyBatches(db.client,hash,2),0); assert.equal(db.facets.length,3);
});
test('stale hash and conflicts rollback before writing; failed insertion rolls back batch',async()=>{
 const rows=[row('a'),row('b')],db=fake(rows); await assert.rejects(applyBatches(db.client,'0'.repeat(64))); assert.equal(db.facets.length,0); assert.equal(db.rollbacks(),1);
 const conflict=fake([row('a','unknown')]); await assert.rejects(applyBatches(conflict.client,planBackfill([row('a','unknown')]).planHash)); assert.equal(conflict.rollbacks(),1);
 const failure=fake(rows,true); await assert.rejects(applyBatches(failure.client,planBackfill(rows).planHash)); assert.equal(failure.facets.length,0); assert.equal(failure.rollbacks(),1);
});
