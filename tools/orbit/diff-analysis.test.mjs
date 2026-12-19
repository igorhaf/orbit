import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {analyzeStructuralDiff,sourceSymbols} from './diff-analysis.mjs';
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
