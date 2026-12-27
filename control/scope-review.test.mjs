import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chmodSync,mkdtempSync,rmSync,statSync,symlinkSync,writeFileSync} from 'node:fs';
import {reviewCard,reviewPage,reviewSummary,saveReview} from './scope-review.mjs';

const composition={components:[{id:'forge',sourceRoots:['forge/app']},{id:'core',sourceRoots:['packages/orbit-core']}]};
const row={board:randomUUID(),card:randomUUID(),card_revision:12,facet:2,prompt:'different',
  snapshot:'a'.repeat(64),scope:['forge/app/a.ts'],code:'DEV123-CARD-00001',project:'/private',extra_context:'do not export'};
const projection={source:'packages/orbit-core/src/a.ts',actual:'a',locked:'a',canonical:'a'};
const index=new Map([['forge/app/a.ts',projection]]);
const one=(input=row)=>reviewCard(input,'forge','same-product',{forge:['a.ts']},null,composition,index);
const matrix=[{stage:'main',branch:'main',commit:'b'.repeat(40)}];

test('projection discovery does not add the canonical source or accept a partial partition',()=>{
  const card=one();
  assert.equal(card.files.length,1);
  assert.equal(card.files[0].projection.inScope,false);
  assert.deepEqual(reviewSummary([card]),{cards:1,paths:1,projections:1,canonicalOutsideScope:1,cardsMissingCanonical:1,
    projectionDrift:0,facetUnverified:0,prompts:{same:0,different:1,unset:0}});
  const combined={...row,scope:[...row.scope,projection.source],prompt:'same'};
  assert.throws(()=>one(combined),/incomplete/);
  const split=reviewCard(combined,'forge','multiple-repositories',{forge:['a.ts'],core:['src/a.ts']},null,composition,index);
  assert.equal(split.files[0].projection.inScope,true);
  assert.equal(reviewSummary([split]).canonicalOutsideScope,0);
  assert.equal(reviewSummary([card,split]).cardsMissingCanonical,1);
  const changed=new Map([['forge/app/a.ts',{...projection,locked:'b'}]]);
  const drift=reviewCard(row,'forge','same-product',{forge:['a.ts']},null,composition,changed);
  assert.equal(reviewSummary([drift]).projectionDrift,1);
});

test('private HTML only links Workspace cards, escapes paths and tracks revision changes',()=>{
  const html=reviewPage([one()],matrix,3000);
  assert.ok(html.includes('http://localhost:3000/board/'+row.board+'?card='+row.card));
  assert.ok(html.includes('href="#'+row.code+'"'));
  assert.ok(!html.includes(row.project)&&!html.includes(row.extra_context));
  for(const patch of [{facet:3},{card_revision:13},{snapshot:'b'.repeat(64)},{prompt:'unset'}])
    assert.notEqual(html,reviewPage([one({...row,...patch})],matrix,3000));
  assert.throws(()=>one({...row,card:'../'}),/identity/);
  assert.throws(()=>reviewPage([one()],matrix,80),/workspace-port/);
  const card=reviewCard(row,'forge','same-product',{forge:['<script>x</script>']},null,composition,index);
  const escaped=reviewPage([card],matrix,3000);
  assert.ok(!escaped.includes('<script>')&&escaped.includes('&lt;script&gt;'));
});

test('review generation is idempotent, owner-only and refuses unsafe files',t=>{
  const dir=mkdtempSync(join(tmpdir(),'scope-review-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=saveReview(dir,'html');
  assert.equal(statSync(path).mode&0o777,0o400);
  assert.equal(saveReview(dir,'html'),path);
  chmodSync(path,0o600);
  writeFileSync(path,'xxxx');
  chmodSync(path,0o400);
  assert.throws(()=>saveReview(dir,'html'),/unsafe-review-file/);
  rmSync(path);
  symlinkSync('missing',path);
  assert.throws(()=>saveReview(dir,'html'),/unsafe-review-file/);
  chmodSync(dir,0o755);
  assert.throws(()=>saveReview(dir,'html'),/unsafe-review-directory/);
});
