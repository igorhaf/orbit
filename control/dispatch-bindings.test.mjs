import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtempSync,rmSync,readFileSync,chmodSync,statSync} from 'node:fs';
import {currentBindings,publishBindings} from './dispatch-bindings.mjs';

test('only mapped DEV pairs can publish and a source ID cannot follow an advancing branch',t=>{
  const storage=mkdtempSync(join(tmpdir(),'orbit-dispatch-pins-'));
  t.after(()=>rmSync(storage,{force:true,recursive:true}));
  const file=join(storage,'dispatch.json');
  const plans=['workspace','fixture'].map(id=>({id,sourceId:randomUUID(),targetId:randomUUID(),
    dev:{component:id,stage:'dev',branch:id+'-dev',commit:'a'.repeat(40)}}));
  const map=Object.fromEntries(plans.map(p=>[p.sourceId,p.targetId]));
  const publish=(rows=plans,recheck=()=>true)=>publishBindings(storage,rows,map,recheck);
  assert.deepEqual(currentBindings(storage,plans),[false,false]);
  assert.throws(()=>publishBindings(storage,plans,{},()=>true),/invalid/);
  assert.throws(()=>publish([...plans,plans[0]]),/invalid/);
  for(const id of ['core','forge']){
    const dev={...plans[0].dev,component:id,branch:id+'-dev'};
    assert.throws(()=>publish([{...plans[0],id,dev}]),/invalid-dev-dispatch/);
  }
  assert.equal(publish(),true);
  assert.equal(statSync(file).mode&0o777,0o400);
  const initial=readFileSync(file,'utf8');
  assert.equal(publish(),false);
  assert.throws(()=>publish(plans.slice(1)),/invalid/);
  plans[0].dev.commit='b'.repeat(40);
  assert.deepEqual(currentBindings(storage,plans),[false,true]);
  assert.throws(()=>publish(),/invalid/);
  plans[0].sourceId=randomUUID();
  map[plans[0].sourceId]=plans[0].targetId;
  assert.throws(()=>publish(plans,()=>false),/invalid/);
  assert.equal(readFileSync(file,'utf8'),initial);
  assert.equal(publish(),true);
  assert.deepEqual(currentBindings(storage,plans),[true,true]);
  chmodSync(file,0o644);
  assert.throws(()=>publish(),/invalid/);
});
