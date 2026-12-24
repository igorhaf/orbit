import test from 'node:test';import assert from 'node:assert/strict';import {compareInputs,inventory} from './reverse-inventory.mjs';
test('input delta reuses, updates and removes only changed keys',()=>assert.deepEqual(compareInputs({a:'1',b:'2'},{a:'1',b:'old',c:'3'}),{a:'reused',b:'changed',c:'removed'}));
test('inventory repeat is deterministic and reports unknown runtime state',()=>{const a=inventory(),b=inventory();assert.equal(a.fingerprint,b.fingerprint);assert.ok(a.runtimes.some(r=>r.code.state==='code-observed'));assert.ok(a.plan.unknowns.length)});
test('orphan registry fixture yields a read-only dry-run change',()=>{const x=inventory({fixture:true});assert.equal(x.plan.mode,'dry-run');assert.deepEqual(x.plan.orphans,['orphan-fixture']);assert.equal(x.plan.changes.length,1)});
