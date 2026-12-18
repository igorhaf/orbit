import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PluginRegistry} from '../execution/registries';
import {CardLayoutsService} from './card-layouts';

test('component impact scope is supplied by the host and disabled by default',async()=>{
 const registry=new PluginRegistry();
 const features={cardBoard:async()=> 'synthetic-board'} as never;
 const db={one:async()=>null,query:async()=>[]} as never;
 const layouts=new CardLayoutsService(db,features,registry);
 await assert.rejects(()=>layouts.impact('card','user'),/indisponível neste quadro/);
 // The shared service can expose any component catalog chosen by its host.
 const policy={boardId:'synthetic-board',components:[{id:'test',label:'Test'}],unavailableMessage:'Scope unavailable',promptLabel:'Synthetic'};
 const configured=new CardLayoutsService(db,features,registry,undefined,policy);
 assert.deepEqual((await configured.impact('card','user')).components,policy.components);
});
