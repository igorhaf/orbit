import './access-contract.spec';
import './access-engine.spec';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AccessGuard,AccessService} from './access';
import type {Db} from '../db';
import {accessHostPolicy} from './access-host-policy';

function request(path:string,method='GET',headers:Record<string,string>={}){
  return {switchToHttp:()=>({getRequest:()=>({path,method,headers})})} as never;
}

test('a host private route never grants access without its configured credential',async()=>{
  const db={} as Db;
  const guard=new AccessGuard(new AccessService(db),db);
  const previous=process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN;
  try{
    delete process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN;
    const path='/spider-operations/status';
    if(!accessHostPolicy.authorizeServiceRequest){
      await assert.rejects(()=>guard.canActivate(request(path)),/Faça login/);
      return;
    }
    await assert.rejects(()=>guard.canActivate(request(path)),error=>!!error&&typeof error==='object'&&'getStatus' in error&&(error.getStatus as ()=>number)()===503);
    const secret='test-private-credential-with-32-chars';
    process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN=secret;
    await assert.rejects(()=>guard.canActivate(request(path,'GET',{authorization:'Bearer invalid'})),/Credencial operacional inválida/);
    assert.equal(await guard.canActivate(request(path,'GET',{authorization:`Bearer ${secret}`})),true);
    await assert.rejects(()=>guard.canActivate(request(path,'DELETE',{authorization:`Bearer ${secret}`})),/Método não permitido/);
  }finally{
    if(previous===undefined)delete process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN;
    else process.env.ORBIT_SPIDER_WORKSPACE_API_TOKEN=previous;
  }
});
