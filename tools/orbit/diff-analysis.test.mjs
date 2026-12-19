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
