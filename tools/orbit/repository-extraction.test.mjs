import test from 'node:test';
import assert from 'node:assert/strict';
import {extractRepositories} from './repository-extraction.mjs';

test('extração planeja cinco repositórios com remotes vazios e sem tocar no destino',()=>{
  const plan=extractRepositories();
  assert.equal(plan.mode,'plan');
  assert.deepEqual(plan.components.map(component=>component.id),['workspace','forge','core','gastro-oceanica','rumo']);
  assert.ok(plan.components.every(component=>component.remote===null));
});
test('extração exige destino novo fora do checkout e baseline completa',()=>{
  assert.throws(()=>extractRepositories({directory:'products/rumo',apply:true}),/diretório irmão/);
  assert.throws(()=>extractRepositories({directory:'../orbit-g02-candidate',apply:true}),/diretório irmão/);
  assert.throws(()=>extractRepositories({directory:'../unsafe',apply:true}),/diretório irmão/);
});
