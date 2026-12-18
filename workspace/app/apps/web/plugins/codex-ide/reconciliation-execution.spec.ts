import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {reconciliationExecutionKey,reconciliationExecutionTarget,reconciliationRunRequest} from './reconciliation-execution';

test('a chave usa a reconciliação persistida e é estável em retries',()=>{
  const key=reconciliationExecutionKey('reconciliation-id','card-id');
  assert.equal(key,'codex-console:reconciliation-id:card-id');
  assert.equal(reconciliationExecutionKey('reconciliation-id','card-id'),key);
  assert.notEqual(reconciliationExecutionKey('reconciliation-id','other-card'),key);
  assert.throws(()=>reconciliationExecutionKey(undefined,'card-id'),/reconciliação persistida/);
});

test('reconciliação pós-run consulta antes de iniciar e não repete POST',async()=>{
  const {createPostRunReconciler}=await import('./reconciliation-execution');
  const missing=Object.assign(new Error('missing'),{status:404});
  let gets=0,posts=0,exists=true;
  const reconcile=createPostRunReconciler(async()=>{gets++;if(!exists)throw missing;return {state:'complete'};},async()=>{posts++;return {state:'complete'};});
  await reconcile('existing');assert.equal(posts,0);
  exists=false;await Promise.all([reconcile('new'),reconcile('new')]);
  assert.equal(posts,1);assert.equal(gets,3);
});

test('conflito consulta novamente; erros não duplicam POST',async()=>{
  const {createPostRunReconciler}=await import('./reconciliation-execution');
  const missing=Object.assign(new Error('missing'),{status:404});
  let gets=0,posts=0;
  const conflict=createPostRunReconciler(async()=>{if(++gets===1)throw missing;return {state:'pending'};},async()=>{posts++;throw Object.assign(new Error('conflict'),{status:409});});
  assert.equal((await conflict('run'))?.state,'pending');assert.equal(gets,2);assert.equal(posts,1);
  posts=0;const failure=createPostRunReconciler(async()=>{throw missing;},async()=>{posts++;throw new Error('failed');});
  await assert.rejects(()=>failure('run'),/failed/);await assert.rejects(()=>failure('run'),/failed/);assert.equal(posts,1);
  const forbidden=createPostRunReconciler(async()=>{throw Object.assign(new Error('forbidden'),{status:403});},async()=>{posts++;return {state:'complete'};});
  await assert.rejects(()=>forbidden('run'),/forbidden/);assert.equal(posts,1);
});


test('execução preserva as revisões conciliadas e rejeita versões ausentes ou obsoletas',()=>{
  const card={id:'card',title:'Demanda',version:{from:2,to:3},facetVersion:{facet:'development',from:4,to:5}};
  const target=reconciliationExecutionTarget(card,{revision:5},true);
  assert.deepEqual(reconciliationRunRequest('reconciliation',target),{request_key:'codex-console:reconciliation:card',expected_card_revision:3,expected_development_facet_revision:5});
  assert.throws(()=>reconciliationExecutionTarget(card,{revision:6},true),/mudou/);
  assert.throws(()=>reconciliationExecutionTarget({...card,facetVersion:undefined},{revision:5},true),/Reconcilie novamente/);
  assert.throws(()=>reconciliationExecutionTarget(card,{revision:5,empty:true},true),/Preencha/);
  assert.throws(()=>reconciliationExecutionTarget(card,{revision:5},false),/não habilitada/);
});
