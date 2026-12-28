import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {analyzeImpact,inspectImpactGraph} from './catalog.mjs';
import {assessValue,valueInventory} from './architecture/value-gate.mjs';
import {impactDigest} from './impact-evidence.mjs';
import {execute as integration,inspectIntegration} from './integration-gate.mjs';
import {execute as delivery} from './knowledge.mjs';
import {execute as verify} from './verify.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const adrPath='docs/architecture/value/value-test.json';
const core='packages/orbit-core/src/';
const forge='forge/app/apps/api/src/';
function fixture(t,toolOnly=false){
  const root=mkdtempSync(join(tmpdir(),'orbit-value-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const write=(path,body)=>{mkdirSync(dirname(join(root,path)),{recursive:true});writeFileSync(join(root,path),body);};
  const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  const config={schemaVersion:1,runtimes:[{id:'dev',app:'forge/app'},{id:'prod',app:'workspace/app'},{id:'fixture',app:'products/fixture/app'}],
    sharedPackages:[{id:'core',path:'packages/orbit-core',files:[{source:'src/size.ts',target:'apps/api/src/size.ts'}]}]};
  git('init','-q');
  const original='export function size(value:string):number {return value.length;}';
  write(core+'size.ts',original);
  write(core+'port.ts',"export const key='public';");
  for(const {app} of config.runtimes){
    write(app+'/apps/api/src/size.ts',original);
    write(app+'/apps/api/src/size.spec.ts',"import {size} from './size'; size('x');");
    write(app+'/apps/api/core-version.json','{"version":"1.0.0","pluginApiVersion":1}');
    write(app+'/apps/api/package.json','{"scripts":{"test":"node --test"}}');
    write(app+'/apps/api/tsconfig.json','{}');
  }
  if(toolOnly){
    config.sharedPackages=[];
    for(const runtime of config.runtimes)
      write(runtime.app+'/orbit.shared-lock.json',JSON.stringify({schemaVersion:1,runtime:runtime.id,packages:[]},null,2)+'\n');
  }
  write('orbit.workspace.json',JSON.stringify(config));
  if(!toolOnly)write('packages/orbit-core/package.json',JSON.stringify({name:'core',version:'1.0.0',orbit:{files:config.sharedPackages[0].files}}));
  write('.gitignore','.orbit/\n');
  git('add','.');
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  function inspect(paths){
    const graph=valueInventory();
    const candidate={head:git('rev-parse','HEAD'),files:paths.map(path=>({path,state:'present',mode:420,sha256:digest(readFileSync(join(root,path)))}))};
    const impact=inspectImpactGraph(root,config,paths,{reference:candidate.head,graph});
    const options={root,config,graph,candidate,impact,milestone:'value-test'};
    return {options,decision:assessValue(options)};
  }
  return {write,inspect,root,config,git};
}

test('N04 product responsibility and AI adapters are redirected out of Core and Forge',t=>{
  const {write,inspect}=fixture(t);
  const paths=[core+'pricing.ts',forge+'rule.ts',core+'prompt.ts'];
  write(paths[0],"import '@orbit/fixture-invoices'; export const amount=1;");
  write(paths[1],"export function calculateExampleATax(){return 10;}");
  write(paths[2],"import 'openai'; export const adapter=1;");
  const {decision}=inspect(paths);
  assert.equal(decision.status,'blocked');
  for(const path of paths)assert.ok(decision.blockers.some(b=>b.path===path&&b.suggested===(path===paths[2]?'extension':'product')),JSON.stringify(decision.blockers));
  assert.ok(decision.blockers.some(b=>b.code==='reviewed-adr-required'));
});

test('N05 reusable primitive requires current ADR, consumers, verified tests, budget and separate review',t=>{
  const {write,inspect}=fixture(t),path=core+'size.ts';
  write(path,'export function size(value:string):number {return value.trim().length;}');
  const {decision,options}=inspect([path]);
  const {impact}=options;
  assert.equal(decision.status,'blocked');
  assert.ok(decision.tests.length>0);
  assert.equal(impactDigest(impact),impactDigest(analyzeImpact(options.root,options.config,[path],{reference:'HEAD'})));
  const entry={path,destination:'core',domain:'agnostic',consumers:['dev','prod'],privileged:false,reuse:'distinct',
    responsibility:'Measure normalized input size',benefit:'Consistent byte budget',alternatives:'Reuse existing normalization port',
    security:'No material in logs',risk:'Whitespace at boundaries',automation:'Pure deterministic function',
    compatibility:'Same required string argument',release:'Patch with projection verification',lifecycle:'Pure function without mutable state',
    resources:'Single pass per request',justification:'Whitespace is removed before counting',
    cost:{applicable:true,method:'Synthetic input length',unit:'bytes',before:16,after:12,limit:16}};
  const adr={schema:'orbit.architecture-value/1',baseline:decision.baseline,subject:decision.subject,author:'engineer-a',reviewer:'operator-b',changes:[entry]};
  const checks=['plugin-compatibility',...decision.consumers.map(id=>id+':unit:affected')].map(id=>({id,status:'passed',evidenceHash:digest(id)}));
  const report={status:'completed',functionalReviewCurrent:true,manifest:{functionalReview:{reviewer:'operator-b'},requirements:[{evidence:[]}]}};
  function run(){
    const bytes=JSON.stringify(adr);write(adrPath,bytes);
    report.manifest.requirements[0].evidence=[{verified:true,path:adrPath,hash:digest(bytes)}];
    return assessValue({...options,checks,report});
  }
  const accepted=run();
  assert.deepEqual(accepted.blockers,[]);
  assert.equal(accepted.promotionAuthority,false);
  assert.equal(accepted.changes[0].deltaBytes,7);
  const rejects=code=>assert.ok(run().blockers.some(row=>row.code===code),code);
  entry.cost.after=17;rejects('measurement-or-budget-invalid');entry.cost.after=12;
  entry.reuse='equivalent';rejects('reuse-or-review');entry.reuse='distinct';
  entry.privileged=true;rejects('privileged-approval-required');entry.privileged=false;
  adr.author='OPERATOR-B';rejects('independent-review-required');adr.author='engineer-a';
  adr.subject='stale';rejects('stale-value-evidence');adr.subject=decision.subject;
  checks.pop();rejects('affected-tests-required');
  write(adrPath,'{}');
  assert.ok(assessValue({...options,report,checks}).blockers.some(b=>b.code==='invalid-adr'));
});

test('N06 actual cycle and changed public signature block with consumers and selected tests',t=>{
  const {write,inspect}=fixture(t),path=core+'size.ts';
  write(path,"import './port'; export function size(value:number):number {return value;}");
  write(core+'port.ts',"import './size'; export const key='public';");
  const {decision}=inspect([path,core+'port.ts']);
  assert.ok(decision.blockers.some(b=>b.code==='dependency-cycle'));
  assert.ok(decision.blockers.some(b=>b.code==='breaking-contract'));
  assert.ok(decision.tests.includes(forge+'size.spec.ts'));
  assert.ok(decision.consumers.includes('prod'));
});


test('IG inspects changed product literals before authorization and preserves the working tree',async t=>{
  const {root,config,write,git}=fixture(t),path=core+'size.ts';
  write(path,"export function size(value:string):number {return value==='fixture'?42:value.length;}");
  const context={root,config},milestone='value-test';
  const before=git('status','--porcelain');
  const preview=await integration('integration',['value','--milestone',milestone,'--files',path],context);
  assert.equal(preview.decision,'proposal');
  assert.ok(preview.blockers.some(row=>row.suggested==='product'));
  assert.equal(git('status','--porcelain'),before);
  await delivery('delivery',['init','--milestone',milestone,'--runtime','dev','--requirement','Delta','--acceptance','Required evidence'],context);
  const receipt=await inspectIntegration({milestone,files:[path]},context);
  assert.equal(receipt.decision,'blocked');
  assert.equal(receipt.architectureValue.subject,preview.subject);
  assert.ok(receipt.blockers.some(b=>b.code==='wrong-owner'));
  assert.equal(receipt.promotionReady,false);
});

test('N06 self imports, missing ports and private implementations cannot hide behind review',t=>{
  const {write,inspect}=fixture(t);
  const path=core+'port.ts';
  write(path,"import './port'; import './gone'; import '../../../forge/app/apps/api/src/plugins/specialized/impl';");
  write(forge+'plugins/specialized/impl.ts','export const feature=1;');
  const {decision}=inspect([path,forge+'plugins/specialized/impl.ts']);
  const codes=decision.blockers.map(b=>b.code);
  assert.ok(codes.includes('dependency-cycle'));
  assert.ok(codes.includes('unresolved-dependency'));
  assert.ok(codes.includes('dependency-boundary'));
});

test('N05 engineering automation maps to a local tool and the actual delivery report checks its ADR',async t=>{
  const {write,root,config,git}=fixture(t,true);
  const path='tools/orbit/measure.mjs',milestone='value-test',context={root,config};
  write(path,'export const measure = input => input.length;');
  write('tools/orbit/measure.test.mjs',"import {measure} from './measure.mjs'; if(measure('aa')!==2) throw new Error();");
  const files=[path,'tools/orbit/measure.test.mjs'];
  const result=await integration('integration',['value','--milestone',milestone,'--files',files.join(',')],context);
  assert.equal(result.changes[0].destination,'tool');
  assert.ok(result.tests.includes(files[1]));
  assert.equal(result.promotionAuthority,false);
  const adr={schema:'orbit.architecture-value/1',baseline:git('rev-parse','HEAD'),subject:result.subject,
    author:'engineer-a',reviewer:'operator-b',changes:[]};
  write(adrPath,JSON.stringify(adr));
  await delivery('delivery',['init','--milestone',milestone,'--runtime','dev','--requirement','Budget','--acceptance','Check subject'],context);
  await delivery('delivery',['evidence','--milestone',milestone,'--requirement','R1','--file',adrPath,'--note','Scope incomplete'],context);
  const resultGate=await inspectIntegration({milestone,files:[...files,adrPath].sort()},context);
  assert.ok(resultGate.blockers.some(b=>b.code==='adr-scope-mismatch'));
  assert.ok(resultGate.blockers.some(b=>b.code==='independent-review-required'));
  assert.equal(resultGate.architectureValue.subject,result.subject);
  assert.equal(resultGate.decision,'blocked');
  const assessment={destination:'tool',domain:'engineering',privileged:false,reuse:'distinct',
    responsibility:'Measure local fixture size',benefit:'Repeatable per-input count',alternatives:'Existing package includes the host SDK',
    security:'Strings stay local',risk:'Non-ASCII content',automation:'Count UTF16 units locally',
    compatibility:'New command with explicit input',release:'Tool only patch',lifecycle:'One call per fixture',
    resources:'No retained state',justification:'Contract restricted to string input',
    cost:{applicable:true,method:'Count UTF16 units over fixture',unit:'operations',before:2,after:1,limit:2}};
  adr.changes=files.map(path=>({...assessment,path}));
  write(adrPath,JSON.stringify(adr));
  write('scripts/verify-plugin-compatibility.mjs', "import assert from 'node:assert/strict'; import {measure} from '../tools/orbit/measure.mjs'; assert.equal(measure(''),0);");
  // Bind the script as part of the candidate too.
  const candidate=[...files,'scripts/verify-plugin-compatibility.mjs',adrPath].sort();
  const args=['--milestone',milestone,'--files',candidate.join(',')];
  const revised=await integration('integration',['value',...args],context);
  adr.subject=revised.subject;
  write(adrPath,JSON.stringify(adr));
  git('add','--',...candidate);
  const report=await verify('check',['--files',candidate.join(','),'--run','--no-cache'],context);
  assert.equal(report.verificationStatus,'passed');
  write('.orbit/local/verifications.json',JSON.stringify(report));
  await delivery('delivery',['import-check','--milestone',milestone,'--report','.orbit/local/verifications.json'],context);
  await delivery('delivery',['evidence','--milestone',milestone,'--requirement','R1','--file',adrPath,'--note','Local fixture evidence'],context);
  await delivery('delivery',['review','--milestone',milestone,'--reviewer','operator-b','--note','Reviewed isolated fixture only','--write'],context);
  const receipt=await inspectIntegration({milestone,files:candidate},context);
  assert.deepEqual(receipt.architectureValue.blockers,[]);
  assert.equal(receipt.decision,'approved',JSON.stringify(receipt.blockers));
  assert.equal(receipt.promotionReady,false);
  const staged=await integration('integration',['authorize-index','--milestone',milestone],context);
  assert.equal(staged.decision,'approved',JSON.stringify(staged.blockers));
  assert.equal(staged.stagedTree,git('write-tree'));
  assert.equal(staged.architectureValue.subject,revised.subject);
  assert.equal(staged.promotionReady,false);
  write(path,'export const measure = () => 42;');
  const stale=await inspectIntegration({milestone,files:candidate},context);
  assert.equal(stale.decision,'blocked');
  assert.ok(stale.blockers.some(row=>row.code==='stale-value-evidence'));

});

test('N06 a new exported signature with consumers cannot be treated as a body-only proof',t=>{
  const {write,inspect}=fixture(t);
  write(core+'size.ts',"export function size(value:string,required:number):number {return value.length;}");
  const {decision}=inspect([core+'size.ts']);
  assert.ok(decision.blockers.some(b=>b.code==='breaking-contract'));
  assert.ok(decision.changes[0].publicChanges.some(s=>s.name==='size'&&s.signatureChanged));
  assert.ok(decision.tests.includes(forge+'size.spec.ts'));
});

test('N06 Forge coordinates an extension via a contract and refuses private module imports',t=>{
  const {write,inspect}=fixture(t),host=forge+'coordinate.ts';
  write(forge+'plugins/connector/contract.ts','export interface Port { ready():boolean }');
  write(forge+'plugins/connector/impl.ts','export const store = new Map();');
  write(host,"import type {Port} from './plugins/connector/contract'; export const ready=(p:Port)=>p.ready();");
  const viaPort=inspect([host]).decision;
  assert.ok(!viaPort.blockers.some(b=>b.code==='host-implementation-leak'));
  assert.ok(viaPort.changes[0].dependencies.includes(forge+'plugins/connector/contract.ts'));
  write(host,"import {store} from './plugins/connector/impl'; export const ready=()=>store.size>0;");
  const direct=inspect([host]).decision;
  assert.ok(direct.blockers.some(b=>b.code==='host-implementation-leak'&&b.suggested==='extension'));
});

test('N05 same export name is a review lead and projection copies are not independent authors',t=>{
  const {write,inspect}=fixture(t);
  write(core+'first.ts','export const calculate = (s:string)=>s.trim();');
  write(core+'other.ts','export const calculate = (n:number)=>2*n;');
  const {decision}=inspect([core+'first.ts',core+'other.ts']);
  for(const item of decision.changes)assert.deepEqual(item.similarExports,['calculate']);
  assert.ok(!decision.blockers.some(b=>b.code==='reuse-or-review'));
});

test('N05 reviewed baseline discovery reports reusable names without claiming equivalence',t=>{
  const {write,inspect}=fixture(t);
  const alternate=core+'alternate.ts';
  write(alternate,'export function size(value:string){return value.length+2;}');
  const {decision}=inspect([alternate]);
  assert.ok(decision.existingCandidates.includes(core+'size.ts'),JSON.stringify(decision.blockers));
  assert.equal(decision.changes[0].publicChanges[0].name,'size');
  assert.equal(decision.status,'blocked');
});

test('N09 the same placement decision blocks impact, PCE, DSR, validation and integration until repair',async t=>{
  const {execute:pce}=await import('./consistency.mjs');
  const {execute:dsr,applyDesiredState,desiredFromWorkspace}=await import('./desired-state.mjs');
  const {root,config,write,git}=fixture(t,true);
  const path=forge+'policy.ts', context={root,config}, args=['--files',path], milestone='value-test';
  const data="export const rule = 'fixture';";
  write(path,data);
  const impact=analyzeImpact(root,config,[path],{reference:'HEAD'});
  const boundary=impact.structural.boundary;
  assert.equal(impact.ok,false);
  assert.deepEqual(boundary.proposals,[{path,destination:'product'}]);
  assert.ok(boundary.blockers.some(item=>item.code==='wrong-owner'));
  const consistency=await pce('pce',['inspect',...args],context);
  const desired=await dsr('dsr',['inspect',...args],context);
  const validation=await verify('check',[...args,'--run'],context);
  await delivery('delivery',['init','--milestone',milestone,'--runtime','dev','--requirement','Isolate','--acceptance','Required evidence'],context);
  git('add',path);
  const receipt=await inspectIntegration({milestone,files:[path],index:true},context);
  assert.ok(receipt.stagedTree);
  for(const report of [consistency,desired,validation,receipt])assert.equal(report.ok,false);
  for(const report of [consistency,desired,validation,receipt.impact])assert.equal(report.impactDigest,impactDigest(impact));
  assert.deepEqual(consistency.impact.structural.boundary,boundary);
  assert.equal(desired.state,'BLOCKED_BY_BOUNDARY');
  await assert.rejects(applyDesiredState(desiredFromWorkspace(config),desired,context,()=>assert.fail('no apply')),/ownership/);
  assert.equal(validation.verificationStatus,'blocked');
  assert.ok(validation.checks.every(item=>item.status==='planned'));
  assert.ok(receipt.blockers.some(item=>item.code==='wrong-owner'));
  assert.equal(receipt.promotionReady,false);
  write(path,'export const rule = (adapter:()=>string) => adapter();');
  write('products/fixture/app/apps/api/src/policy.ts',data);
  const repaired=await pce('pce',['inspect',...args],context);
  assert.equal(repaired.impact.structural.boundary.status,'review');
  assert.notEqual(repaired.impactDigest,consistency.impactDigest);
  const next=await inspectIntegration({milestone,files:[path]},context);
  assert.ok(!next.blockers.some(item=>item.code==='wrong-owner'));
  assert.ok(next.blockers.some(item=>item.code==='reviewed-adr-required'));
  assert.equal(next.promotionReady,false);
});
