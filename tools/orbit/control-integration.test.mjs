import {renderEnvironments} from './control-workspace-view.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,readFileSync,chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';

const root=resolve(import.meta.dirname,'../..');
const runtime=join(root,'workspace/app/apps/api/src/plugins/environment-management/runtime');
process.env.ORBIT_ROOT_DIR=root;
const require=createRequire(join(root,'workspace/app/package.json'));
process.env.TSX_TSCONFIG_PATH=join(root,'workspace/app/apps/api/tsconfig.json');
const {register}=require('tsx/cjs/api');
const {require:load}=register({namespace:'g11-contract',tsconfig:join(root,'workspace/app/apps/api/tsconfig.json')});
const use=name=>load(join(runtime,name+'.ts'),import.meta.filename);
const {EnvironmentRequests}=use('../../../application/environment-operations');
const {PlatformHealthService}=use('host-monitor');
const {controlStatus,controlAction,controlSummary}=use('control-client');
const {ReleaseOperationsService}=use('release-operations');
const {EnvironmentManagementController}=use('../../../api/environment-management.controller');

test('T09 | authenticated Workspace controller and stable BIOS share one restart, receipt and service state',async t=>{
  const {candidate}=await import('./control-candidate.mjs');
  const source=candidate(t);
  const {launch}=await import(pathToFileURL(join(source,'service.mjs')));
  const instance=await launch({stage:'laboratory'});
  let closed=false;
  const stop=async()=>{await instance.close();closed=true;};
  t.after(async()=>{if(!closed)await stop();});
  const dir=mkdtempSync(join(tmpdir(),'orbit-private-link-')),file=join(dir,'link.json');
  function connect(secret){
    writeFileSync(file,JSON.stringify({endpoint:instance.endpoint,secret}),{mode:0o600});
  }
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const original=process.env;
  process.env={...original,ORBIT_ENV:'test',ORBIT_ROOT_DIR:root,ORBIT_CONTROL_MODE:'laboratory',
    ORBIT_CONTROL_CONNECTION:file,ORBIT_ENVIRONMENT_STATE_DIR:dir};
  t.after(()=>{process.env=original;});
  const host=new PlatformHealthService();
  const legacy=[];
  host.command=async(...args)=>{legacy.push(args);throw Error('second-authority');};
  const decisions=[];
  const operations=new EnvironmentRequests({
    enabled:()=>true,host,
    authorize:async(user,permission)=>{
      decisions.push({user,permission});
      if(user!=='manager')throw Error('not-allowed');
    },
    fail:(message,status)=>{throw Object.assign(new Error(message),{status});}
  });
  const controller=new EnvironmentManagementController(operations,{},{});
  const submit=(action,body={action},actor='manager')=>controller.action({orbitActor:actor},'orbit-dev',body);
  const receipt=(path,role='operator')=>fetch(instance.endpoint+path,{
    headers:{authorization:'Bearer '+instance.credentials[role]},signal:AbortSignal.timeout(2000)});
  const status=async()=>{const result=await receipt('/v1/status');assert.equal(result.status,200);return result.json();};
  const forge=async()=>(await status()).environments.find(row=>row.target==='orbit-dev');

  connect(instance.credentials.workspace);
  const view=await controlStatus();
  assert.equal(view.available,true);
  assert.equal(view.mode,'laboratory');
  assert.deepEqual(controlSummary(view).stages,['main']);
  assert.equal(controlSummary(view).refs.length,0);
  assert.equal(view.status.operationalAuthority,false);
  assert.equal(view.status.environments.find(item=>item.target==='acm'),undefined);
  assert.ok((await host.overview()).applications.find(row=>row.id==='orbit-dev').controlsAvailable);
  await assert.rejects(submit('restart',{action:'restart'},'reader'),/not-allowed/);
  assert.throws(()=>submit('restart',{action:'restart',unit:'other.service'}),{status:400});
  await assert.rejects(submit('deploy'),{status:400});
  await assert.rejects(controlAction('manager','acm','start'),{status:403});
  assert.equal((await status()).events.length,0);
  await submit('start');
  const before=await forge();
  const release=new ReleaseOperationsService();
  const row=await release.environment({id:'orbit-dev',nativeReady:true,path:join(root,'forge/app'),name:'Forge'},await controlStatus());
  const state={environments:[row],jobs:[],supervisor:controlSummary(await controlStatus())};
  const page=renderEnvironments(root,state,submit);
  assert.ok(page.button && !page.button.props.disabled);
  assert.match(page.html(),/Abrir BIOS/);
  await page.button.props.onClick();
  assert.equal(page.submissions.length,1);
  assert.match(page.updates[0],new RegExp('Reiniciar '+row.name));
  const [result]=page.submissions;
  assert.match(page.html(),new RegExp(result.operationId));
  assert.equal(result.authority,'control');
  const after=await forge();
  assert.ok(after.healthy);
  assert.notEqual(after.processes[0].pid,before.processes[0].pid);
  const history=(await status()).events.filter(event=>event.id===result.operationId);
  assert.equal(history.filter(event=>event.type==='done').length,1);
  assert.equal(history[0].actor,createHash('sha256').update('manager').digest('hex'));
  const fromWorkspace=(await controlStatus()).status.events.find(item=>item.id===result.operationId);
  assert.equal(fromWorkspace.type,'done');
  assert.equal(fromWorkspace.actor,undefined);
  assert.equal(fromWorkspace.target,'orbit-dev');
  assert.equal((await (await receipt('/v1/operations/'+result.operationId)).json()).status,'done');
  const screen=await fetch(instance.endpoint+'/',{headers:{Authorization:'Basic '+
    Buffer.from('observer:'+instance.credentials.observer).toString('base64')}});
  assert.match(await screen.text(),new RegExp(result.operationId));
  assert.ok(decisions.filter(row=>row.user==='manager').every(row=>row.permission==='environments.manage'));
  assert.equal(release.capabilities.nativePromotion,false);
  await assert.rejects(release.handle('/jobs','POST','manager',{target:'prod',operation:'update'}),{status:409});
  assert.equal(row.processManagementAvailable,true);
  assert.ok(row.services.some(service=>service.state==='active'),JSON.stringify([row.error,row.services]));
  const [operator,observer]=[instance.credentials.operator,instance.credentials.observer];
  assert.ok(!JSON.stringify(controlSummary(await controlStatus())).includes(operator));
  connect(observer);
  await assert.rejects(submit('restart'),{status:503});
  connect(instance.credentials.workspace);
  chmodSync(file,0o644);
  await assert.rejects(submit('start'),{status:503});
  chmodSync(file,0o600);
  process.env.ORBIT_CONTROL_MODE='prod';
  await assert.rejects(submit('restart'),{status:503});
  assert.equal((await forge()).processes[0].pid,after.processes[0].pid);
  process.env.ORBIT_CONTROL_MODE='laboratory';
  await stop();
  assert.deepEqual(await controlStatus(),{available:false});
  assert.equal((await host.overview()).applications.some(row=>row.controlsAvailable),false);
  await assert.rejects(submit('restart'),{status:503});
  delete process.env.ORBIT_CONTROL_CONNECTION;
  await assert.rejects(submit('restart'),{status:503});
  delete process.env.ORBIT_CONTROL_MODE;
  await assert.rejects(submit('restart'),{status:503});
  assert.deepEqual(legacy,[]);
  const offline=renderEnvironments(root,{...state,supervisor:controlSummary(await controlStatus()),
    environments:[{...row,processManagementAvailable:false}]},submit);
  assert.equal(offline.button,undefined);
  assert.match(offline.html(),/CONTROL.*indisponível/i);
  t.diagnostic(JSON.stringify({test:'T09',authority:result.authority,ui:'EnvironmentsPage.restart',calls:page.submissions.length,operationId:result.operationId,
    pidBefore:before.processes[0].pid,pidAfter:after.processes[0].pid,receipt:fromWorkspace.type,
    offline:'503',nativeMutations:legacy.length,realTargets:0}));
});

test('T09 | one entry point in the existing environments page retains the protected registry and manual workflow',()=>{
  const page=readFileSync(join(root,'workspace/app/apps/web/plugins/environment-management/EnvironmentsPage.tsx'),'utf8');
  for(const marker of ['Abrir BIOS','supervisor.state','processApplicationId','operationId','/environment-management/applications/',
    'Detalhes','/environment-management/jobs','environments.manage','/environments/','stop','restart','confirm('])assert.ok(page.includes(marker),marker);
  assert.doesNotMatch(page,/ORBIT_CONTROL_CONNECTION|x-orbit-proof|Authorization:/i);
});

test('G12 | a legacy plan cannot skip the global gate during handover',async t=>{
  const original=process.env;
  process.env={...original};
  t.after(()=>{process.env=original;});
  delete process.env.ORBIT_CONTROL_MODE;
  delete process.env.ORBIT_CONTROL_CONNECTION;
  const service=new ReleaseOperationsService();
  assert.equal(service.capabilities.nativePromotion,false);
  assert.equal(service.capabilities.publication,false);
  await assert.rejects(service.handle('/jobs','POST','manager',{target:'prod',operation:'update',planId:'old'}),
    error=>error.status===409 && /GRG/.test(error.message));
});
