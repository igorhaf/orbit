import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {Card} from './api-contract';
import {submitLogin,resolveLoginResponse} from './auth-login-flow';
import {filterBoardListCards} from './board-list-filter';
import {uploadCardDescriptionFiles} from './card-description-upload';

test('login request switches to MFA without sending the password',async()=>{
  const calls:Record<string,string>[]=[];
  const send=async<T>(path:string,method:'POST',body:Record<string,string>):Promise<T>=>{
    assert.equal(path,'/auth/login');assert.equal(method,'POST');calls.push(body);return {mfa_required:true,challenge_id:'challenge'} as T;
  };
  const email='test@example.invalid';const response=await submitLogin(send,email,'synthetic-password');
  const next=resolveLoginResponse(response,email,'invalid');assert.deepEqual(next,{kind:'mfa',challengeId:'challenge',hint:email});
  await submitLogin(send,email,'synthetic-password','challenge','123456');assert.deepEqual(calls,[{email,password:'synthetic-password'},{email,mfa_challenge_id:'challenge',mfa_code:'123456'}]);
  assert.throws(()=>resolveLoginResponse({},email,'invalid'),/invalid/);
});

test('board filtering keeps text, labels and due windows consistent',()=>{
  const now=Date.now();
  const cards=[{id:'past',title:'Revisar',description:'API',labels:[{id:'a'}],due_date:new Date(now-3600000).toISOString()},{id:'next',title:'API',labels:[{id:'b'}],due_date:new Date(now+86400000).toISOString()},{id:'none',title:'API',labels:[{id:'a'}],due_date:null}] as unknown as Card[];
  assert.deepEqual(filterBoardListCards(cards,{query:'api',fieldFilter:'',labelFilter:'a'}).map(card=>card.id),['past','none']);
  assert.deepEqual(filterBoardListCards(cards,{query:'api',fieldFilter:'',dueFilter:'overdue'}).map(card=>card.id),['past']);
  assert.deepEqual(filterBoardListCards(cards,{query:'',fieldFilter:'',dueFilter:'week'}).map(card=>card.id),['next']);
});

test('invalid description attachment batch is rejected before any upload or file read',async()=>{
  const files=[{name:'valid.png',type:'image/png',size:100},{name:'oversized.png',type:'image/png',size:10_000_001}] as File[];
  await assert.rejects(()=>uploadCardDescriptionFiles('card',files),/oversized.png excede o limite/);
  await assert.rejects(()=>uploadCardDescriptionFiles('card',Array(11).fill(files[0])),/no máximo 10/);
});
