import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareFiles} from './cutover-review.mjs';

const files=entries=>new Map(Object.entries(entries));
test('separates inherited edits, product additions and changes that only exist on main',()=>{
  const base=files({same:'1',edit:'1',gone:'1',both:'1',lost:'1',modified:'1',removed:'1'});
  const stable=files({same:'1',edit:'2',both:'2',lost:'2',modified:'1',removed:'1',new:'2'});
  const product=files({same:'1',edit:'2',both:'3',lost:'1',added:'2',modified:'3'});
  const diff=compareFiles(base,stable,product);
  assert.equal(diff.exact,false);
  assert.equal(diff.carried,2);
  assert.deepEqual(diff.differences.map(({path,action})=>[path,action]),[
    ['added','added'],['both','conflicts'],['lost','missing'],['modified','modified'],
    ['new','missing'],['removed','removed']
  ]);
  assert.equal(diff.missing,2);
  assert.equal(diff.conflicts,1);
  assert.equal(diff.removed,1);
  assert.equal(compareFiles(base,stable,stable).exact,true);
});

test('delta preserves removals, mode changes and content identity independent of input order',()=>{
  const file='100644 blob '+ 'a'.repeat(40),executable=file.replace('644','755');
  const base=files({deleted:file,script:file}),main=files({script:executable});
  const candidate=files({script:file,deleted:file});
  const review=compareFiles(base,main,candidate);
  assert.equal(review.missing,2);
  assert.equal(review.delta,compareFiles(base,main,base).delta);
  assert.notEqual(review.delta,compareFiles(base,main,files({script:file})).delta);
  assert.notEqual(review.delta,compareFiles(base,main,files({script:'different',deleted:file})).delta);
});
