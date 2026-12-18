import 'reflect-metadata';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {OrbitAgentSemanticSuggester} from './agent-suggestion';
import type {OrbitEmbeddingsService} from './embeddings';

const candidates=[{id:'a',text:'implementation'},{id:'b',text:'review'}];
test('semantic agent adapter ranks one bounded embedding batch and abstains on ambiguity',async()=>{
  let available=true,calls=0,vectors=[[1,0],[0,1],[1,0]];
  const provider={isAvailable:()=>available,embed:async(inputs:string[])=>{calls++;assert.deepEqual(inputs,['review demand','implementation','review']);return vectors;}} as unknown as OrbitEmbeddingsService;
  const adapter=new OrbitAgentSemanticSuggester(provider);
  assert.deepEqual(await adapter.suggest('review demand',candidates),{id:'b',score:1,margin:1});assert.equal(calls,1);
  vectors=[[1,0],[1,0],[1,0]];assert.equal(await adapter.suggest('review demand',candidates),null);assert.equal(calls,2);
  available=false;assert.equal(await adapter.suggest('review demand',candidates),null);assert.equal(calls,2);
});
