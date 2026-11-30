import assert from 'node:assert/strict';
import test from 'node:test';
import {validateWorkspaceRunInput,workspaceRunDigest,type WorkspaceRunInput} from './workspace-run-repository';

const base:Omit<WorkspaceRunInput,'dispatchDigest'>={
  sourceRuntime:'prod',sourceRunId:'10000000-0000-4000-8000-000000000001',sourceCardId:'10000000-0000-4000-8000-000000000002',
  sourceProjectId:'10000000-0000-4000-8000-000000000003',actorId:'10000000-0000-4000-8000-000000000004',cardRevision:7,
  contextManifestId:'10000000-0000-4000-8000-000000000005',contextManifestHash:'a'.repeat(64),promptHash:'b'.repeat(64),
  title:'Atualizar o cartão',prompt:'Implemente a demanda com o contexto validado.',workingDirectory:'apps/api',action:'implement-feature',
  permissions:['filesystem.read','filesystem.write','process.execute'],writeScope:['apps/api/src/example.ts'],
};
function snapshot(overrides:Partial<WorkspaceRunInput>={}):WorkspaceRunInput{
  const value={...base,...overrides,dispatchDigest:''} as WorkspaceRunInput;
  value.dispatchDigest=workspaceRunDigest(value);return value;
}

test('aceita somente snapshot com fingerprint íntegro',()=>{
  const input=snapshot();assert.equal(validateWorkspaceRunInput(input).dispatchDigest,input.dispatchDigest);
  assert.throws(()=>validateWorkspaceRunInput({...input,prompt:'prompt alterado'}),/Fingerprint/);
});

test('rejeita diretório absoluto e escopo de escrita reservado',()=>{
  assert.throws(()=>validateWorkspaceRunInput(snapshot({workingDirectory:'/tmp/workspace'})),/contrato/);
  assert.throws(()=>validateWorkspaceRunInput(snapshot({writeScope:['.env']})),/Escopo de escrita inválido/);
});

test('rejeita permissões não declaradas pelo contrato do executor',()=>{
  assert.throws(()=>validateWorkspaceRunInput(snapshot({permissions:['filesystem.read','process.execute','mail.send']})),/contrato/);
});
