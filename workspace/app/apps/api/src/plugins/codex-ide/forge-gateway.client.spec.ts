import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash,createHmac} from 'node:crypto';
import {forgeGatewayRequest,forgeGatewayUrl} from './transport';

test('private Forge origin requires HTTPS except explicitly enabled direct loopback HTTP',()=>{
  assert.equal(forgeGatewayUrl('https://forge.internal:9443',false).href,'https://forge.internal:9443/internal/workspace/codex');
  assert.equal(forgeGatewayUrl('http://127.0.0.1:3000',true).hostname,'127.0.0.1');
  assert.equal(forgeGatewayUrl('http://[::1]:3000',true).hostname,'[::1]');
  assert.throws(()=>forgeGatewayUrl('http://127.0.0.1',false));
  for(const origin of ['http://localhost','http://127.1','http://2130706433','http://forge.internal',
    'https://user:pass@forge.internal','https://forge.internal/a','https://forge.internal/?query=1','https://forge.internal/#hash']){
    assert.throws(()=>forgeGatewayUrl(origin,true),origin);
  }
});

test('signs the exact outgoing request and disables redirect and session forwarding',async()=>{
  const secret='fixture-only-secret-that-is-at-least-32-bytes';
  const request=forgeGatewayRequest('https://forge.internal',false,secret,{text:'ação'});
  assert.equal(request.method,'POST');
  assert.equal(request.redirect,'error');
  assert.equal(request.headers.has('authorization'),false);
  assert.equal(request.headers.has('cookie'),false);
  const body=await request.text(),path=new URL(request.url).pathname;
  const digest=createHash('sha256').update(body).digest('hex');
  const envelope=['orbit-service-v1',request.method,path,...['audience','expires','nonce','request-id'].map(key=>request.headers.get('x-orbit-'+key)),digest];
  assert.equal(request.headers.get('x-orbit-signature'),createHmac('sha256',secret).update(envelope.join('\n')).digest('hex'));
  assert.throws(()=>forgeGatewayRequest('https://forge.internal',false,'',{text:'ação'}));
});
