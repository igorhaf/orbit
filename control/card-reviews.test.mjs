import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {reviewPage} from './bios.mjs';
import {cardReviews} from './card-reviews.mjs';

function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'review-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const owner=randomUUID(),boardId=randomUUID();
  const record={id:randomUUID(),boardId,boardTitle:'<quadro>',status:'failed',cards:[],runs:[],
    updatedAt:'2026-12-28T12:00:00Z',prompt:'private-text',summary:'private-summary'};
  const connect=async()=>({owner,get:async path=>{
    if(path==='/codex-ide/catalog')return {environments:[{id:'orbit'}]};
    assert.equal(path,'/codex-ide/reconciliations?environmentId=orbit');
    return {reconciliations:[record]};
  }});
  return {dir,record,reviews:cardReviews(dir,connect,()=>{})};
}
test('failed preparation is informational and does not expose the conversation',async t=>{
  const {reviews,dir}=fixture(t);
  const rows=await reviews.list();
  const html=reviewPage(rows);
  assert.match(html,/Dispensar aviso/);
  assert.doesNotMatch(html,/Recife|\d{2}:\d{2}|\d{2}\/\d{2}\/\d{4}/);
  assert.match(html,/Nenhum cartão foi alterado/);
  assert.match(html,/&lt;quadro&gt;/);
  assert.doesNotMatch(html,/<quadro>|private-|Registrar revisão/);
  assert.deepEqual(readdirSync(dir),[]);
});
test('partial review links existing cards, rejects stale results and only acknowledges once',async t=>{
  const {reviews,record,dir}=fixture(t);
  const id=randomUUID();
  record.status='partial';
  record.cards=[{id,state:'archived',title:'<cartão>',href:'javascript:alert(1)'},{id:'new-1',state:'failed',title:'Pendente'}];
  const [first]=await reviews.list();
  const html=reviewPage([first]);
  assert.match(html,/Registrar revisão/);
  assert.ok(html.includes('?archivedCard='+id));
  assert.doesNotMatch(html,/javascript:|<cartão>|card=new-1/);
  record.updatedAt='2026-12-28T12:01:00Z';
  assert.equal(await reviews.acknowledge(first.pin),false);
  const [next]=await reviews.list();
  assert.equal(await reviews.acknowledge(next.pin),true);
  assert.equal(await reviews.acknowledge(next.pin),false);
  assert.match(reviewPage(await reviews.list()),/Conferidas/);
  assert.equal(record.status,'partial');
  const files=readdirSync(dir);
  assert.equal(files.length,1);
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(dir,files[0])))),['pin','reviewedAt']);
});
test('in-flight updates cannot be acknowledged and unavailable history is never presented as empty',async t=>{
  const {reviews,record}=fixture(t);
  record.status='applying';
  const rows=await reviews.list();
  assert.doesNotMatch(reviewPage(rows),/<form/);
  assert.equal(await reviews.acknowledge(rows[0].pin),false);
  assert.match(reviewPage(null),/role="alert"/);
  assert.doesNotMatch(reviewPage(null),/Nenhuma tentativa/);
});

test('paired Workspace credentials are not available to other products or production stage targets',async()=>{
  const {stageOwnerLogin}=await import('./refresh-stage.mjs');
  const env={ORBIT_BOOTSTRAP_ROOT_EMAIL:'example@example.invalid',ORBIT_BOOTSTRAP_ROOT_PASSWORD:'workspace-owner://local'};
  for(const plan of [{component:'forge',stage:'dev',slot:'forge-dev'},{component:'workspace',stage:'prod',slot:'workspace-prod'},
    {component:'workspace',stage:'dev',slot:'workspace-hom'}]){
    assert.throws(()=>stageOwnerLogin(plan,env),/invalid-owner-reference/);
  }
  assert.deepEqual(stageOwnerLogin({}, {...env,ORBIT_BOOTSTRAP_ROOT_PASSWORD:'fixture'}),{email:env.ORBIT_BOOTSTRAP_ROOT_EMAIL,password:'fixture'});
});
