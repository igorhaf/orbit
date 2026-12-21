import {HttpException} from '@nestjs/common';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PluginRegistry} from '../execution/registries';
import {CardLayoutsService} from './card-layouts';
import {aiPlugin} from './ai/ai.plugin';
import {softwareDevelopmentPlugin} from './software-development/software-development.plugin';
import {cardsPlugin} from './cards.plugin';
import {CodexAiService} from './ai/codex-provider';
import {isAiRoute} from './ai/routes';
import {defineCardLayout,definePlugin} from './sdk';
const samplePlugin={id:'sample',name:'Sample',version:'1.0.0',dependencies:['workspaces']};
import {workspacesPlugin} from '../workspaces/workspaces.plugin';
import {alexaOrbitPluginDefinition} from '../alexa-orbit/alexa-orbit.plugin';

test('dependency selection, suspension and reactivation preserve independent configured state',()=>{
 const registry=new PluginRegistry('dev');registry.register(definePlugin(cardsPlugin));registry.register(definePlugin(aiPlugin));registry.register(definePlugin(softwareDevelopmentPlugin));
 assert.deepEqual(registry.selection(['software-development']),['cards','software-development']);
 registry.setEnabled('ai',false);assert.equal(registry.isEnabled('software-development'),true);
 assert.equal(registry.catalog().find(plugin=>plugin.id==='software-development')?.configuredEnabled,true);
 assert.deepEqual(registry.selection(['software-development']),['cards','software-development']);
 registry.setEnabled('ai',true);assert.equal(registry.isEnabled('software-development'),true);
 registry.setEnabled('software-development',false);assert.equal(registry.isEnabled('ai'),true);
});
test('hidden plugins are removed from instance contributions while their routes remain guarded',()=>{
 const previous=process.env.ORBIT_HIDDEN_PLUGINS;process.env.ORBIT_HIDDEN_PLUGINS='cards,ai,software-development,alexa-orbit';
 try{const registry=new PluginRegistry();registry.register(cardsPlugin);registry.register(aiPlugin);registry.register(softwareDevelopmentPlugin);registry.register(alexaOrbitPluginDefinition);assert.deepEqual(registry.list().map(plugin=>plugin.id),[]);assert.deepEqual(registry.catalog(),[]);for(const id of ['cards','ai','software-development','alexa-orbit'])assert.equal(registry.isEnabled(id),false);assert.equal(registry.routePlugin('/ai/models'),'ai');assert.equal(registry.routePlugin('/codex/queues'),'ai');assert.equal(registry.routePlugin('/plugins/alexa-orbit/configuration'),'alexa-orbit');assert.equal(registry.routePlugin('/integrations/alexa/orbit'),'alexa-orbit')}
 finally{if(previous===undefined)delete process.env.ORBIT_HIDDEN_PLUGINS;else process.env.ORBIT_HIDDEN_PLUGINS=previous}
});
test('missing dependencies and cycles cannot execute; registering the missing dependency repairs availability',()=>{
 const registry=new PluginRegistry('dev');registry.register({...softwareDevelopmentPlugin,dependencies:['ai']});assert.equal(registry.isEnabled('software-development'),false);assert.throws(()=>registry.selection(['software-development']));
 registry.register(aiPlugin);assert.equal(registry.isEnabled('software-development'),true);
 const cycle=new PluginRegistry();cycle.register({id:'a',name:'A',version:'1.0.0',dependencies:['b']});assert.throws(()=>cycle.register({id:'b',name:'B',version:'1.0.0',dependencies:['a']}),/circular/);assert.equal(cycle.isEnabled('a'),false);
 assert.throws(()=>definePlugin({id:'self',name:'Self',version:'1.0.0',dependencies:['self']}),/si mesmo/);
});
test('code-development plugins are absent from product catalogs and remain visible in engineering runtimes',()=>{
 const product=new PluginRegistry('rumo');product.register(cardsPlugin);product.register(aiPlugin);product.register(softwareDevelopmentPlugin);
 assert.equal(product.catalog().some(plugin=>plugin.id==='software-development'),false);
 assert.equal(product.isInstalled('software-development'),false);
 assert.equal(product.isEnabled('software-development'),false);
 assert.throws(()=>product.setEnabled('software-development',true),/Plugins de desenvolvimento de código por IA só podem ser ativados no Forge e no Workspace/);
 assert.equal(product.isEnabled('software-development'),false);
 const engineering=new PluginRegistry('prod');engineering.register(cardsPlugin);engineering.register(aiPlugin);engineering.register(softwareDevelopmentPlugin);
 assert.equal(engineering.catalog().some(plugin=>plugin.id==='software-development'),true);
 assert.equal(engineering.isInstalled('software-development'),true);
});
test('assistive-only runtimes reject domain plugins with transitive code-development dependencies',()=>{
 const product=new PluginRegistry('rumo');
 product.register({id:'codex-ide',name:'Codex IDE',version:'1.0.0'});
 product.register({id:'internal-tooling',name:'Internal tooling',version:'1.0.0',dependencies:['codex-ide']});
 product.register({id:'domain-reporting',name:'Domain reporting',version:'1.0.0',dependencies:['internal-tooling']});
 assert.throws(()=>product.setInstalled('domain-reporting',true),/Plugins de desenvolvimento de código por IA só podem ser ativados no Forge e no Workspace/);
 assert.throws(()=>product.setEnabled('domain-reporting',true),/Plugins de desenvolvimento de código por IA só podem ser ativados no Forge e no Workspace/);
 assert.equal(product.isEnabled('domain-reporting'),false);
 const engineering=new PluginRegistry('dev');
 engineering.register({id:'codex-ide',name:'Codex IDE',version:'1.0.0'});
 engineering.register({id:'internal-tooling',name:'Internal tooling',version:'1.0.0',dependencies:['codex-ide']});
 engineering.register({id:'domain-reporting',name:'Domain reporting',version:'1.0.0',dependencies:['internal-tooling']});
 assert.doesNotThrow(()=>engineering.setInstalled('domain-reporting',true));
 assert.doesNotThrow(()=>engineering.setEnabled('domain-reporting',true));
 assert.equal(engineering.isEnabled('domain-reporting'),true);
});
test('an unavailable optional external provider does not suspend the sample domain plugin',()=>{
 const registry=new PluginRegistry();
 registry.register(workspacesPlugin);registry.register(samplePlugin);
 registry.register({id:'google',name:'Google core',version:'1.0.0'});
 registry.register({id:'google-drive',name:'Google Drive',version:'1.0.0',dependencies:['google']});
 registry.setEnabled('google',false);
 assert.equal(registry.isEnabled('sample'),true);
 assert.equal(registry.catalog().find(plugin=>plugin.id==='sample')?.status,'active');
 assert.equal(registry.catalog().find(plugin=>plugin.id==='google-drive')?.status,'blocked');
});
test('layout fields are plugin owned, reject unknown fields and retain data when layout is removed',async()=>{
 const registry=new PluginRegistry();registry.register({id:'notes',name:'Notes',version:'1.0.0',contributions:{cardLayouts:[defineCardLayout({id:'notes.card',name:'Notes',slots:[],fields:[{key:'requirements',label:'Requirements',type:'textarea',maxLength:20}]})]}});
 let selected:string[]=[];let data:Record<string,Record<string,string>>={};
 const db={one:async(sql:string)=>sql.includes('vault_items')?null:{plugin_ids:selected,data},query:async(sql:string,args:unknown[])=>{if(sql.startsWith('INSERT'))selected=args[1] as string[];if(sql.startsWith('UPDATE'))data={...data,[String(args[1])]:{...data[String(args[1])],...JSON.parse(String(args[2]))}};return []}};
 const layouts=new CardLayoutsService(db as never,{cardBoard:async()=> 'board',access:{boardPermission:async()=>true}} as never,registry);
 assert.deepEqual((await layouts.get('card','user')).selected,[]);
 await layouts.set('card','user',{plugins:['notes']});await layouts.fields('card','user','notes',{requirements:'Preserve layout'});
 await assert.rejects(()=>layouts.fields('card','user','notes',{invented:'x'}));await assert.rejects(()=>layouts.fields('card','user','notes',{requirements:'x'.repeat(21)}));
 await layouts.set('card','user',{plugins:[]});assert.equal((await layouts.get('card','user')).data.notes.requirements,'Preserve layout');
 await assert.rejects(()=>layouts.fields('card','user','notes',{requirements:'hidden'}));
 await layouts.set('card','user',{plugins:['notes']});assert.equal((await layouts.get('card','user')).data.notes.requirements,'Preserve layout');
 await assert.rejects(()=>layouts.set('card','user',{plugins:['notes'],invented:true}));
});
test('disabling AI prevents provider process launch while core project routes remain available',async()=>{
 const provider=new CodexAiService();provider.setAvailability(()=>false);await assert.rejects(()=>provider.complete('Never spawn'),/desativado/);
 const registry=new PluginRegistry();registry.register(aiPlugin);assert.equal(registry.routePlugin('/codex/queues'),'ai');assert.equal(registry.routePlugin('/tools/diagnostics'),'ai');assert.equal(registry.routePlugin('/ai/projects'),undefined);assert.equal(registry.routePlugin('/ai/schedule'),undefined);registry.setEnabled('ai',false);assert.equal(registry.isEnabled('ai'),false);assert.equal(registry.routePlugin('/codex/queues'),'ai');
 for(const route of ['/ai/models','/ai/settings','/cards/x/ai','/cards/x/comments/ai','/cards/x/prompt-runs','/cards/x/prompt-settings','/comments/x/execute','/codex/queue'])assert.equal(isAiRoute(route),true,route);
 for(const route of ['/ai/projects','/ai/projects/x','/ai/projects/directories','/ai/execution-projects','/cards/x/plugins','/cards/x/comments','/boards'])assert.equal(isAiRoute(route),false,route);
});

test('catalogue explains transitive suspension and leaves explicitly disabled dependents off',()=>{
 const registry=new PluginRegistry();registry.register({id:'base',name:'Base',version:'1.0.0'});registry.register({id:'service',name:'Service',version:'1.0.0',dependencies:['base']});registry.register({id:'layout',name:'Layout',version:'1.0.0',dependencies:['service']});registry.register({id:'missing',name:'Missing',version:'1.0.0',dependencies:['uninstalled']});
 assert.deepEqual(registry.dependents('base'),['service','layout']);registry.setEnabled('base',false);
 let catalogue=registry.catalog();assert.equal(catalogue.find(p=>p.id==='base')?.status,'disabled');assert.equal(catalogue.find(p=>p.id==='layout')?.status,'blocked');assert.deepEqual(catalogue.find(p=>p.id==='layout')?.blockedBy,['base']);assert.deepEqual(catalogue.find(p=>p.id==='missing')?.blockedBy,['uninstalled']);
 registry.setEnabled('service',false);registry.setEnabled('base',true);catalogue=registry.catalog();assert.equal(catalogue.find(p=>p.id==='service')?.status,'disabled');assert.equal(catalogue.find(p=>p.id==='layout')?.status,'blocked');assert.deepEqual(catalogue.find(p=>p.id==='layout')?.blockedBy,['service']);registry.setEnabled('service',true);assert.equal(registry.catalog().find(p=>p.id==='layout')?.status,'active');
});

test('development classification labels context, denies execution and retains the classification',async()=>{
 const registry=new PluginRegistry('dev');registry.register(cardsPlugin);registry.register(aiPlugin);registry.register(softwareDevelopmentPlugin);
 let data={ 'software-development':{role:'context'} };
 const db={one:async(sql:string)=>sql.includes('vault_items')||sql.includes('SELECT 1 FROM card_ai_runs')?null:{card_type_id:'software-development',plugin_ids:['software-development','ai'],data},query:async(sql:string,args:unknown[])=>{if(sql.startsWith('UPDATE'))data={'software-development':{...data['software-development'],...JSON.parse(String(args[2]))}};return []}};
 const layouts=new CardLayoutsService(db as never,{cardBoard:async()=> 'board',access:{boardPermission:async()=>true}} as never,registry);
 const context=await layouts.get('card','user');assert.equal(context.badges[0].label,'Contexto');assert.equal(context.executionBlocked,true);assert.equal(context.slots.includes('ai.execution'),false);
 const child=layouts.childData(data);assert.equal(child['software-development'].role,'executable');assert.equal(data['software-development'].role,'context');
 await assert.rejects(()=>layouts.assertExecutionAllowed('card','user'),/Contexto/);
 await assert.rejects(()=>layouts.fields('card','user','software-development',{role:'invented'}));
 await layouts.fields('card','user','software-development',{role:'executable'});
 assert.equal((await layouts.get('card','user')).badges[0].label,'Executável');await layouts.assertExecutionAllowed('card','user');
});

test('layout execution guard is independent of the legacy card type',async()=>{
 const registry=new PluginRegistry('dev');registry.register(aiPlugin);registry.register(softwareDevelopmentPlugin);
 for(const card_type_id of ['business-management','software-development',null,'unknown-type']){
  const db={one:async(sql:string)=>sql.includes('card_plugin_layouts')?{card_type_id}:null,query:async()=>[]};
  const layouts=new CardLayoutsService(db as never,{cardBoard:async()=> 'board',access:{boardPermission:async()=>true}} as never,registry);
  await layouts.assertExecutionAllowed('card','user');
 }
});

test('facet writes reauthorize board access and fail closed without write permission',async()=>{
 const features={cardBoard:async()=> 'board',access:{boardPermission:async()=>false}};
 const service=new CardLayoutsService({} as never,features as never,{} as never);
 await assert.rejects(()=>service.setFacet('card','user','management',{content:{},expected_revision:0,request_key:'key'}),(error:unknown)=>error instanceof HttpException && error.getStatus()===403);
});

test('facet reads allow archived history while writes remain blocked for archived cards and lists',async()=>{
 for(const archived of ['card','list']){
  const calls:unknown[][]=[];
  const features={cardBoard:async(...args:unknown[])=>{calls.push(args);if(!args[2])throw new HttpException(`Archived ${archived}`,409);return 'board'},access:{boardPermission:async()=>true}};
  const queries:unknown[][]=[];
  const db={query:async(_sql:string,args:unknown[])=>{queries.push(args);return []}};
  const service=new CardLayoutsService(db as never,features as never,{} as never);
  const result=await service.facets('card','user');
  assert.equal(result.management.empty,true);assert.equal(result.development.empty,true);
  assert.deepEqual(queries,[['card']]);
  await assert.rejects(()=>service.setFacet('card','user','management',{content:{},expected_revision:0,request_key:'key'}),(error:unknown)=>error instanceof HttpException && error.getStatus()===409);
  assert.deepEqual(calls,[['card','user',{allowArchivedHistory:true}],['card','user']]);
  assert.equal(queries.length,1);
 }
});

test('layout writes require board write permission even before reading plugin data',async()=>{
 for(const access of [undefined,{boardPermission:async()=>false}]){
 const layouts=new CardLayoutsService({} as never,{cardBoard:async()=> 'board',access} as never,{} as never);
 for(const write of [()=>layouts.set('card','user',{plugins:[]}),()=>layouts.fields('card','user','notes',{})]){
 await assert.rejects(write,(error:unknown)=>error instanceof HttpException&&error.getStatus()===403);
 }
 }
});
test('batch decoration indexes layouts and impacts by card and snapshots the registry once',async()=>{
 let calls=0;
 const plugin={id:'notes',name:'Notes',version:'1',contributions:{cardTypes:[{id:'note',name:'Note'}]}};
 const items=Array.from({length:100},(_,i)=>({id:String(i)}));
 const db={query:async(sql:string)=>sql.includes('card_plugin_layouts')?[{card_id:'99',card_type_id:'note',plugin_ids:[],data:{}}]:[{card_id:'42',plugin_ids:[],impact_revision:7}]};
 const layouts=new CardLayoutsService(db as never,{} as never,{list:()=>{calls++;return [plugin]}} as never);
 const rows=await layouts.decorateCards(items) as unknown as {card_type_name:string|null;change_impact:{impact_revision:number}|null}[];
 assert.equal(calls,1);
 assert.equal(rows.length,100);
 assert.equal(rows[99].card_type_name,'Note');
 assert.equal(rows[42].card_type_name,null);
 assert.equal(rows[42].change_impact?.impact_revision,7);
 assert.equal(rows[99].change_impact,null);
});

