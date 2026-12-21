import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {closeSync,openSync} from 'node:fs';
import {access,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';

const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const supervisor=join(__dirname,'workspace-supervisor.py');
function run(root:string,script:string){
  const guard=openSync(join(root,'guard'),'w');
  try{return spawn('python3',['-I','-B',supervisor,'--fd-count','1','--parent',String(process.pid),'--',process.execPath,'-e',script],{stdio:['ignore','pipe','pipe',guard],env:{...process.env,ORBIT_WORKSPACE_SUPERVISOR_PARENT_PID:String(process.pid)}})}finally{closeSync(guard)}
}
function finished(child:ReturnType<typeof spawn>){return new Promise<number|null>((resolve,reject)=>{child.once('error',reject);child.once('close',resolve)})}

test('workspace supervisor preserves stdout, stderr and normal exit code',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-guardian-output-'));
  try{const child=run(root,'console.log("out");console.error("err");process.exit(7)');let out='',err='';child.stdout?.on('data',value=>out+=value);child.stderr?.on('data',value=>err+=value);assert.equal(await finished(child),7);assert.match(out,/out/);assert.match(err,/err/)}finally{await rm(root,{recursive:true,force:true})}
});

test('workspace supervisor drains orphaned setsid descendants even after they close descriptors',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-guardian-orphan-'));const marker=join(root,'escaped');
  const payload=`process.on('SIGTERM',()=>{});setTimeout(()=>require('node:fs').writeFileSync(${JSON.stringify(marker)},'escaped'),900);setInterval(()=>{},1000)`;
  const middle=`const c=require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(payload)}],{detached:true,stdio:'ignore'});c.unref()`;
  const command=`const c=require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(middle)}],{detached:true,stdio:'ignore'});c.unref();setTimeout(()=>process.exit(0),150)`;
  try{assert.equal(await finished(run(root,command)),0);await delay(1000);await assert.rejects(access(marker))}finally{await rm(root,{recursive:true,force:true})}
});

test('workspace supervisor cancellation drains descendants and reports unsafe run status',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-guardian-cancel-'));const marker=join(root,'escaped');
  const payload=`process.on('SIGTERM',()=>{});setTimeout(()=>require('node:fs').writeFileSync(${JSON.stringify(marker)},'escaped'),900);setInterval(()=>{},1000)`;
  const command=`require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(payload)}],{detached:true,stdio:'ignore'});console.log('ready');setInterval(()=>{},1000)`;
  try{const child=run(root,command);const done=finished(child);await new Promise<void>(resolve=>child.stdout?.once('data',()=>resolve()));child.kill('SIGTERM');assert.equal(await done,125);await delay(1000);await assert.rejects(access(marker))}finally{await rm(root,{recursive:true,force:true})}
});

test('workspace supervisor refuses an unexpected parent without starting the command',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-guardian-parent-'));const guard=openSync(join(root,'guard'),'w');
  try{const child=spawn('python3',['-I','-B',supervisor,'--fd-count','1','--parent','1','--',process.execPath,'-e','throw Error("must not execute")'],{stdio:['ignore','ignore','ignore',guard]});assert.equal(await finished(child),125)}finally{closeSync(guard);await rm(root,{recursive:true,force:true})}
});


test('measured provider process reports kernel resource usage through a private descriptor',async()=>{
  const {spawnProviderProcess}=await import('./provider-process');
  const observed:import('../ports/provider-process-observation').ProviderProcessObservation[]=[];
  const command='const until=Date.now()+45;while(Date.now()<until){};console.log("out");process.exit(7)';
  const processRun=spawnProviderProcess(process.execPath,['-e',command],{stdio:['ignore','pipe','pipe'],detached:true},{source:'prompt',runId:'fixture'},receipt=>{observed.push(receipt)});
  let output='';processRun.child.stdout?.on('data',chunk=>output+=chunk);
  assert.equal(await new Promise(resolve=>processRun.child.once('close',resolve)),7);
  await processRun.completion;
  assert.match(output,/out/);assert.equal(observed.length,1);assert.equal(observed[0].status,'failed');assert.equal(observed[0].runId,'fixture');
  const receipt=observed[0].resources;assert.ok(receipt?.source==='linux-command-rusage');assert.ok(receipt.peakRssKiB>0);assert.ok(receipt.userCpuMs>0);
});

test('interrupted provider process leaves resources unknown and records exactly one observation',async()=>{
  const {spawnProviderProcess}=await import('./provider-process');
  const observed:import('../ports/provider-process-observation').ProviderProcessObservation[]=[];
  const processRun=spawnProviderProcess(process.execPath,['-e','console.log("ready");setInterval(()=>{},1000)'],{stdio:['ignore','pipe','pipe'],detached:true},{source:'technical'},receipt=>{observed.push(receipt)});
  await new Promise<void>(resolve=>processRun.child.stdout?.once('data',()=>resolve()));
  processRun.child.kill('SIGTERM');await processRun.completion;
  assert.equal(observed.length,1);assert.equal(observed[0].status,'interrupted');assert.equal(observed[0].resources,null);
});
