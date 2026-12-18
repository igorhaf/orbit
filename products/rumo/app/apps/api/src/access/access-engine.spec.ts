import 'reflect-metadata';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AccessGuard,AccessService} from './access-engine';
import type {Db} from '../db';

function request(path:string,method='GET',headers:Record<string,string>={}){
  return {switchToHttp:()=>({getRequest:()=>({path,method,headers})})} as never;
}

test('public social authentication matches the declared provider route only',async()=>{
  const db={} as Db;
  const guard=new AccessGuard(new AccessService(db),db);
  assert.equal(await guard.canActivate(request('/auth/social/providers')),true);
  assert.equal(await guard.canActivate(request('/auth/social/google/start','POST')),true);
  assert.equal(await guard.canActivate(request('/auth/social/google/callback')),true);
  await assert.rejects(()=>guard.canActivate(request('/auth/social/google/extra/callback')),/Faça login/);
  await assert.rejects(()=>guard.canActivate(request('/auth/social/google/start')),/Faça login/);
  await assert.rejects(()=>guard.canActivate(request('/auth/social/google/callback','PATCH')),/Faça login/);
});
