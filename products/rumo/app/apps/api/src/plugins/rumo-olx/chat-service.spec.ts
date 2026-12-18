import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {RumoOlxChatService} from './chat-service';
const id='11111111-1111-4111-8111-111111111111';
test('assistant pending-contact query is owner-scoped and limits unread message excerpts in SQL',async()=>{
 const calls:Array<{sql:string;params:unknown[]}>=[];const service=new RumoOlxChatService({query:async(sql:string,params:unknown[])=>{calls.push({sql,params});return []}} as never);
 await service.assistantPendingContacts('owner');assert.equal(calls.length,1);assert.equal(calls[0].params[0],'owner');assert.match(calls[0].sql,/c\.owner_id=\$1/);assert.match(calls[0].sql,/left\(m\.body,320\)/);assert.match(calls[0].sql,/m\.direction='incoming'/);assert.match(calls[0].sql,/ORDER BY m\.created_at DESC,m\.id DESC LIMIT 1/);
});
test('message drafts require owner scoped conversation and valid input',async()=>{
 const calls:Array<{sql:string;params:unknown[]}>=[];const service=new RumoOlxChatService({one:async(sql:string,params:unknown[])=>{calls.push({sql,params});return null}} as never);
 await assert.rejects(()=>service.draft('owner',id,{body:'Hello'}),/Conversa não encontrada/);assert.match(calls[0].sql,/owner_id=\$1/);assert.equal(calls[0].params[0],'owner');
 await assert.rejects(()=>service.draft('owner',id,{body:'x',status:'sent'}));
});
