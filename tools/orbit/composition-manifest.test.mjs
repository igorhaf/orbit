import test from 'node:test';
import assert from 'node:assert/strict';
import {loadComposition,validateComposition} from './composition-manifest.mjs';
import {readFileSync} from 'node:fs';

test('manifesto declara cinco checkouts separados com remotes vazios e branches por produto',()=>{
  const manifest=loadComposition();
  assert.deepEqual(manifest.components.map(component=>component.id),['workspace','forge','core','gastro-oceanica','rumo']);
  for (const component of manifest.components) {
    assert.equal(component.checkout,`products/${component.id}`);
    assert.equal(component.devCheckout,`products/dev/${component.id}`);
    assert.equal(component.homCheckout,`products/hom/${component.id}`);
    assert.equal(component.remote,null);
    assert.deepEqual(component.branches,{dev:`${component.id}-dev`,hom:`${component.id}-hom`,prod:component.id});
  }
  assert.equal(manifest.repository.branch,'main');
  assert.equal(manifest.repository.remote,'origin');
  assert.deepEqual(manifest.components.map(component=>component.projectEnvironmentId),['orbit','orbit-dev','core','gastro-oceanica','rumo']);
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
  const duplicatedEnvironment=structuredClone(base);duplicatedEnvironment.components[1].projectEnvironmentId='orbit';
  assert.throws(()=>validateComposition(duplicatedEnvironment),/Mapeamento de projeto de ambiente inválido/);
});

test('migração do Workspace preserva o vínculo projeto de ambiente → repositório do manifesto',()=>{
  const migration=readFileSync(new URL('../../workspace/app/apps/api/sql/migrations/349_workspace_repository_environment_binding.sql',import.meta.url),'utf8');
  for(const component of loadComposition().components)
    assert.ok(migration.includes(`WHEN '${component.id}' THEN '${component.projectEnvironmentId}'`),component.id);
});

test('a composição recusa troca de projetos ou sobreposição física de estágios',()=>{
  const base=loadComposition();
  const [workspace,forge]=base.components;
  [workspace.projectEnvironmentId,forge.projectEnvironmentId]=[forge.projectEnvironmentId,workspace.projectEnvironmentId];
  assert.throws(()=>validateComposition(base),/Mapeamento/);
  const overlap=loadComposition();
  overlap.components[0].devCheckout=overlap.components[0].checkout;
  assert.throws(()=>validateComposition(overlap),/checkout/);
});
