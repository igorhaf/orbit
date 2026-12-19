import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateOperationalAgent,resolveOperationalChain,validateOperationalOutput,operationalBudgetPlan,finalizeOperationalBudget,validateOperationalBudget,type OperationalAgent} from './operational-agents';

const agent=(key:string,patch:Partial<OperationalAgent>={}):OperationalAgent=>({key,kind:'general',name:key,purpose:'Read approved input',instructions:'',enabled:true,context:{historyMessages:0,toolIds:[]},input:{maxChars:4000},output:{maxChars:100,requiredPhrases:[]},model:null,effort:null,permissions:[],chain:[],triggers:['submission','event','operation'],...patch});
test('accepts bounded operational configuration independently of development tools',()=>{
  assert.deepEqual(validateOperationalAgent(agent('first')),agent('first'));
  assert.throws(()=>validateOperationalAgent({...agent('first'),kind:'bad kind'}),/inválido/);
  assert.throws(()=>validateOperationalAgent(agent('first',{chain:['first']})),/próprio/);
  assert.throws(()=>validateOperationalAgent(agent('first',{context:{historyMessages:7,toolIds:null}})),/Histórico/);
  assert.throws(()=>validateOperationalAgent(agent('first',{triggers:[]})),/acionamento/);
});
test('chains follow declared linear order and reject nested, disabled or cross-kind steps',()=>{
  const root=agent('first',{chain:['third','second']});
  const second=agent('second'),third=agent('third');
  assert.deepEqual(resolveOperationalChain([root,second,third],'first','event').map(item=>item.key),['first','third','second']);
  assert.throws(()=>resolveOperationalChain([root,second,{...third,chain:['second']}],'first','event'),/linear/);
  assert.throws(()=>resolveOperationalChain([root,second,{...third,kind:'finance'}],'first','event'),/linear/);
  assert.throws(()=>resolveOperationalChain([root,second,{...third,enabled:false}],'first','event'),/linear/);
  assert.throws(()=>resolveOperationalChain([{...root,triggers:['submission']},second,third],'first','event'),/acionamento/);
});
test('validation blocks missing criteria or output exceeding the configured ceiling',()=>{
  const selected=agent('first',{output:{maxChars:20,requiredPhrases:['Confirmado']}});
  assert.doesNotThrow(()=>validateOperationalOutput(selected,'confirmado'));
  assert.throws(()=>validateOperationalOutput(selected,'não verificado'),/critérios/);
  assert.throws(()=>validateOperationalOutput(selected,'Confirmado '.repeat(3)),/critérios/);
});

test('operational budget gates the actual envelope, counts prior calls and measures provider usage',()=>{
  const budget=validateOperationalBudget({maxInput:20,maxTotal:25,maxChainTotal:50,maxProviderCalls:1,outputReserve:5,providerReserve:2});
  const selected=agent('first',{budget});
  const estimated=operationalBudgetPlan(selected,selected,'Olá',[]);
  assert.equal(estimated.inputBytes,4);assert.equal(estimated.plan?.inputEstimate,6);assert.equal(estimated.plan?.outputReserve,5);
  assert.equal(estimated.plan?.stage,'operational-agent');
  const observed={status:'observed' as const,input:10,output:3,cachedInput:2};
  assert.equal(finalizeOperationalBudget(estimated,observed).status,'within_limit');
  assert.equal(finalizeOperationalBudget(estimated,{...observed,input:21}).status,'exceeded');
  assert.equal(finalizeOperationalBudget(estimated,{status:'unknown',input:null,output:null,cachedInput:null}).status,'unverified');
  assert.equal(operationalBudgetPlan(selected,selected,'a'.repeat(21),[]).status,'blocked');
  assert.equal(operationalBudgetPlan(selected,selected,'next',[{id:'previous',plan:estimated.plan,observed:{input:10,output:3,cachedInput:2,total:13},complete:true}]).status,'blocked');
  assert.throws(()=>validateOperationalAgent(agent('first',{triggers:['operation'],eventTypes:['rumo.task.completed']})),/evento/);
});
