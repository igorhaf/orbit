import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {classifySessionResponse,RumoOlxBrowserSession} from './browser-session';
test('classifies only explicit authentication evidence as expired',()=>{
 assert.equal(classifySessionResponse(401,null),'expired');
 assert.equal(classifySessionResponse(302,'https://auth.olx.com.br/login'),'expired');
 assert.equal(classifySessionResponse(302,'https://conta.olx.com.br/acesso?returnToToken=x'),'expired');
 assert.equal(classifySessionResponse(200,null,'https://conta.olx.com.br/anuncios'),'valid');
 assert.equal(classifySessionResponse(403,null),'unknown');
 assert.equal(classifySessionResponse(200,null),'unknown');
 assert.equal(classifySessionResponse(302,'https://example.org/'),'unknown');
});
test('defaults interval without persisting secrets and validates settings',async()=>{
 const session=new RumoOlxBrowserSession({one:async()=>null} as never,{} as never,{} as never);
 assert.deepEqual(await session.status('actor'),{state:'not_configured',check_interval_minutes:30,last_checked_at:null});
 await assert.rejects(()=>session.settings('actor',{check_interval_minutes:1}));
 await assert.rejects(()=>session.settings('actor',{check_interval_minutes:30,secret:'x'}));
});
