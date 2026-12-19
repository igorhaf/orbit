import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {OlxClient} from './olx-client';
import type {IntegrationObservation} from '../integration-observation';
const response=(value:unknown)=>({status:200,contentType:'application/json',body:Buffer.from(JSON.stringify(value))});
const ad={id:'example1',operation:'insert' as const,category:1,Subject:'Mesa',Body:'Mesa usada',Phone:'11999999999',type:'s' as const,price:10,zipcode:'01001000',images:['https://example.org/image.jpg']};
test('a successful import request remains pending until confirmed',async()=>{
 const observations:IntegrationObservation[]=[];
 const c=new OlxClient(async()=>response({statusCode:0,token:'import-1'}),event=>observations.push(event));
 assert.deepEqual(await c.submitAd('sample-token',ad),{state:'awaiting_confirmation',importToken:'import-1'});
 assert.equal(observations.length,1);assert.equal(observations[0].requestBytes,null);assert.equal(observations[0].responseBytes,null);
 assert.doesNotMatch(JSON.stringify(observations),/sample-token|import-1|Mesa/);
});
test('network failure after sending is inconclusive and never retried',async()=>{
 let calls=0;const c=new OlxClient(async()=>{calls++;throw new Error('secret message')});
 assert.deepEqual(await c.submitAd('sample-token',ad),{state:'inconclusive',reason:'network'});assert.equal(calls,1);
});
test('only accepted completed import confirms publication',async()=>{
 let data:unknown={autoupload_status:'pending',ads:{example1:{status:'queued',operation:'insert'}}};
 const c=new OlxClient(async()=>response(data));assert.deepEqual(await c.importStatus('sample-token','import-1','example1'),{state:'awaiting_confirmation'});
 data={autoupload_status:'done',ads:{example1:{status:'accepted',operation:'insert',list_id:'123'}}};assert.deepEqual(await c.importStatus('sample-token','import-1','example1'),{state:'published',externalId:'123'});
});
