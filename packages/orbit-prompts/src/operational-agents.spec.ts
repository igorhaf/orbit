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
  assert.throws(()=>validateOperationalAgent(agent('first',{triggers:['operation'],eventTypes:['fixture.task.completed']})),/evento/);
});

import {OperationalAgentUseCases} from '../../application/operational-agents';
import type {AgentStore,AgentHost} from '../../ports/operational-agents';

for (const loss of ['start','budget','finishStep','none']) {
  test('operational step ownership and concurrent budget claims — '+loss, async()=>{
    let budgets=0,dispatches=0,completed=0,failed=0;
    const store:Partial<AgentStore>={
      lookup:async()=>null,create:async()=>true,
      start:async()=>loss!=='start',
      budget:async()=>{budgets++;return loss!=='budget'},
      finishStep:async()=>loss!=='finishStep',
      finish:async()=>{completed++;return true},
      fail:async()=>{failed++}
    };
    const host:AgentHost={invalid(message){throw new Error(message)},seal:()=> 'protected',open(){throw new Error('unexpected replay')}};
    const service=new OperationalAgentUseCases(store as AgentStore,host);
    const run=service.execute({
      ownerId:'owner',namespace:'fixture',key:'first',trigger:'submission',requestKey:'key',question:'test',agents:[agent('first')],
      selectModel:()=>({model:'fixture',effort:'low'}),authorize:async()=>{},authorizeReplay:async()=>{},
      async invoke(_agent,_model,_previous,_index,_run,grant){
        const [first,second]=await Promise.allSettled([grant('test'),grant('test')]);
        assert.equal(second.status,'rejected');
        if(first.status==='rejected')throw first.reason;
        dispatches++;
        return {output:'ok',tools:[],usage:{status:'observed',input:4,output:1,cachedInput:0}};
      }
    });
    if(loss==='none')assert.equal((await run).budget?.providerCalls,1);
    else await assert.rejects(run,/continuidade/);
    assert.equal(budgets,loss==='start'?0:1);
    assert.equal(dispatches,loss==='none'||loss==='finishStep'?1:0);
    assert.equal(completed,loss==='none'?1:0);
    assert.equal(failed,loss==='none'?0:1);
  });
}
