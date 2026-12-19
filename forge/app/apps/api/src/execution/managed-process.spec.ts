import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync} from 'node:fs';
import {access,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runManagedProcess} from './managed-process';

const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

test('managed process captures output and reports its exit code',async()=>{
  const result=await runManagedProcess(process.execPath,['-e','console.log("stdout");console.error("stderr")'],{cwd:tmpdir(),timeoutMs:2000});
  assert.equal(result.code,0);assert.match(result.stdout,/stdout/);assert.match(result.stderr,/stderr/);
});

test('managed process decodes split UTF-8 independently on stdout and stderr',async()=>{
  const script=`
    process.stdout.write(Buffer.from([0xc3]));
    process.stderr.write(Buffer.from([0xe2,0x82]));
    setTimeout(()=>{
      process.stdout.write(Buffer.from([0xa9]));
      process.stderr.write(Buffer.from([0xac]));
    },100);
  `;
  const result=await runManagedProcess(process.execPath,['-e',script],{cwd:tmpdir(),timeoutMs:2000});
  assert.equal(result.code,0);
  assert.equal(result.stdout,'é');
  assert.equal(result.stderr,'€');
});

test('a deadline kills the whole process group, including descendants',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-managed-process-'));const marker=join(root,'orphan');
  const script='const {spawn}=require("node:child_process");spawn(process.execPath,["-e",`process.on("SIGTERM",()=>{});setTimeout(()=>require("node:fs").writeFileSync(process.argv[1],"orphan"),500);setInterval(()=>{},1000)`,process.argv[1]],{stdio:"ignore"});setInterval(()=>{},1000)';
  try{
    await assert.rejects(()=>runManagedProcess(process.execPath,['-e',script,marker],{cwd:root,timeoutMs:80,killGraceMs:50}),/excedeu o prazo/);
    await delay(650);
    await assert.rejects(()=>access(marker));
  }finally{await rm(root,{recursive:true,force:true})}
});

test('cancelling an execution kills its process group',async()=>{
  const root=await mkdtemp(join(tmpdir(),'orbit-managed-cancel-'));const marker=join(root,'orphan');const controller=new AbortController();
  const script='const {spawn}=require("node:child_process");spawn(process.execPath,["-e",`process.on("SIGTERM",()=>{});setTimeout(()=>require("node:fs").writeFileSync(process.argv[1],"orphan"),500);setInterval(()=>{},1000)`,process.argv[1]],{stdio:"ignore"});setInterval(()=>{},1000)';
  try{
    const execution=runManagedProcess(process.execPath,['-e',script,marker],{cwd:root,timeoutMs:2000,killGraceMs:50,signal:controller.signal});
    setTimeout(()=>controller.abort(),50);
    await assert.rejects(()=>execution,/cancelado/);
    await delay(650);
    await assert.rejects(()=>access(marker));
  }finally{await rm(root,{recursive:true,force:true})}
});

test('failed commands preserve bounded diagnostic output',async()=>{
  const script='process.stdout.write("prefix-ok");process.stderr.write("prefix-failure");process.exitCode=7';
  const result=await runManagedProcess(process.execPath,['-e',script],{cwd:tmpdir(),timeoutMs:2000,maxOutputBytes:7});
  assert.equal(result.code,7);
  assert.equal(result.stdout,'efix-ok');
  assert.equal(result.stderr,'failure');
});

test('managed process flushes incomplete UTF-8 once on close within the output bound',async()=>{
  const script='process.stdout.write(Buffer.from([0x61,0x62,0x63,0xf0,0x9f]));process.stderr.write(Buffer.from([0x64,0x65,0x66,0xe2]));';
  const result=await runManagedProcess(process.execPath,['-e',script],{cwd:tmpdir(),timeoutMs:2000,maxOutputBytes:3});
  assert.equal(result.stdout,'bc\ufffd');
  assert.equal(result.stderr,'ef\ufffd');
});

test('optional command measurements preserve output and distinguish concurrently completed processes',{skip:process.platform!=='linux'||!existsSync('/usr/bin/time')},async()=>{
  const measured={cwd:tmpdir(),timeoutMs:3000,measureResources:true};
  const [busy,idle]=await Promise.all([
    runManagedProcess(process.execPath,['-e','const start=process.cpuUsage(); while(process.cpuUsage(start).user<150000){}; console.log("busy")'],measured),
    runManagedProcess(process.execPath,['-e','setTimeout(()=>{console.error("idle");process.exitCode=7},200)'],measured),
  ]);
  assert.equal(busy.code,0);assert.equal(busy.stdout.trim(),'busy');assert.equal(idle.code,7);assert.equal(idle.stderr.trim(),'idle');
  assert.ok(busy.resources);assert.ok(idle.resources);
  {
    assert.equal(busy.resources.source,'linux-command-rusage');assert.ok(busy.resources.peakRssKiB>0);
    assert.ok(busy.resources.userCpuMs+busy.resources.systemCpuMs>idle.resources.userCpuMs+idle.resources.systemCpuMs);
  }
});
