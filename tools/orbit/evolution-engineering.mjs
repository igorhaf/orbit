import {readFileSync,writeFileSync,mkdirSync,symlinkSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {execute as workflow} from './workflow.mjs';
import {execute as integration} from './integration-gate.mjs';
import {execute as verify} from './verify.mjs';
import {execute as delivery} from './knowledge.mjs';
import {inspectShared,reconcileShared} from './shared.mjs';
import {analyzeImpact} from './catalog.mjs';
import {loadWorkspaceConfig} from './workspace-config.mjs';
import {git,head,requireState,stamp,cardCommitMessage,fingerprint,cleanEnv} from './generation-baseline.mjs';
import {supervisorInputs} from './global-reconciliation.mjs';
import {recordDirectory} from './knowledge-reconciliation.mjs';

export function writeFixture(root,path,bytes) {
  mkdirSync(dirname(join(root,path)),{recursive:true});
  writeFileSync(join(root,path),bytes);
}

const orbitRoot=resolve(import.meta.dirname,'../..');
const template='packages/orbit-core/src/domain/card-revision.ts';
const target='apps/api/src/domain/card-revision.ts';
const toolchain=join(orbitRoot,'forge/app/node_modules');
// The host applies only this reviewed expansion, never candidate-supplied SQL.
export const expansion='ADD COLUMN IF NOT EXISTS generation text';
const migration='workspace/app/apps/api/sql/migrations/001_generation.sql';
const appNames={dev:'Forge',prod:'Workspace'};

// Fixed local training corpus. Never load an arbitrary candidate script, a
// credential or the test subject's operator from the candidate worktree.
export async function seedEngineeringFixture(root,plan) {
  const config={schemaVersion:1,runtimes:plan.runtimes.map(({id,app})=>({id,app})),
    sharedPackages:[{id:'core',version:'1.0.0',path:'packages/orbit-core',files:[{source:'src/domain/card-revision.ts',target}]}]};
  const write=(path,body)=>writeFixture(root,path,body);
  git(root,'init','-q','--initial-branch=main');
  // Include the supervisor as inventory only. No local settings or private
  // state are copied, and no supervisor code in the mirror is run.
  const revision=head(orbitRoot);
  const {tips}=JSON.parse(git(orbitRoot,'show',revision+':control/knowledge-history.json'));
  const receipts=Object.entries(tips).filter(([,pin])=>pin.retained).map(([key,pin])=>{
    requireState(key.split('/').length===2&&/^[a-f0-9]{64}$/.test(pin.digest),'invalid-history-anchor');
    return recordDirectory(...key.split('/'))+'/'+pin.digest+'.json';
  });
  const sources=[...supervisorInputs,...receipts];
  const inventory=git(orbitRoot,'ls-tree','-r',revision,'--',...sources);
  requireState(inventory.split('\n').every(row=>/^100(?:644|755) blob /.test(row)),'unsafe-supervisor-inventory');
  const options={env:cleanEnv,stdio:'pipe',timeout:10000,maxBuffer:8388608};
  const archive=execFileSync('/usr/bin/git',['archive','--format=tar',revision,'--',...sources],
    {...options,cwd:orbitRoot});
  execFileSync('/usr/bin/tar',['-x','--no-same-owner','--no-same-permissions'],{...options,cwd:root,input:archive});
  write('.gitignore','.orbit/\nnode_modules/\n');
  write('orbit.workspace.json',JSON.stringify(config));
  // Keep the pre-G18 DEV provider under the real Forge ownership path.
  write('forge/app/apps/api/src/plugins/ai/codex-provider.ts',"export const offlineProvider={available:false};\n");
  write('packages/orbit-core/package.json',JSON.stringify({name:'core',version:'1.0.0',orbit:{files:config.sharedPackages[0].files}}));
  write(template,git(orbitRoot,'show','HEAD:'+template)+'\n');
  write('packages/orbit-core/scaffold/product-manifest.json',JSON.stringify({schemaVersion:1,entry:target}));
  write('packages/orbit-ui/package.json',JSON.stringify({name:'ui',version:'1.0.0'}));
  write('workspace/app/apps/api/config/environment-catalog.json',JSON.stringify({applications:config.runtimes}));
  write('scripts/verify-plugin-compatibility.mjs',
    "import assert from 'node:assert/strict'; import fs from 'node:fs'; const config=JSON.parse(fs.readFileSync('orbit.workspace.json'));"+
    "for(const r of config.runtimes) assert.deepEqual(fs.readFileSync(r.app+'/"+target+"'),fs.readFileSync('"+template+"'));\n");
  for(const {id,app} of config.runtimes){
    const service=app+'/apps/api/';
    write(service+'tsconfig.json',JSON.stringify({compilerOptions:{target:'ES2022',module:'CommonJS',types:[],strict:true},
      include:['src/**/*.ts'],exclude:['src/**/*.spec.ts']}));
    write(service+'core-version.json',JSON.stringify({version:'1.0.0',pluginApiVersion:1}));
    write(service+'package.json',JSON.stringify({name:id+'-api',version:'1.0.0',scripts:{}}));
    write(service+'src/domain/card-revision.spec.ts',
      "import assert from 'node:assert/strict';import {isCardRevision} from './card-revision';"+
      "assert.equal(isCardRevision(1),true);assert.equal(isCardRevision(0),false);assert.equal(isCardRevision(2147483648),false);\n");
    write(service+'src/'+id+'-generation.ts',"export const generation:string='1.0.0';\n");
    write(service+'src/'+id+'-generation.spec.ts',"import assert from 'node:assert/strict';import {generation} from './"+id+"-generation';assert.ok(generation.startsWith('1.'));\n");
    write(service+'src/'+id+'-entry.ts',"import {generation} from './"+id+"-generation';import {isCardRevision} from './domain/card-revision';"+
      "export function readiness(){return {generation,healthy:isCardRevision(1)&&!isCardRevision(-1)}}\n");
  }
  const result=await reconcileShared({root,config},{changedFiles:[template],projectRoot:root,allowWrite:true});
  requireState(result.ok,'scaffold-projection:'+JSON.stringify(result.diagnostics));
  if(receipts.length)git(root,'add','--force','--',...receipts);
  git(root,'add','.');
  git(root,'commit','-qm','Laboratory fixture with canonical Core contract');
  requireState(git(root,'ls-tree','-r','HEAD','--',...sources)===inventory,'supervisor-inventory-drift');
  return head(root);
}

export function isolateDependencies(root,config) {
  const dependency=stamp(join(toolchain,'typescript/package.json'));
  for(const runtime of config.runtimes) {
    const modules=join(root,runtime.app,'node_modules');
    mkdirSync(modules,{mode:0o700});
    for(const pkg of ['typescript','tsx','ajv']){
      const entry=join(modules,pkg);
      symlinkSync(join(toolchain,pkg),entry,'dir');
    }
    requireState(stamp(join(modules,'typescript/package.json'))===dependency,'compiler-substitution');
  }
  return {compiler:dependency,typescript:JSON.parse(readFileSync(join(toolchain,'typescript/package.json'))).version,
    resolver:'pinned-host-toolchain',installation:'none'};
}

export function scopeFor(config){
  return [template,migration,'packages/orbit-core/package.json','orbit.workspace.json',
    ...config.runtimes.flatMap(({app})=>[app+'/'+target,app+'/orbit.shared-lock.json']),
    ...config.runtimes.filter(row=>appNames[row.id]).map(row=>row.app+'/apps/api/src/'+row.id+'-generation.ts')].sort();
}

export function workspaceDemand(root) {
  const files=scopeFor(loadWorkspaceConfig(root));
  const demand={cardId:randomUUID(),projectId:randomUUID(),repositoryId:randomUUID(),executionId:randomUUID(),
    cardCode:'CARD-00010',revision:1,componentIds:['workspace','forge','core'],baseline:head(root),
    title:'Conferir revisão nos dois hosts e preservar o contrato dos produtos'};
  return {demand,files,revisionHash:fingerprint({demand,files})};
}

export async function qualifyDevelopment(root,request,authority) {
  const {demand,files,revisionHash}=request;
  const config=loadWorkspaceConfig(root),context={root,config};
  const milestone='see-'+demand.executionId, adrPath='docs/architecture/value/'+milestone+'.json';
  requireState(head(root)===demand.baseline && revisionHash===fingerprint({demand,files}) &&
    fingerprint(files)===fingerprint(scopeFor(config)),'request-changed');
  const write=(path,bytes)=>writeFixture(root,path,bytes);
  const input=['--id',milestone,'--request',demand.title,'--project',root,'--write-scope',[...files,adrPath].join(','),
    '--multiple-agents','false','--permissions','filesystem.read,filesystem.write,process.execute'];
  const prepared=await workflow('workflow',['prepare',...input],context);
  requireState(prepared.ok && prepared.status==='prepared','stable-orchestrator-unavailable');
  const version='1.0.1';
  const before=readFileSync(join(root,template),'utf8');
  const after=before.replace('value > 0 && value <= 2_147_483_647','value >= 1 && value <= 2_147_483_647');
  requireState(before!==after,'review-upstream-card-revision');
  write(template,after);
  const result=await workflow('workflow',['reconcile','--id',milestone],context);
  requireState(result.ok && result.written,'unreconciled-core');
  for(const runtime of config.runtimes.filter(row=>appNames[row.id]))
    write(runtime.app+'/apps/api/src/'+runtime.id+'-generation.ts',"export const generation:string='"+version+"';\n");
  write(migration,'ALTER TABLE probe '+expansion+';\n');
  const refreshed=loadWorkspaceConfig(root);
  requireState(!inspectShared({root,config:refreshed}).projections.length,'projection-drift');
  context.config=refreshed;
  const all=[...files,adrPath].sort(),subjectArgs=['--milestone',milestone,'--files',all.join(',')];
  const assessment=path=>({
    path,destination:path===template||path.startsWith('packages/')?'core':'forge',
    domain:path.startsWith('packages/')?'agnostic':'engineering',consumers:config.runtimes.map(item=>item.id),
    privileged:false,reuse:'distinct',responsibility:'Validate the existing revision range',
    benefit:'Single integral lower bound',alternatives:'Duplicated consumer guards',automation:'Use the canonical file projection',
    risk:'Off by one in revision zero',security:'Local integer input only',compatibility:'Unchanged contract and limits',
    release:'Patch with incremental host validation',lifecycle:'Pure function with no process state',
    resources:'Constant per predicate invocation',justification:'Same range for all integral inputs',
    contractComparison:'Canonical body replaces the existing implementation in place',
    cost:{applicable:true,method:'Count source bytes',unit:'bytes',before:Buffer.byteLength(before),after:Buffer.byteLength(after),limit:32000}
  });
  const adr={schema:'orbit.architecture-value/1',baseline:demand.baseline,subject:'preview',author:'fixture-author',reviewer:'stable-reviewer',changes:[]};
  write(adrPath,JSON.stringify(adr));
  const preview=await integration('integration',['value',...subjectArgs],context);
  adr.subject=preview.subject;
  adr.changes=preview.changes.map(item=>assessment(item.path));
  write(adrPath,JSON.stringify(adr));
  git(root,'add','--',...all);
  const run=await verify('check',['--files',all.join(','),'--run','--no-cache'],context);
  requireState(run.verificationStatus==='passed','verification:'+JSON.stringify(run.checks.filter(item=>item.status!=='passed').map(item=>[item.id,item.status,item.error?.split("\n").filter(v=>v.length<380 && /error|WASM|failed|expected|cannot/i.test(v)).join(" ").slice(0,482)])));
  const file='.orbit/local/reports/see.json';
  write(file,JSON.stringify(run));
  const deliver=args=>delivery('delivery',[args[0],'--milestone',milestone,...args.slice(1)],context);
  await deliver(['import-check','--report',file]);
  for(const req of prepared.requirements)
    await deliver(['evidence','--requirement',req.id,'--file',adrPath,'--note','See approved DEV rehearsal, immutable Git scope.']);
  await deliver(['review','--reviewer',adr.reviewer,'--note','Synthetic local admission limited to the temporary index.','--write']);
  const gate=await integration('integration',['authorize-index','--milestone',milestone],context);
  requireState(gate.ok && gate.decision==='approved' && gate.index && gate.scope==='candidate' &&
    gate.stagedTree===git(root,'write-tree') && gate.candidate.head===demand.baseline,'integration:'+JSON.stringify(gate.blockers).slice(0,800));
  requireState(authority(gate,request)===true,'trusted-review-missing');
  requireState(head(root)===demand.baseline && gate.stagedTree===git(root,'write-tree') &&
    !git(root,'diff','--name-only') && !git(root,'ls-files','--others','--exclude-standard'),'edited-after-gate');
  const commit=git(root,'commit-tree',gate.stagedTree,'-p',demand.baseline,'-m',cardCommitMessage(demand).subject,
    '-m',cardCommitMessage(demand).body);
  requireState(fingerprint(git(root,'diff','--no-renames','--name-only',demand.baseline,commit).split('\n').sort())===
    fingerprint(all),'monorepo-scope-drift');
  git(root,'update-ref','refs/heads/feature/see-'+demand.executionId,commit,'0'.repeat(commit.length));
  const impact=analyzeImpact(root,refreshed,all,{reference:demand.baseline});
  return {commit,version,migration:{path:migration,hash:stamp(join(root,migration))},tree:gate.stagedTree,gate,files:all,projected:impact.projectedFiles,
    consumers:impact.runtimes.map(runtime=>runtime.id),checks:gate.verification.map(check=>({id:check.id,evidenceHash:check.evidenceHash})),
    context:{id:prepared.id,knowledge:prepared.resources.knowledge.retrieved.length,mode:prepared.mode,requirements:prepared.requirements.length,
      baseline:prepared.baseline.fingerprint,agents:0},workflow:'workflow.prepare/reconcile'};
}
