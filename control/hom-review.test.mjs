import test from 'node:test';
import assert from 'node:assert/strict';
import {matchCompatibility} from './hom-review.mjs';

test('HOM review distinguishes five verified product trees from a later supervisor revision',()=>{
  const matrix=[{stage:'main',commit:'new'},...['core','forge','workspace','rumo','gastro-oceanica'].map(component=>
    ({component,stage:'dev',commit:component+'-commit',tree:component+'-tree'}))];
  const receipt={stage:'dev',supervisor:'old',compatibility:{status:'passed',tree:'original',logSha256:'log'},
    evidence:{'sync-composition.log':'log'}};
  const report={stage:'dev',supervisor:'old',tree:'original',verification:'passed',activated:false,
    selected:matrix.slice(1).map(({component:id,commit,tree})=>({id,commit,tree}))};
  assert.equal(matchCompatibility(receipt,report,matrix).sameSupervisor,false);
  for(const change of [r=>r.selected.pop(),r=>r.selected[0]=r.selected[2],r=>r.selected[0].tree='other',
    r=>r.selected[0].commit='other',r=>r.tree='other',r=>r.supervisor='new',r=>r.verification='skipped',
    r=>r.activated=true]){
    const altered=structuredClone(report);
    change(altered);
    assert.throws(()=>matchCompatibility(receipt,altered,matrix),/compatibility-drift/);
  }
});
