import assert from 'node:assert/strict';
import test from 'node:test';
import {HttpException} from '@nestjs/common';
import {CardTypesService} from './card-types';

const board='00000000-0000-0000-0000-000000000001';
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

test('legacy card migration previews classify deterministic cards and leave mixed or uncertain cards untouched',async()=>{
 const migrationCards=[
  {id:'00000000-0000-0000-0000-000000000011',title:'Atualizar integração da API',description:'',revision:1,card_type_id:null,board_id:board,board_title:'Projeto A',environment_id:'env-1',environment_name:'Adope',is_inbox:false,is_collection:false},
  {id:'00000000-0000-0000-0000-000000000012',title:'Consulta do paciente',description:'',revision:1,card_type_id:null,board_id:'00000000-0000-0000-0000-000000000003',board_title:'Inbox',environment_id:null,environment_name:null,is_inbox:true,is_collection:false},
  {id:'00000000-0000-0000-0000-000000000013',title:'Plugin para prontuário do paciente',description:'',revision:1,card_type_id:null,board_id:'00000000-0000-0000-0000-000000000004',board_title:'Quadro misto',environment_id:'env-2',environment_name:'Gastro',is_inbox:false,is_collection:false},
  {id:'00000000-0000-0000-0000-000000000014',title:'Demanda sem descrição útil',description:'',revision:1,card_type_id:null,board_id:'00000000-0000-0000-0000-000000000005',board_title:'Sem vínculo',environment_id:null,environment_name:null,is_inbox:false,is_collection:false},
  {id:'00000000-0000-0000-0000-000000000015',title:'Já classificado',description:'',revision:2,card_type_id:'software-development',board_id:board,board_title:'Projeto A',environment_id:'env-1',environment_name:'Adope',is_inbox:false,is_collection:false}
 ];
 let queryText='';
 const db={async query(sql:string){queryText=sql;return migrationCards},async one(){return{id:board}}};
 const access={async isRootForAuthorization(){return true}};
 const service=new CardTypesService(db as never,{} as never,{} as never,access as never);
 const preview=await service.migrationPreview('root');
 assert.match(queryText,/NOT EXISTS\(SELECT 1 FROM vault_items/);
 assert.equal(preview.total,5);
 assert.equal(preview.toClassify,2);
 assert.equal(preview.unresolved,2);
 assert.equal(preview.alreadyClassified,1);
 assert.equal(preview.byType.development,1);
 assert.equal(preview.byType.business,1);
 assert.deepEqual(preview.sample.map(row=>row.state),['classified','classified','mixed','uncertain','preserved']);
});

test('legacy card migration preview can be scoped to one board and is ROOT-only',async()=>{
 const queries:string[]=[];
 const db={async query(sql:string){queries.push(sql);return []},async one(){return{id:board}}};
 const regular=new CardTypesService(db as never,{} as never,{} as never,{async isRootForAuthorization(){return false}} as never);
 await assert.rejects(regular.migrationPreview('member'),forbidden(403));
 const root=new CardTypesService(db as never,{} as never,{} as never,{async isRootForAuthorization(){return true}} as never);
 const preview=await root.migrationPreview('root',board);
 assert.equal(preview.scope,'board');
 assert.equal(preview.boardId,board);
 assert.equal(preview.total,0);
});

test('ROOT can explicitly classify an ambiguous or archived card without changing its content revision',async()=>{
 const id='00000000-0000-0000-0000-000000000021';let type:string|null=null;const writes:string[]=[];
 const row={id,title:'aaaa',description:'',revision:4,card_type_id:null,board_id:board,board_title:'Muda',environment_id:'environment',environment_name:'Muda',is_inbox:false,is_collection:false};
 const db={
  async query(sql:string){if(sql.includes('FROM cards c JOIN lists'))return[{...row,card_type_id:type}];return[]},
  pool:{async connect(){return{async query(sql:string,args:unknown[]=[]){writes.push(sql);if(sql.startsWith('SELECT c.id,c.title'))return{rows:[{...row,card_type_id:type}]};if(sql.startsWith('INSERT INTO card_plugin_layouts')){type=String(args[1]);return{rows:[],rowCount:1}}return{rows:[],rowCount:0}},release(){}}}}
 };
 const registry={list(){return[{id:'software',contributions:{cardTypes:[{id:'software-development',name:'Desenvolvimento'}]}},{id:'business',contributions:{cardTypes:[{id:'business-management',name:'Negócio'}]}}]},isEnabled(){return true}};
 const access={async isRootForAuthorization(){return true},async audit(){}};
 const service=new CardTypesService(db as never,{} as never,registry as never,access as never);
 const preview=await service.migrationPreview('root');assert.equal(preview.unresolved,1);
 const result=await service.applyMigration('root',preview.previewHash,undefined,{[id]:'software-development'});
 assert.equal(result.updated,1);assert.equal(type,'software-development');assert.equal(result.unresolved,0);
 assert.ok(writes.every(sql=>!sql.includes('UPDATE cards')));
});

test('legacy card migration preview pages through every card without changing the whole-acervo fingerprint',async()=>{
 const cards=Array.from({length:405},(_,index)=>({id:`00000000-0000-0000-0000-${String(index+1).padStart(12,'0')}`,title:`Implementar demanda ${index+1}`,description:'',revision:1,card_type_id:null,board_id:board,board_title:'Projeto',environment_id:'env-1',environment_name:'Projeto',is_inbox:false,is_collection:false}));
 const db={async query(){return cards},async one(){return{id:board}}};
 const access={async isRootForAuthorization(){return true}};
 const service=new CardTypesService(db as never,{} as never,{} as never,access as never);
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
