import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {loadWorkspaceConfig} from './workspace-config.mjs';
import {buildCatalog} from './catalog.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const root=resolve(import.meta.dirname,'../..');
export function compareInputs(current,prior){const delta={};for(const [key,value] of Object.entries(current))delta[key]=prior?.[key]===value?'reused':prior?.[key]?'changed':'added';for(const key of Object.keys(prior??{}))if(!(key in current))delta[key]='removed';return delta;}
export function inventory({previous,fixture=false}={}){
 const config=loadWorkspaceConfig(root), registry=read(join(root,'workspace/app/apps/api/config/environment-catalog.json'));
 const catalog=buildCatalog(root,config,null,{cache:false});
 const runtimes=config.runtimes.map(r=>{const app=registry.applications.find(x=>x.path===r.app);let commit=null,tree=null,state='unknown';try{const repo=resolve(root,r.app);commit=execFileSync('git',['-C',repo,'rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();tree=execFileSync('git',['-C',repo,'rev-parse','HEAD^{tree}'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();state='code-observed'}catch{}const cat=catalog.runtimes.find(x=>x.id===r.id);return{id:r.id,path:r.app,stage:r.id==='dev'?'DEV':r.id==='prod'?'PROD':'registered-product',code:{state,commit,tree},registry:app?{state:'contract-observed',id:app.id,ports:[app.webPort,app.apiPort]}:{state:'unknown'},plugins:cat?.plugins.length??null,diagnostics:cat?.diagnostics??[],manifest:hash(readFileSync(join(root,r.app,'package.json')))};});
 const inputs={'orbit.workspace.json':hash(readFileSync(join(root,'orbit.workspace.json'))),'environment-catalog.json':hash(readFileSync(join(root,'workspace/app/apps/api/config/environment-catalog.json')))};
 for(const r of runtimes)inputs[r.path+'/package.json']=r.manifest;
 const now={schema:'orbit.reverse-inventory/1',baseline:git('rev-parse','HEAD'),runtimes,components:{core:{state:'code-observed',path:'packages/orbit-core'},ui:{state:'code-observed',path:'packages/orbit-ui'},control:{state:'planned-or-unobserved'},acm:{state:'contract-source-observed',path:'forge/app/apps/api/src/plugins/ai/codex-provider.ts'}},evidence:{state:'document-observed',path:'Data Doc/GOAL_003_CONSOLIDADO'},inputs,fingerprint:hash(JSON.stringify({runtimes,inputs}))};
 const old=previous?read(previous):null;now.delta=old?compareInputs(inputs,old.inputs):null;
 now.orphans=Object.keys(registry).filter(k=>!['phase','applications'].includes(k));now.plan={mode:'dry-run',changes:[],unknowns:['CONTROL runtime/repository','ACM deployment','HOMOLOG/PROD mounted revisions','operational process/data observations'],preserveHistory:true};
 if(fixture){const projected={...registry,applications:[...registry.applications,{id:'orphan-fixture',path:'products/missing/app'}]};now.plan.changes.push({path:'registry.applications.orphan-fixture',action:'report-only',reason:'synthetic registry divergence; source is unchanged'});now.plan.orphans=projected.applications.filter(a=>!config.runtimes.some(r=>r.app===a.path)).map(a=>a.id);}
 return now;
}
export async function execute(_command,args){let previous;const i=args.indexOf('--previous');if(i>=0)previous=args[i+1];const fixture=args.includes('--fixture-orphan');const value=inventory({previous,fixture});return value;}
