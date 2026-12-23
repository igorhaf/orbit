import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {fileURLToPath} from 'node:url';
import {analyzeStructuralDiff,sourceSymbols} from './diff-analysis.mjs';
import {impactObservation} from './architecture-observation.mjs';
const ts=createRequire(new URL('../../forge/app/package.json',import.meta.url))('typescript');

test('structural analysis distinguishes signatures and implementations, preserves hashes, and excludes sensitive content',t=>{
 const root=mkdtempSync(resolve(tmpdir(),'orbit-diff-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const write=(name,text)=>{const path=resolve(root,name);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,text);};
 const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
 git('init','--quiet');write('feature.ts','export function calculate(value:number):number { return value+1 }\nexport class Service { run(x:number):number { return x } private secret(){return "private-old"} }\nexport const limit=3;');
 write('removed.ts','export interface Before {value:number}');write('sql/migrations/001_base.sql','CREATE TABLE example (id integer);');write('format.ts','export function same(x:number){return x+1}');write('.env','SECRET=private');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
 write('feature.ts','export function calculate(value:number):number { return value+2 }\nexport class Service { run(x:string):number { return x.length } private secret(){return "private-new"} }\nexport const limit=4;');rmSync(resolve(root,'removed.ts'));write('added.ts','export type After = {value: string};');write('sql/migrations/001_base.sql','CREATE TABLE example (id bigint);');write('format.ts','// comment\nexport function same( x: number ) { return x + 1; }');write('broken.ts','export function (');
 const result=analyzeStructuralDiff(root,['feature.ts','removed.ts','added.ts','sql/migrations/001_base.sql','format.ts','.env','broken.ts'],ts);
 const feature=result.files.find(f=>f.path==='feature.ts');assert.equal(result.status,'partial');assert.equal(feature.change,'modified');assert.match(feature.baselineHash,/^[a-f0-9]{64}$/);const calculate=feature.symbols.find(s=>s.name==='calculate');assert.equal(calculate.signatureChanged,false);assert.equal(calculate.implementationChanged,true);assert.equal(calculate.contractChanged,false);assert.equal(calculate.behaviorStatus,'classified');assert.ok(calculate.behavior.some(change=>change.category==='returns'));assert.equal(feature.symbols.find(s=>s.name==='Service.run').contractChanged,true);assert.equal(feature.symbols.find(s=>s.name==='Service.secret').exported,false);assert.equal(feature.symbols.find(s=>s.name==='limit').contractRequiresReview,true);
 assert.equal(result.files.find(f=>f.path==='removed.ts').symbols[0].change,'removed');assert.equal(result.files.find(f=>f.path==='added.ts').symbols[0].change,'added');assert.ok(result.files.find(f=>f.path==='sql/migrations/001_base.sql').risks.includes('applied-migration-ledger-review'));assert.deepEqual(result.files.find(f=>f.path==='format.ts').symbols,[]);assert.equal(result.files.find(f=>f.path==='.env').reason,'excluded-path');assert.equal(result.files.find(f=>f.path==='broken.ts').reason,'source-parse-failed');assert.ok(!JSON.stringify(result).includes('private-new'));
});

test('overloads and re-exported local declarations remain distinguishable',()=>{
 const symbols=sourceSymbols(ts,'contract.ts','function f(x:number):number; function f(x:string):string; function f(x:unknown){return x}; export {f}');
 assert.equal(symbols.get('function:f').exported,true);assert.equal(symbols.get('function:f').lines.length,3);assert.ok(symbols.has('module:module.exports'));
});

test('framework endpoint decorators identify public HTTP contracts without export modifiers',()=>{
 const result=sourceSymbols(ts,'controller.ts',"@Controller('items') class Items { @Get(':id') find(@Param('id') id:string):string{return id;} }");
 assert.equal(result.get('class:Items').contractSurface,'framework-endpoint');
 const method=result.get('MethodDeclaration:Items.find');assert.equal(method.exported,false);assert.equal(method.contractSurface,'framework-endpoint');assert.equal(method.implicitContract,true);
});


test('behavior review distinguishes condition, calls, assignments and error handling without literals',t=>{
 const root=mkdtempSync(resolve(tmpdir(),'orbit-behavior-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});git('init','--quiet');
 const path=resolve(root,'feature.ts');writeFileSync(path,'export async function run(x:number) { if(x>10){ throw new Error("private-before") } let count=1; await record(count); return count; }');git('add','feature.ts');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
 writeFileSync(path,'export async function run(x:number) { if(x>=10){ throw new Error("private-after") } let count=2; await publish(count); return count+1; }');
 const result=analyzeStructuralDiff(root,['feature.ts'],ts),symbol=result.files[0].symbols.find(row=>row.name==='run');
 assert.equal(symbol.behaviorStatus,'classified');assert.deepEqual(new Set(symbol.behavior.map(change=>change.category)),new Set(['conditions','returns','errors','calls','assignments','asyncControl']));assert.equal(result.summary.behavioralChanges,1);assert.equal(result.summary.behaviorUnclassified,0);assert.equal(result.summary.behaviorCategories.conditions,1);assert.doesNotMatch(JSON.stringify(result),/private-before|private-after/);
});

test('primitive partitions prove precise return effects and guard changes, with complex effects retained for review',t=>{
 const root=mkdtempSync(resolve(tmpdir(),'orbit-predicate-diff-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});git('init','--quiet');
 const before=`
 export function access(n:number):boolean { return n > 10; }
 export function same(flag:boolean):boolean { if(flag)return true; return false; }
 export function finite(role:'private-fixture-a'|'private-fixture-b') { return role==='private-fixture-a'; }
 export function nan(n:number){return !(n<0);}
 export function value(flag:boolean){return flag?'private-before':'unchanged';}
 export function guarded(n:number){if(n>10)throw new Error('private-error');return save(n);}
 export function opaque(n:number){if(check(n))return true;return save(n);}
 export function cross(a:number,b:number){return a<b;}
 export function adjacent(n:number){return n>1;}
 `;
 const after=`
 export function access(n:number):boolean { return n >= 10; }
 export function same(flag:boolean):boolean { return flag; }
 export function finite(role:'private-fixture-a'|'private-fixture-b') { return role==='private-fixture-b'; }
 export function nan(n:number){return n>=0;}
 export function value(flag:boolean){return flag?'private-after':'unchanged';}
 export function guarded(n:number){if(n>=10)throw new Error('private-error');return save(n);}
 export function opaque(n:number){if(check(n+1))return true;return save(n);}
 export function cross(a:number,b:number){return a<=b;}
 export function adjacent(n:number){return n>=1.0000000000000002;}
 `;
 const write=text=>{writeFileSync(resolve(root,'feature.ts'),text);writeFileSync(resolve(root,'projected.ts'),text);};
 write(before);git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');write(after);
 const result=analyzeStructuralDiff(root,['feature.ts','projected.ts'],ts);
 const find=name=>result.files[0].symbols.find(s=>s.name===name).semantic;
 assert.deepEqual([find('access').effect,find('access').changedCases],['expanded',1]);
 assert.equal(find('same').effect,'equivalent');assert.equal(find('finite').effect,'mixed');
 assert.deepEqual([find('nan').effect,find('nan').changedCases],['narrowed',1]);
 assert.equal(find('value').effect,'output_changed');assert.equal(find('adjacent').effect,'equivalent');
 assert.equal(find('guarded').status,'review_required');assert.equal(find('guarded').guards[0].effect,'expanded');
 assert.equal(find('opaque').status,'review_required');assert.equal(find('opaque').guards,undefined);
 assert.equal(find('cross').status,'review_required');
 assert.equal(result.summary.semanticAnalysis.proved,12);assert.equal(result.summary.semanticAnalysis.reviewRequired,6);
 assert.equal(result.summary.semanticAnalysis.guardProofs,2);assert.equal(result.summary.semanticAnalysis.parsedPairs,1);assert.equal(result.summary.semanticAnalysis.reusedPairs,1);
 assert.equal(result.semanticReview.groups,3);assert.equal(result.semanticReview.avoidedReviews,3);assert.ok(result.semanticReview.entries.every(entry=>entry.pathCount===2));
 assert.doesNotMatch(JSON.stringify(result),/private-fixture|private-before|private-after|private-error/);
});

test('primitive comparison abstains on changed parameter domains, effectful branches and oversized partitions',t=>{
 const root=mkdtempSync(resolve(tmpdir(),'orbit-predicate-limit-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});git('init','--quiet');
 const path=resolve(root,'feature.ts');const names=['a','b','c','d'];
 const many=operator=>`function large(${names.map(n=>`${n}:number`).join(',')}){return ${names.flatMap(n=>[1,2,3,4].map(v=>`(${n}${operator}${v})`)).join('||')}}`;
 writeFileSync(path,`${many('>')}\nfunction domain(a:'x'|'y'){return a==='x'}\nfunction changedGuard(a:number){if(a>0)return save(a);return false}`);
 git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
 writeFileSync(path,`${many('>=')}\nfunction domain(a:'x'|'z'){return a==='x'||a==='z'}\nfunction changedGuard(a:number){if(a>=0)return other(a);return false}`);
 const result=analyzeStructuralDiff(root,['feature.ts'],ts);const find=name=>result.files[0].symbols.find(s=>s.name===name).semantic;
 assert.equal(find('large').reason,'partition-limit');assert.equal(find('domain').reason,'parameter-domain-changed');assert.equal(find('changedGuard').guards,undefined);
 assert.equal(result.summary.semanticAnalysis.reviewRequired,3);
});

test('single evaluated operand comparisons give scoped evidence without claiming full object or call behavior',t=>{
 const root=mkdtempSync(resolve(tmpdir(),'orbit-operand-proof-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});git('init','--quiet');const path=resolve(root,'feature.ts');
 writeFileSync(path,"function guard(record:unknown){if(readStatus(record)==='private-old')return finish();return wait()}\nfunction returnCheck(record:unknown){return readStatus(record)!=='private-old'}\nfunction unrelated(record:unknown){return readStatus(record)==='private-old'}");
 git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
 writeFileSync(path,"function guard(record:unknown){if(readStatus(record)==='private-new')return finish();return wait()}\nfunction returnCheck(record:unknown){return readStatus(record)!=='private-new'}\nfunction unrelated(record:unknown){return differentStatus(record)==='private-new'}");
 const result=analyzeStructuralDiff(root,['feature.ts'],ts);const find=name=>result.files[0].symbols.find(s=>s.name===name).semantic;
 assert.equal(find('guard').status,'review_required');assert.equal(find('guard').guards[0].scope,'guard-comparison-evaluated-operand');assert.equal(find('guard').guards[0].effect,'mixed');assert.equal(find('guard').guards[0].operandDomain,'all-strict-equality-values');
 assert.equal(find('returnCheck').status,'review_required');assert.equal(find('returnCheck').guards[0].scope,'return-comparison-evaluated-operand');assert.equal(find('unrelated').guards,undefined);
 assert.doesNotMatch(JSON.stringify(result),/private-old|private-new|readStatus\(record\)/);
});

test('switch dispatch and finite comparisons preserve exact boundaries and abstain on effects', t => {
  const root = mkdtempSync(resolve(tmpdir(), 'orbit-dispatch-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const git = (...args) => execFileSync('git', args, {cwd:root, stdio:'pipe'});
  git('init', '--quiet');
  const path = resolve(root, 'dispatch.ts');
  writeFileSync(path, `
    function tier(x:string){return x==='private-a'||x==='private-b'}
    function count(x:number){return x===1}
    function nested(x:number,y:number){return x===1&&y!==2}
    function cutoff(x:number,k:2|4){return x<k}
    function match(x:string,k:'a'|'b'){return false}
    function dynamic(x:number){return false}
    function missing(x:number){return true}
    function mutable(x:number){return true}
    function forward(x:number){return true}
    function late(x:number){x=load();if(x>0)return true;return false}
  `);
  git('add', '.');
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  writeFileSync(path, `
    function tier(x:string){
      const alias=x, key=alias, accepted=true;
      switch(key){case 'private-a': case 'private-b':return accepted;default:break}
      return false
    }
    function count(x:number){switch(x){case 1:return true;default:case 2:return false;case 1:return false}}
    function nested(x:number,y:number){
      switch(x){case 1:switch(y){case 2:break;default:return true}return false;default:break}
      return false
    }
    function cutoff(x:number,k:2|4){const limit=k;return limit>=x}
    function match(x:string,k:'a'|'b'){return x===k}
    function dynamic(x:number){switch(x){case load():return true;default:return false}}
    function missing(x:number){switch(x){case 1:return true}}
    function mutable(x:number){let alias=x;return alias>0}
    function forward(x:number){const alias=later,later=x;return alias>0}
    function late(x:number){x=load();if(x>=0)return true;return false}
  `);
  const result = analyzeStructuralDiff(root, ['dispatch.ts'], ts);
  const proof = name => result.files[0].symbols.find(symbol => symbol.name === name).semantic;
  for (const name of ['tier','count','nested']) assert.equal(proof(name).effect, 'equivalent', name);
  for (const name of ['cutoff','match']) {
    assert.equal(proof(name).effect, 'expanded', name);
    assert.equal(proof(name).changedCases, 2, name);
  }
  for (const name of ['dynamic','missing','mutable','forward','late']) {
    assert.equal(proof(name).status, 'review_required', name);
  }
  assert.equal(proof('late').guards[0].scope, 'guard-comparison-evaluated-operand');
  assert.equal(result.semanticReview.groups, 5);
  assert.doesNotMatch(JSON.stringify(result), /private-a|private-b/);
});

test('unchanged declarations relocated between modules share a review without approving bindings or contracts',t=>{
  const root=mkdtempSync(resolve(tmpdir(),'orbit-relocation-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>{const file=resolve(root,path);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,body);};
  const moved="export function calculate(x:number):number { return lookup(x,'private-binding-fixture'); }";
  for(const prefix of ['canonical','projection'])write(`${prefix}/old.ts`, `import {lookup} from './old-binding';\n${moved}\nexport function retained(){return false;}`);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  for(const prefix of ['canonical','projection']){
    write(`${prefix}/old.ts`, "export {calculate} from './new';\nexport function retained(){return false;}");
    write(`${prefix}/new.ts`, `import {lookup} from './new-binding';\n${moved}`);
  }
  const result=analyzeStructuralDiff(root,['canonical/old.ts','projection/old.ts','canonical/new.ts','projection/new.ts'],ts);
  const relocation=result.semanticReview.entries.find(entry=>entry.relocation);
  assert.equal(result.summary.semanticAnalysis.relocationGroups,1);
  assert.equal(result.summary.semanticAnalysis.relocationReviewSites,4);
  assert.equal(relocation.reason,'relocation-context-review');
  assert.equal(relocation.relocation.requiresBindingReview,true);
  assert.deepEqual(relocation.relocation.bindingObservation,{status:'lexical-import-observed',sourceImports:1,destinationImports:1,changedImportBindings:1,relativeImportBindings:1,sourceOutsideDeclarations:0,destinationOutsideDeclarations:0,receiverAccess:false});
  assert.equal(relocation.relocation.source.pathCount,2);
  assert.equal(relocation.relocation.destination.pathCount,2);
  assert.deepEqual(relocation.relocation.source.paths,['canonical/old.ts','projection/old.ts']);
  assert.deepEqual(relocation.relocation.destination.paths,['canonical/new.ts','projection/new.ts']);
  const changed=result.files.flatMap(row=>row.symbols.filter(symbol=>symbol.name==='calculate'));
  assert.equal(changed.length,4);
  assert.ok(changed.every(symbol=>symbol.semantic.status==='review_required'&&symbol.contractChanged&&symbol.relocation.id===relocation.relocation.id));
  assert.equal(result.summary.semanticAnalysis.proved,0);
  assert.equal(result.summary.semanticAnalysis.reviewRequired,result.semanticReview.groups+result.semanticReview.avoidedReviews);
  assert.doesNotMatch(JSON.stringify(result),/private-binding-fixture|old-binding|new-binding/);
});

test('relocation matching abstains on ambiguous destinations and correlates changed signatures and class members',t=>{
  const root=mkdtempSync(resolve(tmpdir(),'orbit-relocation-ambiguity-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>writeFileSync(resolve(root,path),body);
  const ambiguous='export function ambiguous(x:number){return x+1;}';
  write('old.ts',`${ambiguous}\nfunction changed(x:number){return x+2;}\nexport class Service{run(){return 1;}}`);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  write('old.ts','export const untouched=true;');
  write('new-a.ts',`${ambiguous}\nexport function changed(x:number){return x+2;}\nexport class Service{run(){return 1;}}`);
  write('new-b.ts',`${ambiguous}\nexport const different=true;`);
  const result=analyzeStructuralDiff(root,['old.ts','new-a.ts','new-b.ts'],ts);
  assert.equal(result.semanticReview.relocationGroups,2);
  const candidates=result.semanticReview.entries.filter(entry=>entry.relocation).map(entry=>entry.relocation);
  assert.ok(candidates.some(item=>item.source.symbol==='changed'&&item.basis==='identical-named-body'&&item.signatureChanged));
  assert.ok(candidates.some(item=>item.source.symbol==='Service.run'&&item.basis==='exact-member-declaration'&&!item.signatureChanged));
  assert.ok(result.files.flatMap(row=>row.symbols).filter(symbol=>symbol.name==='ambiguous').every(symbol=>!symbol.relocation));
  assert.equal(result.summary.semanticAnalysis.proved,0);
});


test('member transfer records receiver changes, lexical import bindings and shadowing without leaking module names',t=>{
  const root=mkdtempSync(resolve(tmpdir(),'orbit-member-relocation-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>writeFileSync(resolve(root,path),body);
  write('old.ts',`import { read as lookup, unused as shadow } from './private-before';
const limit=2;
export class Old { run(shadow:number){return lookup(shadow)+this.value+limit;} }`);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  write('old.ts','export const retained=true;');
  write('new.ts',`import { read as lookup, unused as shadow } from './private-after';
const limit=2;
export class Next { run(shadow:number):number{return lookup(shadow)+this.value+limit;} }`);
  const result=analyzeStructuralDiff(root,['old.ts','new.ts'],ts);
  const move=result.semanticReview.entries.find(entry=>entry.relocation?.source.symbol==='Old.run').relocation;
  assert.equal(move.destination.symbol,'Next.run');assert.equal(move.receiverChanged,true);assert.equal(move.signatureChanged,true);assert.equal(move.basis,'identical-member-body');
  assert.equal(move.bindingObservation.sourceImports,1);assert.equal(move.bindingObservation.destinationImports,1);assert.equal(move.bindingObservation.changedImportBindings,1);assert.equal(move.bindingObservation.receiverAccess,true);
  assert.equal(move.bindingObservation.sourceOutsideDeclarations,1);assert.equal(move.bindingObservation.destinationOutsideDeclarations,1);
  assert.doesNotMatch(JSON.stringify(result),/private-before|private-after/);
});


test('signature-only changes enter semantic review and a body proof cannot approve a changed contract',t=>{
  const root=mkdtempSync(resolve(tmpdir(),'orbit-signature-relocation-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const path=resolve(root,'feature.ts');
  writeFileSync(path,`export function defaults(x:number=1){return x;}
export function contract(x:boolean):boolean {if(x)return true;return false;}
export interface API { status: string; }`);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  writeFileSync(path,`export function defaults(x:number=2){return x;}
export function contract(x:boolean): boolean | null {return x;}
export interface API { status: string | null; }`);
  const result=analyzeStructuralDiff(root,['feature.ts'],ts);
  const find=name=>result.files[0].symbols.find(symbol=>symbol.name===name);
  assert.equal(find('defaults').implementationChanged,false);assert.equal(find('defaults').semantic.reason,'declaration-signature-changed');
  assert.equal(find('API').semantic.reason,'declaration-signature-changed');
  assert.equal(find('contract').semantic.status,'review_required');assert.equal(find('contract').semantic.bodyProof.effect,'equivalent');
  assert.equal(result.summary.semanticAnalysis.proved,0);assert.equal(result.semanticReview.groups,3);
});

test('relocation target evidence compares both snapshots at every projected site without source disclosure',t=>{
  const root=mkdtempSync(resolve(tmpdir(),'orbit-target-binding-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>{const target=resolve(root,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,body);};
  const moved=`import {read as lookup} from './fixture.service';
import {same} from './stable.js';
import {merge} from './divergence';
import {missing} from './unresolved';
export function calculate(x:number){return lookup(x)+same(x)+merge(x)+missing(x);}`;
  for(const site of ['canonical','projection']){
    write(`${site}/old/feature.ts`,moved);
    write(`${site}/old/fixture.service.ts`,'export const read=(x:number)=>x+1; // private-before');
    write(`${site}/old/stable.ts`,'export const same=(x:number)=>x;');
    write(`${site}/old/divergence.ts`,'export const merge=(x:number)=>x;');
  }
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  const files=[];
  for(const site of ['canonical','projection']){
    write(`${site}/old/feature.ts`,"export {calculate} from '../new/feature';");
    write(`${site}/new/feature.ts`,moved);
    write(`${site}/new/fixture.service.ts`,'export const read=(x:number)=>x+2; // private-after');
    write(`${site}/new/stable.ts`,'export const same=(x:number)=>x;');
    write(`${site}/new/divergence.ts`,site==='canonical'?'export const merge=(x:number)=>x;':'export const merge=(x:number)=>x+3;');
    write(`${site}/new/unresolved.ts`,'export {missing} from "./not-loaded";');
    files.push(`${site}/old/feature.ts`,`${site}/new/feature.ts`);
  }
  const result=analyzeStructuralDiff(root,files,ts);
  const move=result.semanticReview.entries.find(entry=>entry.relocation?.source.symbol==='calculate').relocation;
  assert.equal(move.bindingObservation.changedImportBindings,0);
  assert.deepEqual(move.targetObservation,{status:'bounded-relative-source-observation',relativeAliases:4,sourceSites:8,destinationSites:8,resolvedSites:14,ambiguousSites:0,unavailableSites:2,limitedSites:0,namedReexportSites:0,reexportCycleSites:0,reexportLimitedSites:0,changedOriginAliases:0,directExportSites:12,unconfirmedExportSites:2,identicalContentAliases:1,changedContentAliases:1,mixedContentAliases:1,unresolvedAliases:1,sameSpecifierChangedContentAliases:1});
  assert.equal(result.summary.semanticAnalysis.moduleTargets.sameSpecifierChangedContentAliases,1);
  assert.equal(result.summary.semanticAnalysis.moduleTargets.physicalTargetsRead,14);
  assert.equal(result.summary.semanticAnalysis.moduleTargets.uniqueTargetContents,6);
  assert.equal(result.summary.semanticAnalysis.moduleTargets.reusedTargetContents,8);
  assert.equal(result.summary.semanticAnalysis.proved,0);
  assert.doesNotMatch(JSON.stringify(result),/private-before|private-after|fixture\.service|not-loaded|unresolved\.ts/);
});

test('relative target evidence isolates ambiguous paths from static namespace access',t=>{
  const root=mkdtempSync(resolve(tmpdir(),'orbit-target-ambiguous-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>{const target=resolve(root,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,body);};
  const moved=`import * as ns from './valid';import {f} from './ambiguous';export function calculate(){return ns.n+f();}`;
  write('old/feature.ts',moved);write('old/valid.ts','export const n=1;');write('old/ambiguous.ts','export function f(){return 1;}');
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  write('old/feature.ts','export {calculate} from "../new/feature";');write('new/feature.ts',moved);write('new/valid.ts','export const n=1;');write('new/ambiguous.ts','export function f(){return 1;}');write('new/ambiguous/index.ts','export function f(){return 2;}');
  const result=analyzeStructuralDiff(root,['old/feature.ts','new/feature.ts'],ts);
  const target=result.semanticReview.entries.find(entry=>entry.relocation?.source.symbol==='calculate').relocation.targetObservation;
  assert.equal(target.ambiguousSites,1);assert.equal(target.resolvedSites,3);assert.equal(target.unconfirmedExportSites,0);assert.equal(target.directExportSites,3);
  assert.equal(target.identicalContentAliases,1);assert.equal(target.unresolvedAliases,1);assert.equal(result.summary.semanticAnalysis.proved,0);
});

test('named reexports reveal changed origins behind identical facades and stop at unsafe or cyclic paths',t=>{
  const root=mkdtempSync(resolve(tmpdir(),'orbit-forward-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>{const target=resolve(root,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,body);};
  const moved=`import {read,cycle,privateValue,deep} from './facade';
export function calculate(){return read()+cycle()+privateValue()+deep();}`;
  function side(dir,value){
    write(dir+'/feature.ts',moved);
    write(dir+'/facade.ts',`export {lookup as read} from './branch';
export {cycle} from './loop';
export {privateValue} from '../secrets/hidden';
export {deep} from './level0';`);
    write(dir+'/branch.ts',"export {default as lookup} from './origin.js';");
    write(dir+'/origin.ts',`export default function lookup(){return ${value};} // hidden-implementation`);
    write(dir+'/loop.ts',"export {cycle} from './facade';");
    for(let i=0;i<9;i++)write(dir+'/level'+i+'.ts',`export {deep} from './level${i+1}';`);
  }
  write('secrets/hidden.ts','export function privateValue(){return 42;}');
  side('old',1);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  write('old/feature.ts','export {calculate} from "../new/feature";');side('new',2);
  const result=analyzeStructuralDiff(root,['old/feature.ts','new/feature.ts'],ts);
  const observed=result.summary.semanticAnalysis.moduleTargets;
  assert.equal(observed.identicalContentAliases,4);
  assert.equal(observed.changedOriginAliases,1);
  assert.equal(observed.namedReexportSites,2);
  assert.equal(observed.reexportCycleSites,2);
  assert.equal(observed.reexportLimitedSites,2);
  assert.equal(observed.unconfirmedExportSites,6);
  assert.equal(result.summary.semanticAnalysis.proved,0);
  assert.doesNotMatch(JSON.stringify(result),/hidden-implementation|secrets\/hidden|origin\.js/);
});

function relocatedBarrel(t,imports,files,expression='read()'){
  const root=mkdtempSync(resolve(tmpdir(),'orbit-barrel-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>{const target=resolve(root,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,body);};
  const feature=`import ${imports} from './facade'; export function calculate(){return ${expression};}`;
  function side(dir,value){
    write(dir+'/feature.ts',feature);
    for(const [path,text] of Object.entries(files))write(dir+'/'+path+'.ts',text.replaceAll('VALUE',String(value)));
  }
  side('old',1);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  write('old/feature.ts','export {calculate} from "../new/feature";');side('new',2);
  const result=analyzeStructuralDiff(root,['old/feature.ts','new/feature.ts'],ts);
  assert.equal(result.summary.semanticAnalysis.proved,0);
  assert.doesNotMatch(JSON.stringify(result),/hidden-origin|hidden-sibling/);
  return result;
}

test('wildcards follow a diamond to a single imported default and preserve the observation contract',async t=>{
  const structural=relocatedBarrel(t,'{read}',{
    facade:"export * from './left';export * from './right';export * from './hidden-sibling';",
    left:"export * from './middle';",right:"export {read} from './middle';",
    middle:"export {local as read};import local from './hidden-origin.js';",
    'hidden-origin':'export default function compute(){return VALUE;}',
    'hidden-sibling':'export const other=0;',
  });
  const target=structural.summary.semanticAnalysis.moduleTargets;
  assert.equal(target.identicalContentAliases,1);
  assert.equal(target.changedOriginAliases,1);
  assert.equal(target.namedReexportSites,2);
  assert.equal(target.reexportTargetsRead,10);
  assert.equal(target.reusedTargetContents,5);
  const {impactObservation}=await import('./architecture-observation.mjs');
  const event=impactObservation({structural,files:['old/feature.ts','new/feature.ts'],impactedFiles:[],checks:[],runtimes:[],
    unknownFiles:[],projectedFiles:[],testSelection:{unit:[],integration:[],browser:[],tooling:[]}});
  assert.equal(event.moduleTargetCounters.semanticModuleChangedOriginAliases,1);
  assert.equal(event.moduleTargetCounters.semanticModuleReexportTargetsRead,10);
  assert.doesNotMatch(JSON.stringify(event),/hidden-origin|hidden-sibling|feature\.ts/);
});

test('an explicit renamed import wins over conflicting wildcard providers',t=>{
  const target=relocatedBarrel(t,'{read}',{
    facade:"export * from './absent';import {lookup as local} from './hidden-origin'; export {local as read};",
    'hidden-origin':'export const lookup=()=>VALUE;',
  }).summary.semanticAnalysis.moduleTargets;
  assert.equal(target.changedOriginAliases,1);
  assert.equal(target.reexportTargetsRead,2);
});

for(const [reason,branch,extra,expected] of [
  ['distinct bindings with identical bytes',"export * from './other';",{other:'export const read=()=>VALUE;'}],
  ['unavailable sibling',"export * from './absent';",{}],
  ['external sibling',"export * from 'external';",{}],
  ['cyclic sibling',"export * from './cycle';",{cycle:"export * from './facade';"},'reexportCycleSites'],
  ['unresolved named branch',"export * from './middle';",{middle:"export {read} from './alias';",alias:"export * from './empty';",empty:'export const other=0;'}],
  ['missing local declaration',"export {missing as read};",{}],
  ['namespace shadow',"export * as read from './other';",{}],
  ['type-only shadow',"export type {read} from './types';",{}],
  ['excessive fanout',Array.from({length:8},(_,i)=>`export * from './other${i}';`).join(''),{},'reexportLimitedSites'],
]){
  test('wildcard origin remains unconfirmed for '+reason,t=>{
    const target=relocatedBarrel(t,'{read}',{facade:"export * from './hidden-origin';"+branch,
      'hidden-origin':'export const read=()=>VALUE;',...extra}).summary.semanticAnalysis.moduleTargets;
    assert.equal(target.unconfirmedExportSites,2);
    assert.equal(target.changedOriginAliases,0);
    if(expected)assert.equal(target[expected],2);
    if(expected==='reexportLimitedSites')assert.equal(target.reexportTargetsRead,0);
  });
}

test('a wildcard never reexports default',t=>{
  const target=relocatedBarrel(t,'read',{facade:"export * from './hidden-origin';",
    'hidden-origin':'export default function read(){return VALUE;}'}).summary.semanticAnalysis.moduleTargets;
  assert.equal(target.unconfirmedExportSites,2);
  assert.equal(target.reexportTargetsRead,0);
});

for(const [expression,confirmed,reads] of [
  ['ns.read()',true],
  ['ns?.read() + ns["read"]()',true],
  ['ns.read() + ((ns)=>ns.other())(local)',true],
  ['ns[key]()',false],
  ['ns.read() + ns.other()',false,2],
  ['ns.read() + consume({ns})',false],
  ['consume(ns) + ns.read()',false],
  ['ns.read() + ns[key]() + ns.read()',false],
]){
  test('namespace observation respects lexical scope and escapes in '+expression,t=>{
    const target=relocatedBarrel(t,'* as ns',{
      facade:"export * from './hidden-origin';",
      'hidden-origin':'export const read=()=>VALUE;',
    },expression).summary.semanticAnalysis.moduleTargets;
    assert.equal(target.relativeAliases,1);
    assert.equal(target.changedOriginAliases,confirmed?1:0);
    assert.equal(target.unconfirmedExportSites,confirmed?0:2);
    assert.equal(target.reexportTargetsRead,reads??(confirmed?2:0));
  });
}

for(const [label,expression,facade,confirmed,reads,limited] of [
  ['shared origin','ns.read()+ns.other()+ns.read()', "export * from './hidden-origin'",true,2,0],
  ['direct and forwarded','ns.local+ns?.["read"]()', "export const local=1;export * from './hidden-origin'",true,2,0],
  ['different origins','ns.other()+ns.read()', "export {other} from './hidden-sibling';export {read} from './hidden-origin'",true,4,0],
  ['ambiguous sibling','ns.read()+ns.other()', "export * from './hidden-origin';export * from './hidden-sibling'",false,4,0],
  ['late escape','ns.read()+ns.other()+consume(ns)', "export * from './hidden-origin'",false,0,0],
  ['late dynamic','ns.read()+ns.other()+ns[key]+ns.read()', "export * from './hidden-origin'",false,0,0],
  ['shared hop limit','ns.a+ns.b+ns.c+ns.d+ns.e', "export * from './hidden-origin';export * from './hidden-sibling'",false,4,2],
  ['member overflow','ns.a+ns.b+ns.c+ns.d+ns.e+ns.f+ns.g+ns.h+ns.i+ns.a', "export * from './hidden-origin'",false,0,0],
]){
  test('multi-member namespace preserves a single bounded observation for '+label,t=>{
    const result=relocatedBarrel(t,'* as ns',{
      facade,
      'hidden-origin':'export const read=()=>VALUE,other=()=>2,a=VALUE,b=2,c=3,d=4,e=5,f=6,g=7,h=8,i=9;',
      'hidden-sibling':'export const other=()=>3;',
    },expression);
    const target=result.summary.semanticAnalysis.moduleTargets;
    assert.equal(target.relativeAliases,1);
    assert.equal(target.resolvedSites,2);
    assert.equal(target.changedOriginAliases,Number(confirmed));
    assert.equal(target.unconfirmedExportSites,confirmed?0:2);
    assert.equal(target.namedReexportSites,confirmed?2:0);
    assert.equal(target.reexportTargetsRead,reads);
    assert.equal(target.reexportLimitedSites,limited);
    const reason={'late escape':'namespace-escape','late dynamic':'dynamic-member','member overflow':'member-limit'}[label];
    if(reason){
      const relocation=result.semanticReview.entries.find(entry=>entry.relocation).relocation;
      assert.deepEqual(relocation.bindingObservation.namespaceReview,[{side:'source',reason,count:1},{side:'destination',reason,count:1}]);
    }
  });
}

for(const [label,facade,origin,kind,reads] of [
  ['named alias',"import {read as use} from './hidden-origin'; export default use;",'export const read=()=>VALUE','forward',2],
  ['hoisted default',"export default (read); import read from './hidden-origin';",'export default function f(){return VALUE}','forward',2],
  ['namespace dot',"import * as api from './hidden-origin'; export default api.read;",'export const read=()=>VALUE','forward',2],
  ['namespace literal',"import * as api from './hidden-origin'; export default api['read'];",'export const read=()=>VALUE','forward',2],
  ['wrapped alias',"import {read} from './hidden-origin'; export default (read! as Function) satisfies Function;",'export function read(){return VALUE}','forward',2],
  ['ambient shadow',"import {read} from './hidden-origin'; export default read;","export declare function read():number; export * from './hidden-sibling';",'unknown',2],
  ['overload',"import {read} from './hidden-origin'; export default read;",'export function read():number; export function read(){return VALUE}','forward',2],
  ['duplicate namespace',"import * as api from './hidden-origin'; import * as api from './hidden-sibling'; export default api.read;",'export const read=VALUE','unknown',0],
  ['unbound','export default missing;','','unknown',0],
  ['type import',"import type {read} from './hidden-origin'; export default read;",'export type read=VALUE','unknown',0],
  ['type origin',"import {read} from './hidden-origin'; export default read;",'export interface read {v:VALUE}','unknown',2],
  ['ambient origin',"import {read} from './hidden-origin'; export default read;",'export declare const read:VALUE;','unknown',2],
  ['default interface','export default interface View {v:VALUE}','','unknown',0],
  ['colliding default','export default function a(){} export default function b(){}','','unknown',0],
  ['duplicate binding',"import {read} from './hidden-origin'; const read=42; export default read;",'export const read=VALUE','unknown',0],
  ['escaped namespace',"import * as api from './hidden-origin'; export default api;",'export const read=VALUE','unknown',0],
  ['dynamic namespace',"import * as api from './hidden-origin'; export default api[key];",'export const read=VALUE','unknown',0],
  ['cycle',"import read from './hidden-origin'; export default read;","import read from './facade'; export default read;",'unknown',2],
  ['local value','const read=()=>VALUE; export default read;','','direct',0],
  ['expression','export default ()=>VALUE;','','direct',0],
]){
  test('default value origin through '+label,t=>{
    const target=relocatedBarrel(t,'read',{facade,'hidden-origin':origin,'hidden-sibling':'export const read=VALUE'}).summary.semanticAnalysis.moduleTargets;
    assert.equal(target.changedOriginAliases,Number(kind==='forward'));
    assert.equal(target.namedReexportSites,kind==='forward'?2:0);
    assert.equal(target.directExportSites,kind==='direct'?2:0);
    assert.equal(target.unconfirmedExportSites,kind==='unknown'?2:0);
    assert.equal(target.reexportTargetsRead,reads);
    assert.equal(target.reexportCycleSites,label==='cycle'?2:0);
  });
}

test('initialization and module bindings retain review for identical bodies and exclude explicit type imports',t=>{
 const root=mkdtempSync(resolve(tmpdir(),'orbit-init-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
 const write=(name,text)=>writeFileSync(resolve(root,name+'.ts'),text);
 git('init','--quiet');
 write('defaults','export function run(x=oldValue()){return 1}');
 write('bindings','export * from "old-private"');
 git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
 write('defaults','export function run(x=newValue()){return 1}');
 write('bindings','export * from "new-private"');
 write('class','import "secret-module"; export class Store { constructor(private readonly db: Db){} flag=true; static { boot() } }');
 write('types','import type { A } from "a"; import {type B} from "b"; export type {C} from "c"');
 const result=analyzeStructuralDiff(root,['defaults.ts','bindings.ts','class.ts','types.ts'],ts);
 const row=name=>result.files.find(file=>file.path===name+'.ts');
 const run=row('defaults').symbols[0];
 assert.equal(run.implementationChanged,false);
 assert.equal(run.semantic.status,'review_required');
 assert.ok(row('defaults').risks.includes('behavior-review'));
 assert.deepEqual(run.behavior.map(x=>x.category),['calls','initializers']);
 assert.equal(row('bindings').symbols[0].behavior[0].category,'moduleBindings');
 assert.equal(result.summary.behaviorCategories.moduleBindings,2);
 assert.ok(row('types').symbols.every(symbol=>!symbol.behavior.length));
 assert.equal(result.summary.behaviorCategories.initializers,3);
 assert.equal(row('class').symbols.find(s=>s.kind==='Constructor').behavior[0].category,'assignments');
 assert.doesNotMatch(JSON.stringify(result),/old-private|new-private|secret-module|newValue/);
});

test('configured aliases and package self exports match TypeScript without loading modules', t => {
  const root=mkdtempSync(resolve(tmpdir(),'orbit-configured-target-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>{const target=resolve(root,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,body);};
  const compilerOptions={module:'NodeNext',moduleResolution:'NodeNext',baseUrl:'.',paths:{'@fixture/*':['./lib/*']}};
  write('tsconfig.json',JSON.stringify({compilerOptions}));
  write('package.json',JSON.stringify({name:'fixture-package',type:'module',exports:{'./value':'./lib/value.mjs'}}));
  write('lib/value.mts','throw new Error("must not execute"); export const read=()=>1;');
  const body="import {read as a} from '@fixture/value.mjs'; import {read as b} from 'fixture-package/value'; export function calc(){return a()+b();}";
  write('old/feature.mts',body);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  write('old/feature.mts',"export {calc} from '../new/feature.mjs';");
  write('new/feature.mts',body);
  const result=analyzeStructuralDiff(root,['old/feature.mts','new/feature.mts'],ts);
  const target=result.semanticReview.entries.find(e=>e.relocation?.source.symbol==='calc').relocation.targetObservation;
  const options=ts.convertCompilerOptionsFromJson(compilerOptions,root).options;
  for(const module of ['@fixture/value.mjs','fixture-package/value']){
    const resolved=ts.resolveModuleName(module,resolve(root,'new/feature.mts'),options,ts.sys,undefined,undefined,ts.ModuleKind.ESNext).resolvedModule;
    assert.equal(resolved?.resolvedFileName,resolve(root,'lib/value.mts'));
  }
  assert.equal(target.resolvedSites,4);
  assert.equal(target.compilerSites.length,4);
  assert.ok(target.compilerSites.every(site=>site.status==='resolved'&&site.provenance.method==='typescript-resolution'));
  const observation=impactObservation({files:['old/feature.mts','new/feature.mts'],impactedFiles:[],runtimes:[],checks:[],unknownFiles:[],projectedFiles:[],testSelection:{unit:[],integration:[],browser:[],tooling:[]},structural:result});
  assert.equal(target.relativeAliases,0);
  assert.equal(observation.moduleTargetCounters.semanticModuleAliases,2);
  validateForgeFixture(observation);
  assert.equal(result.summary.semanticAnalysis.proved,0);
});

test('configured resolution refuses external alias paths and unsupported config inheritance', t => {
  const root=mkdtempSync(resolve(tmpdir(),'orbit-target-config-boundary-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  const write=(path,body)=>{const target=resolve(root,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,body);};
  write('tsconfig.json',JSON.stringify({compilerOptions:{module:'NodeNext',moduleResolution:'NodeNext',baseUrl:'.',paths:{'@escape':['../outside.ts'],'@private':['./secrets/value.ts']}}}));
  write('secrets/value.ts','export const read=()=>123; // protected-marker');
  const body="import {read as a} from '@escape'; import {read as b} from '@private'; export function calc(){return a()+b();}";
  write('old/feature.ts',body);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  write('old/feature.ts',"export {calc} from '../new/feature';");
  write('new/feature.ts',body);
  write('tsconfig.json',JSON.stringify({extends:'../outside.json',compilerOptions:{}}));
  const result=analyzeStructuralDiff(root,['old/feature.ts','new/feature.ts'],ts);
  const target=result.semanticReview.entries.find(e=>e.relocation?.source.symbol==='calc').relocation.targetObservation;
  assert.equal(target.resolvedSites,0);
  assert.equal(target.unavailableSites,4);
  assert.ok(target.compilerSites.filter(site=>site.side==='source').every(site=>site.reason==='compiler-target-unavailable'));
  assert.ok(target.compilerSites.filter(site=>site.side==='destination').every(site=>site.reason==='compiler-config-review-required'));
  assert.doesNotMatch(JSON.stringify(result),/protected-marker|outside\.ts|secrets\/value/);
  assert.equal(result.summary.semanticAnalysis.proved,0);
});

function compareEffectFixture(t, before, after, name='feature.ts'){
  const root=mkdtempSync(resolve(tmpdir(),'orbit-effect-fixture-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  writeFileSync(resolve(root,name),before);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  writeFileSync(resolve(root,name),after);
  return analyzeStructuralDiff(root,[name],ts);
}

function executeControlledFixture(source){
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const context={exports:{}};
  runInNewContext(js,context,{timeout:1000});
  return context;
}

function validateForgeFixture(data){
  const event={schemaVersion:1,eventId:'00000000-0000-4000-8000-000000000001',durationMs:0,component:data.component,phase:data.phase,status:data.status,runtimeId:data.runtimeId,referenceHash:data.referenceHash,counters:{...data.counters,...data.relocationCounters,...data.semanticDetailCounters,...data.moduleTargetCounters}};
  const forge=fileURLToPath(new URL('../../forge/app/',import.meta.url));
  execFileSync(process.execPath,['--import','tsx','-e',"const {validateArchitectureObservation}=require('./apps/api/src/architecture-operations.ts'); validateArchitectureObservation(JSON.parse(require('node:fs').readFileSync(0,'utf8')));"],{cwd:forge,input:JSON.stringify(event),stdio:['pipe','pipe','pipe']});
}

test('runtime initialization order changes across unchanged declarations and fields require review',t=>{
  const make=(order)=>`
    const trace:string[]=[];
    function record(name:string){trace.push(name);return name;}
    ${order.map(name=>'const '+name+'=record("module-'+name+'");').join('\n')}
    class Example {
      ${order.map(name=>'static '+name+'=record("static-'+name+'");').join('\n')}
      ${order.map(name=>name+'=record("instance-'+name+'");').join('\n')}
    }
    new Example();
    export const observed=trace.join('|');
  `;
  const before=make(['first','second']),after=make(['second','first']);
  assert.equal(executeControlledFixture(before).exports.observed,'module-first|module-second|static-first|static-second|instance-first|instance-second');
  assert.equal(executeControlledFixture(after).exports.observed,'module-second|module-first|static-second|static-first|instance-second|instance-first');
  const result=compareEffectFixture(t,before,after);
  const changes=result.files[0].symbols.filter(symbol=>symbol.kind==='initialization-order');
  assert.deepEqual(changes.map(symbol=>symbol.name),['module.initialization','Example.static.initialization','Example.instance.initialization']);
  assert.ok(changes.every(symbol=>symbol.semantic.reason==='initialization-order-changed'&&symbol.contractRequiresReview));
  assert.equal(result.summary.semanticAnalysis.proved,0);
  assert.doesNotMatch(JSON.stringify(result),/module-first|static-second|instance-first/);
});

test('import and reexport dependency order is observed across declaration groups',t=>{
  const root=mkdtempSync(resolve(tmpdir(),'orbit-module-order-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'pipe'});
  for(const id of ['first','second'])writeFileSync(resolve(root,id+'.mjs'),`(globalThis.trace??=[]).push("${id}");`);
  const tail="console.log(globalThis.trace.join('|'));";
  const before="import './first.mjs'; export * from './second.mjs'; "+tail;
  const after="export * from './second.mjs'; import './first.mjs'; "+tail;
  const file=resolve(root,'feature.mjs');
  writeFileSync(file,before);
  git('init','--quiet');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','baseline');
  assert.equal(execFileSync(process.execPath,[file],{cwd:root,encoding:'utf8'}).trim(),'first|second');
  writeFileSync(file,after);
  assert.equal(execFileSync(process.execPath,[file],{cwd:root,encoding:'utf8'}).trim(),'second|first');
  const result=analyzeStructuralDiff(root,['feature.mjs'],ts);
  assert.ok(result.files[0].symbols.some(symbol=>symbol.name==='module.dependencies'&&symbol.semantic.reason==='initialization-order-changed'));
  assert.equal(result.summary.semanticAnalysis.proved,0);
});

test('dynamic reads, bound receivers and computed public member names preserve runtime contract review',t=>{
  const before=`
    export function inspect(obj:any,key:string):number {obj[key];return 1;}
    export function invoke(obj:any,key:string):number {return obj[key]();}
    export class View { ['first'](){return 1;} }
  `;
  const after=`
    export function inspect(obj:any,key:string):number {obj['second'];return 1;}
    export function invoke(obj:any,key:string):number {const call=obj[key];return call.call({value:2});}
    export class View { ['second'](){return 1;} }
  `;
  const old=executeControlledFixture(before).exports,current=executeControlledFixture(after).exports;
  const trace=[];
  const object={get first(){trace.push('first');return 0;},get second(){trace.push('second');return 0;},value:1,read(){return this.value;}};
  old.inspect(object,'first');current.inspect(object,'first');
  assert.deepEqual(trace,['first','second']);
  assert.equal(old.invoke(object,'read'),1);assert.equal(current.invoke(object,'read'),2);
  assert.equal(typeof old.View.prototype.first,'function');assert.equal(typeof current.View.prototype.first,'undefined');
  const result=compareEffectFixture(t,before,after);
  const find=name=>result.files[0].symbols.find(symbol=>symbol.name===name);
  assert.ok(find('inspect').effectReview.includes('dynamicAccess'));
  assert.ok(find('invoke').effectReview.includes('receiverAccess'));
  assert.ok(find('View.<computed>').effectReview.includes('initializers'));
  assert.ok(['inspect','invoke','View.<computed>'].every(name=>find(name).contractRequiresReview&&find(name).semantic.status==='review_required'));
  assert.equal(result.summary.semanticAnalysis.proved,0);
});

test('signature-only initializer effects project valid counters into the Forge contract',t=>{
  const result=compareEffectFixture(t,'export function read(n:number=1):number {return n;}','export function read(n:number=2):number {return n;}');
  assert.equal(result.summary.behavioralChanges,1);
  assert.equal(result.summary.implementationChanges,0);
  const data=impactObservation({files:['feature.ts'],impactedFiles:[],runtimes:[],checks:[],unknownFiles:[],projectedFiles:[],testSelection:{unit:[],integration:[],browser:[],tooling:[]},structural:result});
  assert.equal(data.counters.classifiedBehaviorChanges,0);
  assert.equal(data.semanticDetailCounters.semanticSignatureOnlyReviews,1);
  validateForgeFixture(data);
});

test('cycle and hop exhaustion on one namespace remain one unconfirmed physical site',t=>{
  const files={facade:"export {a} from './loop'; export {b} from './level0';",loop:"export {a} from './facade';"};
  for(let i=0;i<9;i++)files['level'+i]="export {b} from './level"+(i+1)+"';";
  const result=relocatedBarrel(t,'* as ns',files,'ns.a+ns.b');
  const target=result.semanticReview.entries.find(entry=>entry.relocation).relocation.targetObservation;
  assert.equal(target.unconfirmedExportSites,2);
  assert.equal(target.reexportCycleSites,2);
  assert.equal(target.reexportLimitedSites,0);
  assert.equal(target.reexportCycleAndLimitSites,2);
  validateForgeFixture(impactObservation({files:['old/feature.ts','new/feature.ts'],impactedFiles:[],runtimes:[],checks:[],unknownFiles:[],projectedFiles:[],testSelection:{unit:[],integration:[],browser:[],tooling:[]},structural:result}));
});
