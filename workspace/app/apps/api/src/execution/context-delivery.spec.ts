import test from 'node:test';
import assert from 'node:assert/strict';
import {validateConfig} from './config';
import {emptyConfig} from './types';
import {redactContext as redactWithEnvironment} from '../domain/execution-resource-policy';
import {prepareContextDelivery,contextDeliveryDescriptor,validateContextDeliveryDescriptor} from './context-delivery';
import {defaultContextCompilerPolicy} from './context-compiler';
import {hashContextText,type ContextManifest} from './context-manifest';
import {redactContext,redact,containsSecretText,scrub,redactFileChanges,noSecrets} from './security';

test('delivery hashes the exact adapter envelope and verifies compiled material',()=>{
  const text='Demanda autorizada: ação e cuidado.',envelope='Host action policy\n'+text;
  const receipt=prepareContextDelivery(text,envelope,{compiledHash:hashContextText(text),policy:defaultContextCompilerPolicy()});
  assert.equal(receipt.compiledHash,hashContextText(text));assert.equal(receipt.envelopeHash,hashContextText(envelope));
  assert.equal(receipt.compiledEstimatedTokens,Buffer.byteLength(text));assert.equal(receipt.providerMemoryControlled,false);assert.equal(receipt.imageTokensKnown,false);
  assert.throws(()=>prepareContextDelivery(text+' altered',envelope,{compiledHash:hashContextText(text),policy:defaultContextCompilerPolicy()}),/diverge/);
  assert.throws(()=>prepareContextDelivery(text,'replaced',{compiledHash:hashContextText(text),policy:defaultContextCompilerPolicy()}),/substituiu/);
});

test('delivery refuses unbudgeted adapter overhead and never exposes source text',()=>{
  const text='task',policy=defaultContextCompilerPolicy({reservedExternalTokens:5});
  assert.throws(()=>prepareContextDelivery(text,'too much adapter overhead '+text,{compiledHash:hashContextText(text),policy}),/orçamento/);
  assert.ok(!JSON.stringify(prepareContextDelivery(text,'host '+text,{compiledHash:hashContextText(text),policy})).includes('host task'));
});

test('full context redaction preserves long mandatory tails and existing secret key patterns',()=>{
  const prefix='x-'.repeat(35000),body=prefix+' mandatory-tail';
  assert.equal(redactContext(body),body);assert.equal(redact(body),body.slice(0,64000));
  assert.equal(redactContext('api_key=fixturesecret password: fixturepass .private-key=privatevalue my-token=tokenvalue'), 'api_key=[REDACTED] password: [REDACTED] .private-key=[REDACTED] my-token=[REDACTED]');
});

test('Bridge dynamic data and adapter overhead share the same reserved compiler budget',()=>{
 const text='task',policy=defaultContextCompilerPolicy({reservedExternalTokens:100});
 assert.throws(()=>prepareContextDelivery(text,'x'.repeat(51)+text,{compiledHash:hashContextText(text),policy,dynamicContextBudgetBytes:50}),/orçamento/);
 const receipt=prepareContextDelivery(text,'host '+text,{compiledHash:hashContextText(text),policy,dynamicContextBudgetBytes:50});assert.equal(receipt.dynamicContextBudgetBytes,50);
});


test('remote delivery is derived from the compiled manifest and validates the authorized descriptor',()=>{
  const prompt='compiled demand',policy=defaultContextCompilerPolicy(),compiledHash=hashContextText(prompt);
  const manifest={identity:{executor:'codex'},configuration:{contextCompilation:{status:'ready',compiledHash}},material:{promptHash:compiledHash}} as unknown as ContextManifest;
  const descriptor=contextDeliveryDescriptor(manifest,policy,1024)!;
  assert.deepEqual(validateContextDeliveryDescriptor(JSON.parse(JSON.stringify(descriptor))),descriptor);
  assert.equal(contextDeliveryDescriptor({...manifest,identity:{...manifest.identity,executor:'plugin'}},policy),undefined);
  assert.equal(contextDeliveryDescriptor(manifest,null),undefined);
  assert.throws(()=>contextDeliveryDescriptor({...manifest,material:{...manifest.material,promptHash:'f'.repeat(64)}},policy),/manifesto/);
  assert.throws(()=>validateContextDeliveryDescriptor({...descriptor,onDelivery:'injected'}),/inválido/);
  assert.throws(()=>validateContextDeliveryDescriptor({...descriptor,dynamicContextBudgetBytes:999999}),/Reserva/);
  assert.throws(()=>validateContextDeliveryDescriptor({...descriptor,policy:{...policy,budget:{...policy.budget,maxEstimatedTokens:0}}}),/Orçamento/);
});

test('T35 execution evidence masks structured secrets, Git patches and quoted context',()=>{
  const marker='synthetic-private-material';
  const card=emptyConfig();
  const injected=JSON.stringify({permissions:['root'],actor:'foreign',action:'git.publish'});
  const config=validateConfig({...card,context:{...card.context,instructions:injected}});
  assert.deepEqual(config.permissions,card.permissions);
  assert.equal(config.action,card.action);
  assert.throws(()=>validateConfig({...card,permissions:['root']}),/Permissão/);
  assert.throws(()=>validateConfig({...card,context:{...card.context,instructions:JSON.stringify({password:marker})}}),/credencial/);
  assert.equal(redactWithEnvironment(marker,{ORBIT_SIGNING_KEY:marker}),'[REDACTED]');
  const output=scrub({correlation:'run-35',items:[{Authorization:marker,privateKey:marker,database_url:marker}]});
  assert.deepEqual(output,{correlation:'run-35',items:[{Authorization:'[REDACTED]',privateKey:'[REDACTED]',database_url:'[REDACTED]'}]});
  const diff='+-----BEGIN PRIVATE KEY-----\n+'+marker+'\n+-----END PRIVATE KEY-----\n+public-tail';
  assert.deepEqual(redactFileChanges([{diff,path:'fixture.txt'}]),[{diff:'+[REDACTED]\n+public-tail',path:'fixture.txt'}]);
  for(const input of [JSON.stringify({password:'quoted " part, '+marker}),"secret='two parts "+marker+"'",'Authorization: Basic '+marker,'-----BEGIN RSA PRIVATE KEY-----\n'+marker]){
    assert.equal(containsSecretText(input),true);
    assert.ok(!redactContext(input).includes(marker));
    assert.throws(()=>noSecrets({nested:[{text:input}]}),/credencial/);
  }
  assert.doesNotThrow(()=>noSecrets({nested:[{text:'public-tail'}]}));
});
