#!/usr/bin/env node
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {runtimeEnvironment} from './plugin-state.mjs';

if(!process.argv.includes('--confirm-read-only'))throw new Error('Use --confirm-read-only; probe emits one OAM receipt and an anti-replay nonce.');
const root=process.cwd();
const config=JSON.parse(readFileSync(resolve(root,'orbit.workspace.json'),'utf8'));
const workspace=config.runtimes.find(item=>item.id==='prod'),forge=config.runtimes.find(item=>item.id==='dev');
if(!workspace||!forge)throw new Error('Forge and Workspace runtimes are required.');
const operatorEmail=runtimeEnvironment(root,workspace).ORBIT_BOOTSTRAP_ROOT_EMAIL;
const sharedRequire=createRequire(resolve(root,workspace.app,'package.json'));
sharedRequire('reflect-metadata');
sharedRequire('tsx/cjs/api').register();
const {Db}=sharedRequire(resolve(root,workspace.app,'apps/api/src/db.ts'));
const {IntegrationObservationCollector}=sharedRequire(resolve(root,workspace.app,'apps/api/src/integration-observation-collector.ts'));
const {callForgeRunGateway,callWorkspaceGateway}=sharedRequire(resolve(root,workspace.app,'apps/api/src/execution/forge-run-service-client.ts'));
const clients={
  forge:{runtime:workspace,component:'forge_gateway',client:callForgeRunGateway},
  workspace:{runtime:forge,component:'workspace_gateway',client:callWorkspaceGateway},
};
const results=[];
for(const [name,target] of Object.entries(clients)){
  const env=runtimeEnvironment(root,target.runtime);
  Object.assign(process.env,{DATABASE_URL:env.DATABASE_URL,ORBIT_FORGE_CODEX_SECRET:env.ORBIT_FORGE_CODEX_SECRET||'',ORBIT_FORGE_CODEX_ORIGIN:env.ORBIT_FORGE_CODEX_ORIGIN||'',ORBIT_WORKSPACE_CODEX_ORIGIN:env.ORBIT_WORKSPACE_CODEX_ORIGIN||'',ORBIT_ENV:env.ORBIT_ENV||'production',ORBIT_FORGE_CODEX_LOOPBACK_HTTP:env.ORBIT_FORGE_CODEX_LOOPBACK_HTTP||'',ORBIT_WORKSPACE_CODEX_LOOPBACK_HTTP:env.ORBIT_WORKSPACE_CODEX_LOOPBACK_HTTP||''});
  const db=new Db();let collector;
  try{
    collector=new IntegrationObservationCollector(db);collector.onModuleInit();
    let httpStatus=200,health=null;
    try{health=await target.client({operation:'gateway_health',actorEmail:operatorEmail},...(name==='workspace'?[5_000,collector.record]:[collector.record]));}
    catch(error){httpStatus=Number.isInteger(error?.status)?error.status:Number.isInteger(error?.statusCode)?error.statusCode:0;}
    await collector.onModuleDestroy();collector=undefined;
    const passed=httpStatus===200&&health?.schema==='orbit-gateway-health/1'&&health?.component===target.component&&health?.status==='available';
    results.push({component:target.component,httpStatus,status:health?.status,cloudflareTunnelEnabled:health?.cloudflareTunnelEnabled,observedAt:health?.observedAt,healthFieldsOnly:true,passed});
    if(!passed)process.exitCode=1;
  }finally{if(collector)await collector.onModuleDestroy().catch(()=>{});await db.onModuleDestroy();}
}
console.log(JSON.stringify({operation:'signed read-only gateway_health',results}));
