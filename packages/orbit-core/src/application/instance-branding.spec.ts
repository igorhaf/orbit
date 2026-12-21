import test from 'node:test';
import assert from 'node:assert/strict';
import {InstanceBrandingService} from './instance-branding';
import type {InstanceBranding} from '../domain/instance-branding';
import {instanceBrandingStore} from '../infrastructure/instance-branding-store';
import type {DatabasePort} from '../database-port';

const defaults:InstanceBranding={app_name:'Produto',icon_kind:'orbit',custom_icon_data:null,login_tagline:'Título',login_description:'Descrição',login_benefits:['Benefício']};
test('instance branding preserves defaults, ROOT authorization, validation and persisted fields',async()=>{
  let saved:InstanceBranding|null=null;
  let writes=0;
  const store={read:async()=>saved,isRoot:async(actor:string)=>actor==='root',save:async(value:InstanceBranding)=>{saved=value;writes++}};
  const service=new InstanceBrandingService(store,defaults);
  assert.deepEqual(await service.read(),defaults);
  assert.deepEqual(await service.update('other',{}),{ok:false,status:403,message:'Somente o usuário ROOT pode alterar a identidade da aplicação.'});
  assert.equal((await service.update('root',{...defaults,icon_kind:'custom',custom_icon_data:'invalid'})).ok,false);
  assert.equal(writes,0);
  const result=await service.update('root',{...defaults,app_name:' Novo ',login_benefits:[' A '],custom_icon_data:'ignored'});
  assert.deepEqual(result,{ok:true,value:{...defaults,app_name:'Novo',login_benefits:['A']}});
  assert.equal(writes,1);
});

test('instance branding SQL adapter persists customized login and preserves the ROOT query',async()=>{
  const calls:Array<{sql:string;parameters?:unknown[]}>=[];
  const db={one:async(sql:string,parameters?:unknown[])=>{calls.push({sql,parameters});return sql.includes('is_root')?{is_root:true}:defaults},query:async(sql:string,parameters?:unknown[])=>{calls.push({sql,parameters});return []}} as Pick<DatabasePort,'one'|'query'>;
  const store=instanceBrandingStore(db);
  assert.equal(await store.isRoot('root'),true);
  await store.save(defaults);
  assert.deepEqual(await store.read(),defaults);
  assert.deepEqual(calls[0].parameters,['root']);
  assert.match(calls[1].sql,/login_content_customized=true/);
  assert.deepEqual(calls[1].parameters,['Produto','orbit',null,'Título','Descrição','["Benefício"]']);
});
