import test from 'node:test';
import assert from 'node:assert/strict';
import {planningMapPlan,parsePlanningMap,summarizePlanningMap} from './planning-map.mjs';
const uuid=n=>`10000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const row=(id,path,extra={})=>({id:uuid(id),name:`Project ${id}`,path,email:'owner@example.invalid',isRoot:true,internal:true,environments:['orbit'],...extra});
test('reconciliation plans exact owner and path, preserves valid inactive mappings and removes dead aliases',()=>{
 const source=[row(1,'/repo/workspace'),row(2,'/repo/forge'),row(3,null,{environments:[]}),row(4,'/repo/core',{environments:[]}),row(5,'/repo/fixture')];
 const target=[row(12,'/repo/forge'),row(14,'/repo/core'),row(15,'/repo/fixture')];
 const plan=planningMapPlan(source,target,{[uuid(1)]:uuid(11),[uuid(2)]:uuid(12),[uuid(3)]:uuid(13),[uuid(4)]:uuid(14),[uuid(6)]:uuid(16)},'/repo');
 assert.deepEqual(plan.changes.map(change=>change.kind),['create-and-link','remove-stale-inactive','link-existing','remove-stale-source']);
 assert.equal(summarizePlanningMap(plan).status,'divergent');assert.equal(plan.changes[2].targetId,uuid(15));assert.equal(plan.kept.length,2);assert.equal(plan.blocked.length,0);
});
test('conflicting existing, external, ambiguous and non-root mappings are never silently broadened',()=>{
 const source=[row(1,'/repo/a'),row(2,'/other'),row(3,'/repo/b'),row(4,'/repo/c',{isRoot:false})];
 const target=[row(11,'/repo/d'),row(13,'/repo/b'),row(14,'/repo/b')];
 const plan=planningMapPlan(source,target,{[uuid(1)]:uuid(11)},'/repo');
 assert.deepEqual(plan.blocked.map(change=>change.reason),['existing-explicit-map-identity-or-path-conflict','active-project-outside-checkout-or-missing','ambiguous-exact-path','target-owner-authentication-required']);assert.equal(plan.changes.length,0);
 assert.throws(()=>parsePlanningMap('{"bad":"id"}'),/Invalid explicit/);
});
