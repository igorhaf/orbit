import assert from 'node:assert/strict';
import test from 'node:test';
import {analyzeCardDependencies} from './card-dependency-graph';

test('propagates each declared dependency kind without treating information as an execution block',()=>{
 const nodes=['a','b','c','d','e'].map(id=>({id,revision:2}));
 const result=analyzeCardDependencies(nodes,[
  {cardId:'b',dependsOnCardId:'a',kind:'mandatory'},
  {cardId:'c',dependsOnCardId:'b',kind:'informative'},
  {cardId:'d',dependsOnCardId:'a',kind:'execution'},
  {cardId:'e',dependsOnCardId:'d',kind:'contextual'},
 ],['a']);
 assert.deepEqual(result.affected.map(item=>[item.cardId,item.kinds,item.reviewRequired,item.executionRevalidationRequired,item.noticeOnly]),[
  ['b',['mandatory'],true,false,false],['c',['informative'],false,false,true],['d',['execution'],false,true,false],['e',['contextual'],false,false,false],
 ]);
 assert.deepEqual(result.issues,[]);
 assert.deepEqual(result.affected.find(item=>item.cardId==='e')?.causes,[
  {sourceCardId:'a',previousCardId:'d',kind:'contextual',distance:2},
 ]);
});

test('reports only blocking dependency cycles and stale captured revisions',()=>{
 const result=analyzeCardDependencies([{id:'a',revision:2},{id:'b',revision:3},{id:'c',revision:1}],[
  {cardId:'a',dependsOnCardId:'b',kind:'mandatory',capturedRevision:2},
  {cardId:'b',dependsOnCardId:'a',kind:'execution'},
  {cardId:'c',dependsOnCardId:'a',kind:'informative'},
  {cardId:'a',dependsOnCardId:'c',kind:'informative'},
 ]);
 assert.deepEqual(result.issues.map(issue=>issue.code),['execution-cycle','stale-reference']);
 assert.deepEqual(result.issues.find(issue=>issue.code==='execution-cycle')?.path,['a','b','a']);
});

test('rejects malformed graph and reports missing, duplicate and self links',()=>{
 const nodes=[{id:'a',revision:1},{id:'b',revision:1}];
 const result=analyzeCardDependencies(nodes,[
  {cardId:'a',dependsOnCardId:'b',kind:'mandatory'},
  {cardId:'a',dependsOnCardId:'b',kind:'contextual'},
  {cardId:'a',dependsOnCardId:'a',kind:'execution'},
  {cardId:'b',dependsOnCardId:'missing',kind:'informative'},
 ]);
 assert.deepEqual(result.issues.map(issue=>issue.code),['duplicate-edge','self-dependency','unknown-card']);
 assert.throws(()=>analyzeCardDependencies(nodes,[],['missing']),/Unknown changed Card/);
 assert.throws(()=>analyzeCardDependencies([{id:'a',revision:0}],[]),/invalid or duplicate node/);
});

test('analyzes a long chain without recursive stack growth',()=>{
 const nodes=Array.from({length:12_000},(_,index)=>({id:`c${index}`,revision:1}));
 const edges=nodes.slice(1).map((node,index)=>({cardId:node.id,dependsOnCardId:nodes[index].id,kind:'mandatory' as const}));
 const result=analyzeCardDependencies(nodes,edges,['c0']);
 assert.equal(result.issues.length,0);
 assert.equal(result.affected.length,11_999);
 assert.equal(result.affected.at(-1)?.cardId,'c9999');
 assert.equal(result.affected.find(item=>item.cardId==='c11999')?.causes[0].distance,11_999);
});
