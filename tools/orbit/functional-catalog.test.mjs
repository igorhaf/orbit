import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {functionalRuleImpact,renderFunctionalOverview,verifyFunctionalCatalog} from './functional-catalog.mjs';

const digest=value=>createHash('sha256').update(value).digest('hex');
const source={path:'shared.ts',line:1,sha256:digest('original')};
function fixture(t,status='current'){
  const root=mkdtempSync(join(tmpdir(),'orbit-rule-impact-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const config={runtimes:[{id:'dev'},{id:'prod'}],sharedPackages:[{id:'@orbit/core-source',version:'1'}]};
  const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'
    ?Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
  for(const {id:runtime} of config.runtimes){
    const directory='Data Doc/Functional Catalog/'+runtime;
    mkdirSync(join(root,directory),{recursive:true});
    const save=(name,value)=>writeFileSync(join(root,directory,name),JSON.stringify(value));
    const rule={id:'shared-policy',statement:'Private rule details',sources:[source,{...source,line:2}]};
    save('rules.json',{schemaVersion:1,runtime,rules:[rule]});
    const current=status==='current';
    const rules=[{id:rule.id,pluginIds:[],...(current?{statement:rule.statement}:{}),
      sources:rule.sources.map(s=>({...s,status})),status:current?'current':'stale'}];
    const body={schemaVersion:1,runtime,directory,coreSourceVersion:'1',coreApi:{version:1},plugins:[],coreRouteFamilies:[],rules};
    save('catalog.json',{...body,fingerprint:digest(JSON.stringify(stable(body)))});
    writeFileSync(join(root,directory,'overview.md'),renderFunctionalOverview(body));
  }
  if(status!=='unavailable')writeFileSync(join(root,source.path),status==='current'?'original':'modified');
  return {root,config};
}

test('matching snapshots cannot authorize stale or unavailable functional rules',t=>{
  for(const status of ['changed','unavailable']){
    const result=verifyFunctionalCatalog(fixture(t,status));
    assert.equal(result.ok,false);
    assert.equal(result.reviewGroups.length,1);
    assert.deepEqual(result.reviewGroups[0].rules.map(r=>r.status),[status,status]);
    assert.ok(result.observations.every(o=>!o.ruleEvidenceChanged&&o.staleRules===1&&o.sourceHashesVerified===0));
    assert.doesNotMatch(JSON.stringify(result),/Private rule details/);
  }
});

test('post-capture drift groups repeated lines across products and preserves runtime scope',t=>{
  const context=fixture(t);
  const before=verifyFunctionalCatalog(context);
  assert.equal(before.ok,true);
  assert.deepEqual(before.sourceEvidence,{references:4,uniqueReads:1});
  writeFileSync(join(context.root,source.path),'modified');
  const result=verifyFunctionalCatalog(context,'prod');
  assert.equal(result.ok,false);
  assert.equal(result.observations[0].ruleEvidenceChanged,true);
  assert.deepEqual(result.reviewGroups,[{path:source.path,rules:[{runtime:'prod',id:'shared-policy',status:'changed'}]}]);
});

test('rule inventory drift still fails when the source itself is unchanged',t=>{
  const context=fixture(t);
  rmSync(join(context.root,'Data Doc/Functional Catalog/dev/rules.json'));
  const result=verifyFunctionalCatalog(context);
  assert.equal(result.ok,false);
  assert.equal(result.observations[0].ruleEvidenceChanged,true);
  assert.equal(result.observations[0].staleRules,0);
});

test('impact groups only selected references without reading source files or disclosing prose',t=>{
  const context=fixture(t,'unavailable');
  for(const files of [[],[source.path]]){
    const result=functionalRuleImpact(context,{files,impactedFiles:[source.path]});
    assert.equal(result.status,'observed');
    assert.equal(result.matchedRules,2);
    assert.equal(result.uniqueSources,1);
    assert.equal(result.groups[0].impact,files.length?'direct':'dependency');
    assert.doesNotMatch(JSON.stringify(result),/Private rule details|sha256/);
  }
  const result=functionalRuleImpact(context,{files:['elsewhere.ts'],impactedFiles:[]});
  assert.deepEqual(result.groups,[]);
});

test('unreadable inventories leave other products visible with a partial receipt',t=>{
  const context=fixture(t);
  writeFileSync(join(context.root,'Data Doc/Functional Catalog/dev/rules.json'),'{');
  context.config.runtimes.push({id:'fixture'});
  const result=functionalRuleImpact(context,{files:[source.path],impactedFiles:[]});
  assert.equal(result.status,'partial');
  assert.deepEqual(result.unavailable,['dev']);
  assert.deepEqual(result.missing,['fixture']);
  assert.equal(result.matchedRules,1);
});
