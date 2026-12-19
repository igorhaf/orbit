import assert from 'node:assert/strict';
import test from 'node:test';
import {compareNormativeKnowledge,unmatchedSemanticStatements} from './knowledge-semantics';
import {localKnowledgeAdvisory} from './knowledge-semantic-advisory';
import {defaultEmbeddingModel,localEmbeddingModel,type OrbitEmbeddingsService} from '../plugins/ai/embeddings';
import {hashContextText,type ContextManifestIdentity} from './context-manifest';
import type {KnowledgeRecord} from './knowledge-record-contract';

function material(statements:string[],source='source'){
  return {category:'engineering',authority:'delivery-review-receipt',statements,sources:[{path:'docs/access.md',hash:hashContextText(source)}],context:[]} as Pick<KnowledgeRecord,'category'|'authority'|'statements'|'sources'|'context'>;
}

test('controlled normative paraphrases are equivalent only with identical authority, evidence and order',()=>{
  const before=material(['É obrigatório validar o acesso.','Não é permitido exportar credenciais.']);
  const after=material(['É exigido validar o acesso.','É proibido exportar credenciais.']);
  const proof=compareNormativeKnowledge(before,after);
  assert.equal(proof.equivalentStatements,2);assert.equal(proof.baselineCanonicalHash,proof.observedCanonicalHash);assert.deepEqual(proof.conflicts,[]);
  assert.notEqual(compareNormativeKnowledge(before,material(after.statements,'new source')).baselineCanonicalHash,compareNormativeKnowledge(before,material(after.statements,'new source')).observedCanonicalHash);
  const reordered=compareNormativeKnowledge(before,material([...after.statements].reverse()));assert.notEqual(reordered.baselineCanonicalHash,reordered.observedCanonicalHash);
});

test('same-action permission and prohibition conflicts remain traceable without statement text',()=>{
  const proof=compareNormativeKnowledge(material(['É permitido publicar o anúncio.']),material(['Não é autorizado publicar o anúncio.']));
  assert.notEqual(proof.baselineCanonicalHash,proof.observedCanonicalHash);assert.equal(proof.conflicts.length,1);assert.equal(proof.conflicts[0].modalityBefore,'permitted');assert.equal(proof.conflicts[0].modalityAfter,'prohibited');assert.equal(proof.conflicts[0].baselineStatement,1);assert.equal(proof.conflicts[0].observedStatement,1);assert.doesNotMatch(JSON.stringify(proof),/publicar o anúncio/);
  const unknown=compareNormativeKnowledge(material(['É permitido publicar o anúncio.']),material(['É proibido excluir o anúncio.']));assert.equal(unknown.conflicts.length,0);assert.equal(unknown.unresolvedStatements,2);
});

test('ambiguous or arbitrary paraphrases abstain and only unmatched statements enter advisory ranking',()=>{
  const before=material(['É obrigatório validar acesso.','É permitido executar "script.sh".','A senha permanece cifrada.']);
  const after=material(['É exigido validar acesso.','É autorizado executar "script.sh".','A credencial deve permanecer criptografada.']);
  const proof=compareNormativeKnowledge(before,after);assert.notEqual(proof.baselineCanonicalHash,proof.observedCanonicalHash);assert.equal(proof.equivalentStatements,1);assert.equal(proof.unresolvedStatements,4);
  const candidates=unmatchedSemanticStatements(before,after);assert.deepEqual(candidates.baseline.map(s=>s.index),[2,3]);assert.deepEqual(candidates.observed.map(s=>s.index),[2,3]);
});

const scope={runtimeId:'dev',projectId:'p',workspaceId:'w',actorId:'a',queue:'card_runs',runId:'r',cardId:'c',cardRevision:1,executor:'fixture',executionType:'card_execution'} as ContextManifestIdentity;
test('local advisory ranks only related assertions and coalesces identical requests; external model stays unavailable',async()=>{
  let calls=0;
  const mock={descriptor:localEmbeddingModel,isAvailable:()=>true,embed:async()=>{calls++;return [[1,0],[1,0],[0,1]];}} as unknown as OrbitEmbeddingsService;
  const before=material(['A senha permanece cifrada.']),after=material(['A credencial permanece criptografada.','A agenda possui sete dias.']);
  const input={reference:'shared/fixture',baselineDigest:hashContextText('before'),observedDigest:hashContextText('after'),...unmatchedSemanticStatements(before,after)};
  const first=localKnowledgeAdvisory(scope,input,mock);for(let i=0;i<100;i++)assert.equal(localKnowledgeAdvisory(scope,input,mock),first);
  const result=await first;assert.equal(calls,1);assert.equal(result.status,'available');assert.deepEqual(result.relatedPairs,[{baselineStatement:1,observedStatement:1,similarity:1}]);assert.doesNotMatch(JSON.stringify(result),/senha|credencial/);
  const external={...mock,descriptor:defaultEmbeddingModel} as unknown as OrbitEmbeddingsService;assert.equal((await localKnowledgeAdvisory(scope,input,external)).status,'unavailable');assert.equal(calls,1);
  assert.equal((await localKnowledgeAdvisory({...scope,workspaceId:null},input,mock)).status,'unavailable');assert.equal(calls,1);
  await localKnowledgeAdvisory({...scope,actorId:'other'},input,mock);assert.equal(calls,2);
});
