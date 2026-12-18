import assert from 'node:assert/strict';
import {test} from 'node:test';
import {GitIntegrationBlocked,indexApproval,remoteRevision} from './integration-gate';

const base='a'.repeat(40),tree='b'.repeat(40);
const receipt={operation:'integration-gate',index:true,id:'b2050cca-9403-47dd-a48a-1666896df26b',
  decision:'approved',ok:true,scope:'candidate',stagedTree:tree,candidate:{head:base},blockers:[]};

test('only an approved index receipt can authorize a specific tree and parent',()=>{
  assert.deepEqual(indexApproval(receipt),{id:receipt.id,base,tree,scope:'candidate',promotionReady:false});
  for(const value of [null,{...receipt,index:false},{...receipt,stagedTree:null},{...receipt,decision:'blocked'},{...receipt,blockers:[{code:'stale-evidence'}]}])
    assert.throws(()=>indexApproval(value),GitIntegrationBlocked);
  assert.throws(()=>indexApproval(receipt,true),/promotion-evidence-required/);
  assert.equal(indexApproval({...receipt,scope:'promotion',promotionReady:true},true).promotionReady,true);
});

test('the remote base must name exactly the requested branch and a full commit object',()=>{
  assert.equal(remoteRevision(`${base}\trefs/heads/main\n`,'main'),base);
  for(const output of ['',`${base}\trefs/heads/develop\n`,'abc\trefs/heads/main\n',`${base}\trefs/heads/main\n${tree}\trefs/heads/main\n`])
    assert.throws(()=>remoteRevision(output,'main'),/remote-branch-base-unavailable/);
});
