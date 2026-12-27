import test from 'node:test';
import assert from 'node:assert/strict';
import {loadComposition,validateComposition} from './composition-manifest.mjs';

test('manifesto declara cinco checkouts separados com remotes vazios e branches por produto',()=>{
  const manifest=loadComposition();
  assert.deepEqual(manifest.components.map(component=>component.id),['workspace','forge','core','gastro-oceanica','rumo']);
  for (const component of manifest.components) {
    assert.equal(component.checkout,`products/${component.id}`);
    assert.equal(component.remote,null);
    assert.deepEqual(component.branches,{dev:`${component.id}-dev`,hom:`${component.id}-hom`,prod:component.id});
  }
  assert.equal(manifest.repository.branch,'main');
  assert.equal(manifest.repository.remote,'origin');
  assert.equal(manifest.dispatch.executor,'forge');
  assert.equal(manifest.promotion.authority,'control');
});

test('manifesto recusa branches, caminhos e remotes implícitos divergentes',()=>{
  const base=structuredClone(loadComposition());
  const badBranch=structuredClone(base);badBranch.components[0].branches.hom='workspace-homolog';
  assert.throws(()=>validateComposition(badBranch),/Branches incompatíveis/);
  const badPath=structuredClone(base);badPath.components[0].checkout='../workspace';
  assert.throws(()=>validateComposition(badPath),/Contrato de checkout inválido/);
  const accidentalRemote=structuredClone(base);accidentalRemote.components[0].remote='origin';
  assert.throws(()=>validateComposition(accidentalRemote),/Contrato de checkout inválido/);
});
