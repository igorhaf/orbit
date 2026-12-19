import test from 'node:test';
import assert from 'node:assert/strict';
import { planDemand, planCoverage } from './plan.mjs';
import { execute as workflow } from './workflow.mjs';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const task = (id, file, dependsOn = []) => ({ id, files: [file], dependsOn, minutes: 30, tokens: 100 });
test('parallel recommendation requires savings in time and tokens, and honors the toggle', () => {
  const spec = { tasks: [task('a', 'src/a.ts'), task('b', 'src/b.ts')], singleAgentTokens: 300, coordinationMinutes: 5, coordinationTokens: 20 };
  assert.equal(planDemand(spec).recommendation, 'multiple_agents');
  assert.equal(planDemand({ ...spec, multipleAgents: false }).recommendation, 'single_agent');
  assert.equal(planDemand({ ...spec, singleAgentTokens: 200 }).recommendation, 'single_agent');
  assert.equal(planDemand({ ...spec, singleAgentTokens: undefined }).recommendation, 'single_agent');
  const three = planDemand({ ...spec, tasks: [...spec.tasks, task('c', 'src/c.ts')], singleAgentTokens: 500 });
  assert.equal(three.maxConcurrentWorkers, 2, 'Use the fewest workers that improve both estimates.');
});
test('overlapping writes and dependencies prevent unsafe parallel editing', () => {
  const overlap = planDemand({ tasks: [task('a', 'src/a.ts'), task('b', 'src/a.ts')], singleAgentTokens: 300 });
  assert.equal(overlap.recommendation, 'single_agent');
  assert.equal(overlap.collisions.length, 1);
  assert.throws(() => planDemand({ tasks: [task('a', 'a', ['b']), task('b', 'b', ['a'])] }), /cycle/);
  assert.throws(() => planDemand({ tasks: [task('a', 'src/a.ts')], writeScope: ['src/b.ts'] }), /write_scope/);
  assert.deepEqual(planDemand({ tasks: [task('child', 'child', ['parent']), task('parent', 'parent')], multipleAgents: false }).waves, [['parent'], ['child']]);
});

const coverage = { subRequirements: [
  { id: '1', title: 'Local validation', status: 'PARCIAL', remaining: 'Run checks' },
  { id: '2', title: 'Reviewed evidence', status: 'VALIDADO', remaining: null },
  { id: '3', title: 'Provider evaluation', status: 'PARCIAL', remaining: 'Measure quality' },
  { id: '4', title: 'New requirement', status: 'IMPLEMENTADO', remaining: 'Review' },
] };
const classification = { items: [
  { id: '1', classification: 'predominantly-deterministic', batch: 'checks' },
  { id: '2', classification: 'predominantly-deterministic', batch: 'checks' },
  { id: '3', classification: 'external-semantic' },
] };

test('coverage planning uses the current matrix, explicit strategy and deterministic batches', () => {
  const result = planCoverage(coverage, classification);
  assert.equal(result.validatedPercent, 25);
  assert.equal(result.deterministicPendingPercent, 33.3);
  assert.equal(result.conditionalCoveragePercent, 50);
  assert.equal(result.measuredTokenSavings, null);
  assert.deepEqual(result.deterministicBatches, [{id:'checks',requirements:['1']}]);
  assert.deepEqual(result.resolvedSinceClassification, ['2']);
  assert.deepEqual(result.reviewQueue, [{id:'3',classification:'external-semantic'},{id:'4',classification:'unclassified'}]);
  assert.throws(()=>planCoverage(coverage,{items:[{id:'unknown',classification:'predominantly-deterministic'}]}),/unknown/);
});

test('internal workflow can plan read-only coverage within its authorized project', async t => {
  const root=mkdtempSync(join(tmpdir(),'orbit-coverage-plan-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  mkdirSync(join(root,'project'),{recursive:true});mkdirSync(join(root,'.orbit/local/workflows'),{recursive:true});
  const matrixPath='project/coverage.json',strategyPath='project/classification.json';
  writeFileSync(join(root,matrixPath),JSON.stringify(coverage));writeFileSync(join(root,strategyPath),JSON.stringify({...classification,matrix:matrixPath}));
  writeFileSync(join(root,'outside.json'),JSON.stringify(coverage));
  async function action(id,args,command='plan',config={runtimes:[]},projectPath=join(root,'project')){
    const statePath=join(root,'.orbit/local/workflows',id+'.json');
    writeFileSync(statePath,JSON.stringify({schemaVersion:1,id,status:'prepared',mode:'read-only',permissions:['filesystem.read'],projectPath,actions:[]}));
    const inputFile=join(root,id+'.json');writeFileSync(inputFile,JSON.stringify({id,action:{command,args}}),{mode:0o600});
    const result=await workflow('workflow',['action','--input-file',inputFile],{root,config});
    return {result,state:JSON.parse(readFileSync(statePath,'utf8'))};
  }
  const allowed=await action('allowed',['--coverage',matrixPath,'--classification',strategyPath]);
  assert.equal(allowed.result.ok,true);assert.deepEqual(allowed.result.changedFiles,[]);assert.equal(allowed.state.actions[0].status,'inspected');assert.equal(allowed.result.result.conditionalCoveragePercent,50);
  writeFileSync(join(root,matrixPath),JSON.stringify({...coverage,requirements:[{id:'main',title:'Main requirement',status:'PARCIAL'}]}));
  writeFileSync(join(root,strategyPath),JSON.stringify({...classification,matrix:matrixPath,mainItems:[{id:'main',classification:'predominantly-deterministic',batch:'checks'}]}));
  const main=await action('main',['--coverage',matrixPath,'--classification',strategyPath,'--scope','main']);
  assert.equal(main.result.ok,true,JSON.stringify(main.result));assert.equal(main.result.result.scope,'main');assert.equal(main.result.result.total,1);assert.equal(main.result.result.conditionalCoveragePercent,100);
  assert.deepEqual(main.result.changedFiles,[]);
  const denied=await action('denied',['--coverage','outside.json','--classification',strategyPath]);
  assert.equal(denied.result.ok,false);assert.equal(denied.result.code,'scope-denied');
  const register='project/efficiency.json';
  const measurement={id:'local',scope:'same operations',unit:'operations',basis:'deterministic-count',before:3,after:1,evidence:[matrixPath]};
  writeFileSync(join(root,register),JSON.stringify({schemaVersion:1,measurements:[measurement]}));
  const efficiency=await action('efficiency',['efficiency','--spec',register],'metrics');
  assert.equal(efficiency.result.ok,true,JSON.stringify(efficiency.result));assert.equal(efficiency.result.result.measurements[0].reductionPercent,66.67);
  assert.deepEqual(efficiency.result.changedFiles,[]);assert.equal(efficiency.state.actions[0].command,'metrics');
  writeFileSync(join(root,register),JSON.stringify({schemaVersion:1,measurements:[{...measurement,evidence:['outside.json']}]}));
  const forbidden=await action('efficiency-denied',['efficiency','--spec',register],'metrics');
  assert.equal(forbidden.result.ok,false);assert.equal(forbidden.result.code,'scope-denied');
  const apiPath='project/apps/api/src',target=apiPath+'/rule.ts';
  mkdirSync(join(root,apiPath),{recursive:true});
  writeFileSync(join(root,target),'export const rule=1;');
  writeFileSync(join(root,apiPath,'consumer.ts'),"import {rule} from './rule'; export const value=rule;");
  const config={runtimes:[{id:'prod',app:'project'}]};
  const dependencies=await action('dependencies',['--dependencies','--path',target],'catalog',config);
  assert.equal(dependencies.result.ok,true,JSON.stringify(dependencies.result));
  assert.equal(dependencies.result.result.neighborhood.incomingCount,1);
  assert.deepEqual(dependencies.result.changedFiles,[]);
  assert.equal(dependencies.state.actions[0].command,'catalog');
  const dependencyDenied=await action('dependencies-denied',['--dependencies','--path','outside.json'],'catalog',config);
  assert.equal(dependencyDenied.result.ok,false);assert.equal(dependencyDenied.result.code,'scope-denied');
  const knowledgeConfig={runtimes:[{id:'dev',app:'project'}]};
  const reviewDenied=await action('knowledge-denied',['review-plan','--all'],'knowledge',knowledgeConfig);
  assert.equal(reviewDenied.result.code,'scope-denied');
  const review=await action('knowledge-allowed',['review-plan','--all'],'knowledge',knowledgeConfig,root);
  assert.equal(review.result.ok,true,JSON.stringify(review.result));assert.equal(review.result.result.operation,'knowledge-review-plan');
  assert.deepEqual(review.result.changedFiles,[]);

});


test('main coverage strategy is distinct from the legacy sub-requirement count',()=>{
 const matrix={...coverage,requirements:[{id:'1',title:'Entire goal',status:'PARCIAL',remaining:'Integrate'},{id:'2',title:'CI',status:'VALIDADO'}]};
 const strategies={...classification,mainItems:[{id:'1',classification:'mixed'}]};
 const main=planCoverage(matrix,strategies,'main'),sub=planCoverage(matrix,strategies,'sub');
 assert.equal(main.scope,'main');assert.equal(main.total,2);assert.equal(main.validatedPercent,50);assert.equal(main.deterministicPendingPercent,0);
 assert.equal(sub.scope,'sub');assert.equal(sub.total,4);assert.equal(sub.validatedPercent,25);
 assert.throws(()=>planCoverage(matrix,classification,'main'),/explicit classifications/);
});
