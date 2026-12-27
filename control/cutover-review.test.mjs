import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {compareFiles,matchesWorkspaceReview,reconciledForPreview} from './cutover-review.mjs';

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

test('only the complete reviewed edit on the exact previous source is explained',()=>{
  const baseline='a'.repeat(40),workspaceDev='b'.repeat(40),stable='c'.repeat(40),dev='d'.repeat(40);
  const path='apps/web/page.tsx',blob=sha=>'100644 blob '+sha;
  const report={baseline,workspaceDev,files:[{path,stable,previous:stable,dev}]};
  const hash=createHash('sha256').update(JSON.stringify(report,null,2)+'\n').digest('hex');
  const previous=files({[path]:blob(stable)});
  const change={path,action:'conflicts',stable:blob(stable),candidate:blob(dev)};
  const match=(patch={},before=previous)=>matchesWorkspaceReview(before,baseline,workspaceDev,[{...change,...patch}],hash);
  assert.ok(match());
  assert.equal(match({},new Map()),false);
  assert.equal(match({},files({[path]:blob(dev)})),false);
  for(const patch of [{path:'other'},{stable:blob(dev)},{candidate:blob(stable)},{candidate:undefined},
    {candidate:blob(dev).replace('644','755')},{action:'missing'}])assert.equal(match(patch),false);
  assert.equal(matchesWorkspaceReview(previous,baseline,workspaceDev,[change,change],hash),false);
  assert.equal(matchesWorkspaceReview(previous,baseline,workspaceDev,[change],null),false);
  assert.equal(matchesWorkspaceReview(previous,baseline,'e'.repeat(40),[change],hash),false);
});

test('reviewed overlaps cannot excuse missing changes, removals or a second conflict',()=>{
  const clean={missing:0,removed:0,conflicts:0,reviewed:0};
  assert.ok(reconciledForPreview(clean));
  const reviewed={...clean,conflicts:1,reviewed:1};
  assert.ok(reconciledForPreview(reviewed));
  for(const extra of [{missing:1},{removed:1},{conflicts:2},{reviewed:0}])
    assert.equal(reconciledForPreview({...reviewed,...extra}),false);
});
