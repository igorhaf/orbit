import assert from 'node:assert/strict';
import {test} from 'node:test';
import {assertDevelopmentSnapshot,developmentDemand,readCardFacets,validateFacetPatch,writeCardFacet,writeCardFacetInTransaction} from './card-facet-store';
import {Db} from '../db';
import {HttpException} from '@nestjs/common';

type Snapshot = {revision:number; content:unknown; actor_id:string; key:string; origin:string; provenance:{direction?:string}};
const hasStatus=(status:number)=>(error:unknown)=>error instanceof HttpException && error.getStatus()===status;

test('facet patch requires a structured object, revision and stable key',()=>{
 const valid={content:{objective:'Teste'},expected_revision:0,request_key:'request-1'};
 assert.equal(validateFacetPatch('development',valid).expected,0);
 for(const [facet,body] of [['other',valid],['management',{...valid,content:[]}],['management',{...valid,expected_revision:-1}],['management',{...valid,request_key:' '}],['management',{...valid,extra:true}]] as [string,Record<string,unknown>][]) assert.throws(()=>validateFacetPatch(facet,body));
});
test('unmigrated cards expose two pending empty facets',async()=>{
 const db={query:async()=>[]} as unknown as Db;
 const result=await readCardFacets(db,'card');
 assert.deepEqual(result.management,{facet:'management',revision:0,content:{},empty:true,legacy_pending:true});
 assert.equal(result.development.legacy_pending,true);
});


test('CAS and idempotent retry commit once and reject conflicting requests',async()=>{
 let revision=0, snapshot:Snapshot|null=null, inserts=0, rollbacks=0;
 const client={query:async(sql:string,args:string[]=[])=>{
  if(sql.startsWith('SELECT id FROM cards'))return {rows:[{id:'card'}]};
  if(sql==='ROLLBACK'){rollbacks++;return {rows:[]}}
  if(sql.startsWith('SELECT revision,content,actor_id'))return {rows:snapshot&&snapshot.key===args[2]?[snapshot]:[]};
  if(sql.startsWith('SELECT $1::jsonb'))return {rows:[{equal:JSON.stringify(JSON.parse(args[0]))===JSON.stringify(JSON.parse(args[1])) && JSON.stringify(JSON.parse(args[2]))===JSON.stringify(JSON.parse(args[3]))}]};
  if(sql.startsWith('SELECT revision,origin,content FROM card_facets'))return {rows:revision?[{revision,origin:snapshot?.origin,content:snapshot?.content}]:[]};
  if(sql.startsWith('INSERT INTO card_facets')){revision++;inserts++;snapshot={revision,content:JSON.parse(args[2]),actor_id:args[3],key:args[4],origin:args[5],provenance:JSON.parse(args[6])};return {rows:[{facet:args[1],revision,content:snapshot.content}]}}
  return {rows:[]};
 },release:()=>{}};
 const db={pool:{connect:async()=>client}} as unknown as Db;
 const body={content:{objective:'Teste'},expected_revision:0,request_key:'key'};
 assert.equal((await writeCardFacet(db,'card','actor','development',body)).revision,1);
 assert.equal((await writeCardFacet(db,'card','actor','development',body)).revision,1);
 await assert.rejects(()=>writeCardFacet(db,'card','actor','development',{...body,request_key:'other'}),hasStatus(409));
 await assert.rejects(()=>writeCardFacet(db,'card','actor','development',{...body,content:{objective:'changed'}}),hasStatus(409));
 await assert.rejects(()=>writeCardFacet(db,'card','other','development',body),hasStatus(409));
 assert.equal(inserts,1);assert.equal(rollbacks,3);
});


test('manual facet writes reject reconciliation metadata before acquiring a connection',async()=>{
 const queries:string[]=[];
 let connections=0;
 const db={pool:{connect:async()=>{
  connections++;
  return {query:async(sql:string)=>{queries.push(sql);return {rows:[]}},release:()=>{}};
 }}} as unknown as Db;
 const base={content:{},expected_revision:0,request_key:'key'};
 for(const facet of ['management','development']){
  const source=facet==='management'?'development':'management';
  for(const fields of [
   {reconciliation:{source_facet:source,source_revision:1,source_hash:'a'.repeat(64)}},
   {reconciliation:null},
   {reconciliation:undefined},
   {origin:'reconciliation'},
   {provenance:{proposal_id:'fake'}},
  ]){
   await assert.rejects(()=>writeCardFacet(db,'card','actor',facet,{...base,...fields}),hasStatus(400));
  }
  const inherited=Object.assign(Object.create({
   reconciliation:{source_facet:source,source_revision:1,source_hash:'a'.repeat(64)},
  }),base);
  await assert.rejects(()=>writeCardFacet(db,'card','actor',facet,inherited),hasStatus(400));
 }
 assert.equal(connections,0);
 assert.deepEqual(queries,[]);
});

test('reconciliation checks source and destination, records direction, and retries in both directions',async()=>{
 for(const target of ['management','development']){
  const source=target==='management'?'development':'management', hash='a'.repeat(64);
  let sourceRevision=2, destinationRevision=0, saved:Snapshot|null=null, writes=0;
  const client={query:async(sql:string,args:string[]=[])=>{
   if(sql.startsWith('SELECT id FROM cards'))return {rows:[{id:'card'}]};
   if(sql.startsWith('SELECT revision,content,actor_id'))return {rows:saved&&saved.key===args[2]?[saved]:[]};
   if(sql.startsWith('SELECT $1::jsonb'))return {rows:[{equal:JSON.stringify(JSON.parse(args[0]))===JSON.stringify(JSON.parse(args[1])) && JSON.stringify(JSON.parse(args[2]))===JSON.stringify(JSON.parse(args[3]))}]};
   if(sql.startsWith('SELECT revision,origin,content FROM card_facets'))return {rows:destinationRevision?[{revision:destinationRevision,origin:saved?.origin,content:saved?.content}]:[]};
   if(sql.startsWith('SELECT f.revision,r.content_hash'))return {rows:[{revision:sourceRevision,content_hash:hash}]};
   if(sql.startsWith('INSERT INTO card_facets')){writes++;destinationRevision++;saved={revision:destinationRevision,content:JSON.parse(args[2]),actor_id:args[3],key:args[4],origin:args[5],provenance:JSON.parse(args[6])};return {rows:[{facet:target,revision:destinationRevision,content:saved.content}]}}
   return {rows:[]};
  },release:()=>{}};
  const body={content:{result:'draft'},expected_revision:0,request_key:'reconcile',reconciliation:{source_facet:source,source_revision:2,source_hash:hash,provenance:{summary:'draft'}}};
  await assert.rejects(()=>writeCardFacetInTransaction(client as never,'card','actor',target,{...body,reconciliation:{...body.reconciliation,source_revision:1}}),hasStatus(409));
  await assert.rejects(()=>writeCardFacetInTransaction(client as never,'card','actor',target,{...body,reconciliation:{...body.reconciliation,source_hash:'b'.repeat(64)}}),hasStatus(409));
  assert.equal((await writeCardFacetInTransaction(client as never,'card','actor',target,body)).revision,1);
  assert.equal((saved as Snapshot|null)?.provenance.direction,`${source}_to_${target}`);
  sourceRevision=3;
  assert.equal((await writeCardFacetInTransaction(client as never,'card','actor',target,body)).revision,1);
  await assert.rejects(()=>writeCardFacetInTransaction(client as never,'card','actor',target,{...body,reconciliation:{...body.reconciliation,source_revision:3}}),hasStatus(409));
  await assert.rejects(()=>writeCardFacetInTransaction(client as never,'card','actor',target,{...body,request_key:'new'}),hasStatus(409));
  assert.equal(writes,1);
 }
});

test('reconciliation does not overwrite existing manual or migrated content',async()=>{
 for(const origin of ['manual','migration']){
  let writes=0;
  const client={query:async(sql:string)=>{
   if(sql.startsWith('SELECT id FROM cards'))return {rows:[{id:'card'}]};
   if(sql.startsWith('SELECT revision,origin,content FROM card_facets'))return {rows:[{revision:1,origin,content:{objective:'Decisão preservada'}}]};
   if(sql.startsWith('INSERT INTO card_facets'))writes++;
   return {rows:[]};
  },release:()=>{}};
  await assert.rejects(()=>writeCardFacetInTransaction(client as never,'card','actor','development',{content:{objective:'proposta'},expected_revision:1,request_key:'key',reconciliation:{source_facet:'management',source_revision:1,source_hash:'a'.repeat(64)}}),hasStatus(409));
  assert.equal(writes,0);
 }
});

test('a card removed before the lock is acquired cannot be written',async()=>{
 const queries:string[]=[];
 const client={query:async(sql:string)=>{queries.push(sql);return {rows:[]}},release:()=>{}};
 const db={pool:{connect:async()=>client}} as unknown as Db;
 await assert.rejects(()=>writeCardFacet(db,'card','actor','management',{content:{},expected_revision:0,request_key:'key'}),hasStatus(404));
 assert.deepEqual(queries,['BEGIN','SELECT id FROM cards WHERE id=$1 FOR UPDATE','ROLLBACK']);
});

test('reconciliation rejects invalid source, hash and untrusted provenance',()=>{
 const base={content:{},expected_revision:0,request_key:'key'};
 for(const reconciliation of [ {source_facet:'management',source_revision:1,source_hash:'a'.repeat(64)}, {source_facet:'development',source_revision:0,source_hash:'a'.repeat(64)}, {source_facet:'development',source_revision:1,source_hash:'bad'}, {source_facet:'development',source_revision:1,source_hash:'a'.repeat(64),provenance:{actor:'fake'}}, {source_facet:'development',source_revision:1,source_hash:'a'.repeat(64),board:'fake'} ]) assert.throws(()=>validateFacetPatch('management',{...base,reconciliation}));
});

 test('rejects non-JSON values and PostgreSQL-incompatible NUL characters before connecting', async()=>{
 const db={pool:{connect:async()=>{throw new Error('unexpected connection')}}} as unknown as Db;
 for(const body of [
  {content:{value:'a\0b'},expected_revision:0,request_key:'key'},
  {content:{value:NaN},expected_revision:0,request_key:'key'},
  {content:{value:undefined},expected_revision:0,request_key:'key'},
  {content:{},expected_revision:0,request_key:'key\0'},
  {content:{},expected_revision:0,request_key:'key',reconciliation:{source_facet:'management',source_revision:1,source_hash:'a'.repeat(64),provenance:{summary:'a\0b'}}},
 ]) await assert.rejects(()=>writeCardFacet(db,'card','actor','development',body),hasStatus(400));
 });


test('confirmed reconciliation uses the caller transaction and permits reviewed replacement',async()=>{
 const commands:string[]=[];
 const client={query:async(sql:string,args:unknown[]=[])=>{
  commands.push(sql);
  if(sql.startsWith('SELECT id FROM cards'))return {rows:[{id:'card'}]};
  if(sql.startsWith('SELECT revision,origin,content FROM card_facets'))return {rows:[{revision:1,origin:'manual',content:{objective:'old',other:'preserved'}}]};
  if(sql.startsWith('SELECT f.revision,r.content_hash'))return {rows:[{revision:2,content_hash:'a'.repeat(64)}]};
  if(sql.startsWith('INSERT INTO card_facets'))return {rows:[{facet:'development',revision:2,content:JSON.parse(String(args[2]))}]};
  return {rows:[]};
 }};
 const body={content:{objective:'new',other:'preserved'},expected_revision:1,request_key:'accepted',reconciliation:{source_facet:'management',source_revision:2,source_hash:'a'.repeat(64)}};
 const saved=await writeCardFacetInTransaction(client as never,'card','actor','development',body,{allowReplacement:true});
 assert.equal(saved.revision,2);
 assert.deepEqual(saved.content,{objective:'new',other:'preserved'});
 assert.ok(!commands.some(sql=>['BEGIN','COMMIT','ROLLBACK'].includes(sql)));
});


test('technical demand uses only the executable facet fields and keeps independent revisions',()=>{
 const facet={revision:4,content_hash:'c'.repeat(64),origin:'reconciliation',provenance:{source_revision:1},content:{
  objective:'Implementar a mudança',expected_result:'API atualizada',acceptance_criteria:'Retorna sucesso',internal_notes:'Conteúdo sem seleção técnica',
 }};
 assertDevelopmentSnapshot(facet,4);
 assert.match(developmentDemand(facet),/revisão 4/);
 assert.match(developmentDemand(facet),/Implementar a mudança/);
 assert.doesNotMatch(developmentDemand(facet),/Conteúdo sem seleção técnica/);
 assert.throws(()=>assertDevelopmentSnapshot(facet,3),hasStatus(409));
 assert.throws(()=>assertDevelopmentSnapshot({...facet,content:{objective:'Só o objetivo'}},4),hasStatus(409));
});
