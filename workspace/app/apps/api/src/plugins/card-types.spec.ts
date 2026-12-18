import assert from 'node:assert/strict';
import test from 'node:test';
import {HttpException} from '@nestjs/common';
import {MetadataScanner} from '@nestjs/core/metadata-scanner';
import {PATH_METADATA} from '@nestjs/common/constants';
import {CardTypesController,CardTypesService} from './card-types';

const board='00000000-0000-0000-0000-000000000001';

test('Workspace card-type controller exposes inherited base routes and its migration routes',()=>{
 const prototype=CardTypesController.prototype;
 const routes=new MetadataScanner().getAllMethodNames(prototype).map(name=>Reflect.getMetadata(PATH_METADATA,prototype[name as keyof CardTypesController])).filter(Boolean);
 assert.deepEqual(new Set(routes),new Set(['boards/:id/card-types','cards/:id/type','card-types/config','card-types/migration-preview','card-types/audit','card-types/migrate']));
});
const card='00000000-0000-0000-0000-000000000002';
const declarations=[
 {id:'plugin-a',name:'Plugin A',contributions:{cardTypes:[{id:'type-a',name:'Tipo A',description:'A',slots:[]}]}},
 {id:'plugin-b',name:'Plugin B',contributions:{cardTypes:[{id:'type-b',name:'Tipo B',description:'B',slots:[]}]}}
];

function fixture({root=false,grants=['cards.type.type-a.use'],enabled=['plugin-a','plugin-b'],settings=[{type_id:'type-a',scope_key:'*',enabled:true},{type_id:'type-b',scope_key:'*',enabled:true}]}:{root?:boolean;grants?:string[];enabled?:string[];settings?:{type_id:string;scope_key:string;enabled:boolean}[]}={}){
 const storedSettings=[...settings];let storedType:string|null=null;const audits:unknown[][]=[];
 const db={
  async one(sql:string,args:unknown[]=[]){
   if(sql.includes('FROM card_plugin_layouts'))return{card_type_id:storedType,plugin_ids:[]};
   if(sql.includes('FROM boards WHERE id=$1'))return args[0]===board?{id:board}:null;
   return null;
  },
  async query(sql:string,args:unknown[]=[]){
   if(sql.includes('FROM card_type_settings'))return storedSettings;
   if(sql.includes('FROM boards WHERE NOT is_inbox'))return[{id:board,title:'Quadro de exemplo'}];
   if(sql.startsWith('INSERT INTO card_type_settings')){
    const [type_id,scope_key,enabled]=args as [string,string,boolean];
    const index=storedSettings.findIndex(row=>row.type_id===type_id&&row.scope_key===scope_key);
    if(index<0)storedSettings.push({type_id,scope_key,enabled});else storedSettings[index]={type_id,scope_key,enabled};
   }
   if(sql.startsWith('DELETE FROM card_type_settings')){
    const [type_id,scope_key]=args;for(let index=storedSettings.length-1;index>=0;index--)if(storedSettings[index]?.type_id===type_id&&storedSettings[index]?.scope_key===scope_key)storedSettings.splice(index,1);
   }
   if(sql.startsWith('INSERT INTO card_plugin_layouts'))storedType=String(args[1]);
   return[];
  }
 };
 const features={async member(){},async cardBoard(){return board}};
 const registry={list(){return declarations},isEnabled(id:string){return enabled.includes(id)}};
 const access={async account(){return{id:'actor',is_root:root}},async isRoot(){return root},async isRootForAuthorization(){return root},async has(_user:string,permission:string){return root||grants.includes(permission)},async audit(...args:unknown[]){audits.push(args)}};
 const service=new CardTypesService(db as never,features as never,registry as never,access as never);
 return{service,audits,getStoredType:()=>storedType,storedSettings};
}
const forbidden=(status:number)=>(error:unknown)=>error instanceof HttpException&&error.getStatus()===status;

test('single authorized type suppresses selection and is assigned automatically',async()=>{
 const {service}=fixture();
 const types=await service.boardTypes(board,'member');
 assert.deepEqual(types.types.map(type=>type.id),['type-a']);
 assert.equal(types.configuredCount,2);
 assert.equal(types.requiresSelection,false);
 assert.equal(await service.resolveForCreate(board,'member',undefined),'type-a');
 await assert.rejects(service.resolveForCreate(board,'member','type-b'),forbidden(409));
});

test('multiple allowed types require a choice and inaccessible types cannot be selected',async()=>{
 const multiple=fixture({grants:['cards.type.type-a.use','cards.type.type-b.use']});
 assert.equal((await multiple.service.boardTypes(board,'member')).requiresSelection,true);
 await assert.rejects(multiple.service.resolveForCreate(board,'member',undefined),forbidden(400));
 const restricted=fixture({grants:['cards.type.type-a.use']});
 await assert.rejects(restricted.service.select(card,'member','type-b'),forbidden(403));
 const selected=await multiple.service.select(card,'member','type-a');
 assert.equal(selected.currentTypeId,'type-a');
 assert.equal(multiple.getStoredType(),'type-a');
});

test('ROOT alone configures instance or board card types and changes are audited',async()=>{
 const regular=fixture();
 await assert.rejects(regular.service.config('member'),forbidden(403));
 await assert.rejects(regular.service.setConfig('member',{typeId:'type-a',enabled:false}),forbidden(403));
 const root=fixture({root:true});
 await root.service.setConfig('root',{typeId:'type-a',boardId:board,enabled:false});
 assert.equal(root.storedSettings.find(row=>row.type_id==='type-a'&&row.scope_key===board)?.enabled,false);
 assert.deepEqual(root.audits.map(entry=>entry[1]),['card_type.settings.updated']);
});

test('disabled plugins and disabled global types are absent from available type choices',async()=>{
 const disabled=fixture({enabled:['plugin-a'],settings:[{type_id:'type-a',scope_key:'*',enabled:false},{type_id:'type-b',scope_key:'*',enabled:true}]});
 const result=await disabled.service.boardTypes(board,'member');
 assert.deepEqual(result.types,[]);
 assert.equal(result.requiresSelection,false);
 assert.equal(result.configuredCount,0);
});

test('legacy card migration does not infer card types from lexical signals',async()=>{
 const migrationCards=[
  {id:'00000000-0000-0000-0000-000000000011',title:'Atualizar integração da API',description:'',revision:1,card_type_id:null,board_id:board,board_title:'Projeto A',environment_id:'env-1',environment_name:'Adope',is_inbox:false,is_collection:false},
  {id:'00000000-0000-0000-0000-000000000012',title:'Consulta do paciente',description:'',revision:1,card_type_id:null,board_id:'00000000-0000-0000-0000-000000000003',board_title:'Inbox',environment_id:null,environment_name:null,is_inbox:true,is_collection:false},
  {id:'00000000-0000-0000-0000-000000000013',title:'Plugin para prontuário do paciente',description:'',revision:1,card_type_id:null,board_id:'00000000-0000-0000-0000-000000000004',board_title:'Quadro misto',environment_id:'env-2',environment_name:'Gastro',is_inbox:false,is_collection:false},
  {id:'00000000-0000-0000-0000-000000000014',title:'Demanda sem descrição útil',description:'',revision:1,card_type_id:null,board_id:'00000000-0000-0000-0000-000000000005',board_title:'Sem vínculo',environment_id:null,environment_name:null,is_inbox:false,is_collection:false},
  {id:'00000000-0000-0000-0000-000000000015',title:'Já classificado',description:'',revision:2,card_type_id:'software-development',board_id:board,board_title:'Projeto A',environment_id:'env-1',environment_name:'Adope',is_inbox:false,is_collection:false}
 ];
 let queryText='';
 const db={async query(sql:string){if(sql.includes('card_type_audit_events'))return [];queryText=sql;return migrationCards},async one(){return{id:board}}};
 const access={async isRootForAuthorization(){return true}};
 const service=new CardTypesService(db as never,{} as never,{list(){return []}} as never,access as never);
 const preview=await service.migrationPreview('root');
 assert.match(queryText,/NOT EXISTS\(SELECT 1 FROM vault_items/);
 assert.equal(preview.total,5);
 assert.equal(preview.toClassify,0);
 assert.equal(preview.unresolved,4);
 assert.equal(preview.alreadyClassified,1);
 assert.equal(preview.byType.development,0);
 assert.equal(preview.byType.business,0);
 assert.deepEqual(preview.sample.map(row=>row.state),['uncertain','uncertain','uncertain','uncertain','preserved']);
});

test('legacy card migration preview can be scoped to one board and is ROOT-only',async()=>{
 const queries:string[]=[];
 const db={async query(sql:string){queries.push(sql);return []},async one(){return{id:board}}};
 const regular=new CardTypesService(db as never,{} as never,{} as never,{async isRootForAuthorization(){return false}} as never);
 await assert.rejects(regular.migrationPreview('member'),forbidden(403));
 const root=new CardTypesService(db as never,{} as never,{list(){return []}} as never,{async isRootForAuthorization(){return true}} as never);
 const preview=await root.migrationPreview('root',board);
 assert.equal(preview.scope,'board');
 assert.equal(preview.boardId,board);
 assert.equal(preview.total,0);
});

test('ROOT can explicitly classify an ambiguous or archived card without changing its content revision',async()=>{
 const id='00000000-0000-0000-0000-000000000021';let type:string|null=null;const writes:string[]=[];const events:unknown[][]=[];
 const row={id,title:'aaaa',description:'',revision:4,card_type_id:null,board_id:board,board_title:'Muda',environment_id:'environment',environment_name:'Muda',is_inbox:false,is_collection:false};
 const db={
  async query(sql:string){if(sql.includes('FROM cards c JOIN lists'))return[{...row,card_type_id:type}];return[]},
  pool:{async connect(){return{async query(sql:string,args:unknown[]=[]){writes.push(sql);if(sql.startsWith('SELECT c.id,c.title'))return{rows:[{...row,card_type_id:type}]};if(sql.startsWith('INSERT INTO card_plugin_layouts')){type=String(args[1]);return{rows:[],rowCount:1}}if(sql.startsWith('INSERT INTO card_type_audit_events'))events.push(args);return{rows:[],rowCount:0}},release(){}}}}
 };
 const registry={list(){return[{id:'software',contributions:{cardTypes:[{id:'software-development',name:'Desenvolvimento'}]}},{id:'business',contributions:{cardTypes:[{id:'business-management',name:'Negócio'}]}}]},isEnabled(){return true}};
 const access={async isRootForAuthorization(){return true},async audit(){}};
 const service=new CardTypesService(db as never,{} as never,registry as never,access as never);
 const preview=await service.migrationPreview('root');assert.equal(preview.unresolved,1);
 const result=await service.applyMigration('root',preview.previewHash,undefined,{[id]:'software-development'});
 assert.equal(result.updated,1);assert.equal(type,'software-development');assert.equal(result.unresolved,0);
 assert.ok(writes.every(sql=>!sql.includes('UPDATE cards')));
 assert.ok(writes.findIndex(sql=>sql.includes('INSERT INTO card_type_audit_events'))>writes.findIndex(sql=>sql.startsWith('INSERT INTO card_plugin_layouts')));assert.ok(writes.findIndex(sql=>sql.includes('INSERT INTO card_type_audit_events'))<writes.indexOf('COMMIT'));
 assert.equal(events[0][4],'software-development');
 const next=await service.migrationPreview('root');const before=writes.filter(sql=>sql.startsWith('INSERT INTO card_plugin_layouts')).length;
 const confirmed=await service.applyMigration('root',next.previewHash,undefined,{[id]:'software-development'});
 assert.equal(confirmed.updated,0);assert.equal(events.length,2);assert.equal(events[1][4],'software-development');assert.equal(writes.filter(sql=>sql.startsWith('INSERT INTO card_plugin_layouts')).length,before);
});

test('legacy card migration preview pages through every card without changing the whole-acervo fingerprint',async()=>{
 const cards=Array.from({length:405},(_,index)=>({id:`00000000-0000-0000-0000-${String(index+1).padStart(12,'0')}`,title:`Implementar demanda ${index+1}`,description:'',revision:1,card_type_id:null,board_id:board,board_title:'Projeto',board_description:'Requisitos do produto',environment_id:'env-1',environment_name:'Projeto',is_inbox:false,is_collection:false}));
 const db={async query(sql:string){return sql.includes('card_type_audit_events')?[]:cards},async one(){return{id:board}}};
 const access={async isRootForAuthorization(){return true}};
 const service=new CardTypesService(db as never,{} as never,{list(){return []}} as never,access as never);
 const first=await service.migrationPreview('root');
 const second=await service.migrationPreview('root',undefined,'200');
 const third=await service.migrationPreview('root',undefined,'400');
 assert.equal(first.sample.length,200);assert.equal(second.sample.length,200);assert.equal(third.sample.length,5);
 assert.equal(first.sampleOffset,0);assert.equal(second.sampleOffset,200);assert.equal(third.sampleOffset,400);
 assert.equal(first.sampleTruncated,true);assert.equal(second.sampleTruncated,true);assert.equal(third.sampleTruncated,false);
 assert.equal(first.previewHash,second.previewHash);assert.equal(second.previewHash,third.previewHash);
 assert.equal(new Set([...first.sample,...second.sample,...third.sample].map(item=>item.id)).size,405);
 await assert.rejects(service.migrationPreview('root',undefined,['200']));
});

test('semantic audit is ROOT-only, bounded, read-only and validates gateway output and freshness',async()=>{
 const rows=Array.from({length:21},(_,i)=>({id:`00000000-0000-0000-0000-${String(i+1).padStart(12,'0')}`,title:`Cartão ${i}`,description:'dados',revision:1,card_type_id:i===0?'business-management':null,board_id:board,board_title:'Projeto',board_description:'Requisitos do produto',environment_id:'projeto',environment_name:'Projeto',is_inbox:false,is_collection:false}));
 let root=true,calls=0,mode='valid';const writes:string[]=[];const events:Array<Record<string,unknown>>=[];
 const operations:string[]=[];
 const db={async one(){return{id:board}},async query(sql:string){if(sql.includes('FROM card_type_audit_events'))return events.slice().reverse().filter((event,index,all)=>all.findIndex(other=>other.card_id===event.card_id)===index);return rows.map(row=>({...row}))},pool:{async connect(){const pending:Array<Record<string,unknown>>=[];return{async query(sql:string,args:unknown[]=[]){operations.push(sql);if(sql.startsWith('SELECT id FROM boards'))return{rows:[{id:board}]};if(sql.includes('FROM card_type_audit_events'))return{rows:events.slice().reverse().filter((event,index,all)=>all.findIndex(other=>other.card_id===event.card_id)===index)};if(sql.startsWith('SELECT c.id,c.title'))return{rows:rows.map(row=>({...row}))};if(sql.startsWith('INSERT INTO card_type_audit_events')){writes.push(sql);const [card_id,card_revision,board_id,context_hash,current_type_id,status,suggested_type_id,reason]=args;pending.push({card_id,card_revision,board_id,context_hash,current_type_id,status,suggested_type_id,reason,event:'audited'})}if(sql==='COMMIT')events.push(...pending);return{rows:[]}},release(){}}}}};
 const service=new CardTypesService(db as never,{} as never,{list(){return []}} as never,{async isRootForAuthorization(){return root}} as never);
 (service as unknown as {auditGateway:(payload:Record<string,unknown>)=>Promise<unknown>}).auditGateway=async payload=>{calls++;const cards=payload.cards as Array<{id:string}>;assert.ok(cards.length<=20);assert.equal(payload.environmentId,'projeto');assert.equal(payload.boardDescription,'Requisitos do produto');if(mode==='failure')throw new Error('secret');if(mode==='stale')rows[0].revision++;if(mode==='board-stale')rows[0].board_description='Mudou durante a auditoria';return {classifications:cards.map(c=>({id:mode==='invalid'?cards[0].id:c.id,status:c.id===rows[0].id?'mismatch':'uncertain',suggestedTypeId:c.id===rows[0].id?'software-development':null,reason:'Revisão'}))}};
 const preview=await service.migrationPreview('root',board);const body={boardId:board,previewHash:preview.previewHash,offset:0};
 root=false;await assert.rejects(service.auditTypes('member',body),forbidden(403));root=true;
 for(const offset of [-1,1.5,Number.MAX_SAFE_INTEGER+1,'1'])await assert.rejects(service.auditTypes('root',{...body,offset}),forbidden(400));
 for(const limit of [0,21,1.5,'5',null])await assert.rejects(service.auditTypes('root',{...body,limit}),forbidden(400));
 await assert.rejects(service.auditTypes('root',{...body,previewHash:'0'.repeat(64)}),forbidden(409));
 const result=await service.auditTypes('root',body);assert.equal(result.classifications.length,20);assert.equal(writes.length,20);assert.ok(writes.every(sql=>sql.startsWith('INSERT INTO card_type_audit_events')));assert.ok(operations.findIndex(sql=>sql.includes('boards WHERE id=$1 FOR UPDATE'))<operations.findIndex(sql=>sql.includes('FOR UPDATE OF c')));assert.ok(operations.findIndex(sql=>sql.includes('FOR UPDATE OF c'))<operations.findIndex(sql=>sql.startsWith('INSERT INTO card_type_audit_events')));body.previewHash=(await service.migrationPreview('root',board)).previewHash;await service.auditTypes('root',body);assert.equal(calls,1);
 const partial=await service.auditTypes('root',{...body,offset:3,limit:5});assert.deepEqual(partial.classifications.map(entry=>entry.id),rows.slice(3,8).map(row=>row.id));assert.equal(calls,1);
 const overlap=await service.auditTypes('root',{...body,offset:18,limit:3});assert.deepEqual(overlap.classifications.map(entry=>entry.id),rows.slice(18,21).map(row=>row.id));assert.equal(calls,2);
 body.previewHash=(await service.migrationPreview('root',board)).previewHash;rows[0].revision++;const revised=await service.migrationPreview('root',board);await service.auditTypes('root',{...body,previewHash:revised.previewHash});assert.equal(calls,3);rows[0].revision--;events.length=0;body.previewHash=(await service.migrationPreview('root',board)).previewHash;
 const last=await service.auditTypes('root',{...body,offset:20});assert.deepEqual(last.classifications.map(entry=>entry.id),[rows[20].id]);body.previewHash=(await service.migrationPreview('root',board)).previewHash;
 mode='invalid';await assert.rejects(service.auditTypes('root',body),forbidden(502));
 mode='failure';await assert.rejects(service.auditTypes('root',body),error=>forbidden(503)(error)&&!String(error).includes('secret'));
 rows[0].board_description='Alterado';await assert.rejects(service.auditTypes('root',body),forbidden(409));rows[0].board_description='Requisitos do produto';
 rows[0].board_description='x'.repeat(4001);const oversized=await service.migrationPreview('root',board);await assert.rejects(service.auditTypes('root',{...body,previewHash:oversized.previewHash}),forbidden(409));rows[0].board_description='Requisitos do produto';
 const beforeConflict=events.length;mode='board-stale';await assert.rejects(service.auditTypes('root',body),forbidden(409));assert.equal(events.length,beforeConflict);assert.equal(operations.at(-1),'ROLLBACK');rows[0].board_description='Requisitos do produto';
 mode='stale';await assert.rejects(service.auditTypes('root',body),forbidden(409));assert.equal(calls,8);
});

test('migration preview counts semantic events and invalidates its fingerprint',async()=>{
 const {createHash}=await import('node:crypto');const statuses=['consistent','resolved','mismatch','mixed','uncertain','consistent','consistent','consistent'];
 const rows=statuses.map((_,i)=>({id:`00000000-0000-0000-0000-${String(i+1).padStart(12,'0')}`,title:`Card ${i}`,description:'',revision:1,card_type_id:'software-development',board_id:board,board_title:'Projeto',board_description:'',environment_id:'projeto',environment_name:'Projeto',is_inbox:false,is_collection:false}));
 const hash=createHash('sha256').update(JSON.stringify(['projeto','Projeto',''])).digest('hex');
 const events=statuses.map((status,i)=>({id:String(i+1),card_id:rows[i].id,card_revision:1,board_id:board,context_hash:hash,current_type_id:'software-development',event:status==='resolved'?'resolved':'audited',status,suggested_type_id:status==='mismatch'?'business-management':status==='resolved'?'software-development':null,reason:'Revisão'}));
 events[5].card_revision=2;events[6].current_type_id='business-management';events[7].context_hash='old';
 const db={async one(){return{id:board}},async query(sql:string){return sql.includes('card_type_audit_events')?events:rows}};
 const registry={list(){return [{id:'types',contributions:{cardTypes:[{id:'business-management'},{id:'software-development'}]}}]},isEnabled(){return true}};
 const service=new CardTypesService(db as never,{} as never,registry as never,{async isRootForAuthorization(){return true}} as never);
 const preview=await service.migrationPreview('root',board);assert.deepEqual(preview.semantic,{consistent:1,resolved:1,mismatch:1,mixed:1,uncertain:1,stale:3,unaudited:0});assert.equal(preview.unresolved,6);assert.equal(preview.alreadyClassified,8);assert.equal(preview.sample[2].semantic.suggestedTypeId,'business-management');assert.equal(rows[2].card_type_id,'software-development');events[0].reason='Atualizado';assert.notEqual((await service.migrationPreview('root',board)).previewHash,preview.previewHash);
});
