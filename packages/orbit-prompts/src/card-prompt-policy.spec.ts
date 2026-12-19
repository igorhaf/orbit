import assert from 'node:assert/strict';
import {test} from 'node:test';
import {defaultContextCompilerPolicy} from '../../execution/context-compiler';
import {planCardPrompt} from './card-prompt-policy';

test('prompt turns select their own budget stage and apply cumulative limits',()=>{
  const input={config:{token_budget:{max_total:200000,stages:{'prompt-resume':{max_total:1}}}},action:'implement-feature',model:'fixture',catalog:[{id:'fixture',name:'Fixture',version:'1',reasoningEfforts:['medium'],defaultReasoningEffort:'medium',isDefault:true}],material:'Test',writeScope:[],compilerPolicy:defaultContextCompilerPolicy(),previousAttempts:[],budgetEnabled:true};
  const question=planCardPrompt({...input,stage:'prompt-question'});
  assert.equal(question.tokenBudget?.stage,'prompt-question');
  assert.equal(question.tokenBudget?.limits.total,200000);
  assert.equal(planCardPrompt(input).tokenBudget?.stage,'prompt');
  assert.throws(()=>planCardPrompt({...input,stage:'prompt-resume',previousRouting:question.modelRouting}),/excede/);
});
