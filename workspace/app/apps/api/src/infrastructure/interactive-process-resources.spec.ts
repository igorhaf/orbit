import assert from 'node:assert/strict';
import test from 'node:test';
import {InteractiveProcessResourceTracker,readProcessSnapshot,type ProcessSnapshot} from './interactive-process-resources';
import {isInteractiveProcessResources} from '../execution/process-resource-contract';

const sample=(changes:Partial<ProcessSnapshot>={}):ProcessSnapshot=>({identity:'123',userCpuTicks:10n,systemCpuTicks:5n,rssKiB:1000,readBytes:1024n,writeBytes:2048n,...changes});

test('process interval attributes bounded deltas and rejects PID reuse or missing data',()=>{
  let current:ProcessSnapshot|null=sample();const tracker=new InteractiveProcessResourceTracker(()=>current,100);
  tracker.begin('a');current=sample({userCpuTicks:13n,systemCpuTicks:7n,rssKiB:1400,readBytes:4096n,writeBytes:null});
  const measured=tracker.finish('a',true)!;
  assert.deepEqual(measured.resources,{source:'linux-process-interval',measurementStatus:'observed',userCpuMs:30,systemCpuMs:20,rssBoundaryMaxKiB:1400,readKiB:3,writeKiB:null});
  assert.ok(isInteractiveProcessResources(measured.resources));assert.equal(tracker.finish('a',true),undefined);
  tracker.begin('b');current=sample({identity:'456'});assert.equal(tracker.finish('b',true)?.resources.measurementStatus,'unavailable');
  tracker.begin('c');current=null;assert.equal(tracker.finish('c',true)?.resources.measurementStatus,'unavailable');
});

test('concurrent turns or unrelated RPCs are never double-attributed',()=>{
  const tracker=new InteractiveProcessResourceTracker(()=>sample(),100);
  tracker.begin('a');tracker.request('turn/start','a');tracker.begin('b');tracker.request('turn/interrupt','b');
  assert.equal(tracker.finish('a',true)?.resources.measurementStatus,'overlap');
  assert.equal(tracker.finish('b',true)?.resources.measurementStatus,'overlap');
  tracker.begin('c');tracker.request('model/list',undefined);assert.equal(tracker.finish('c',true)?.resources.measurementStatus,'overlap');
  tracker.begin('d',true);assert.equal(tracker.finish('d',true)?.resources.measurementStatus,'overlap');
  tracker.begin('e');assert.equal(tracker.finish('e',false)?.resources.measurementStatus,'interrupted');
});

test('Linux process snapshots collect genuine CPU and RSS boundary information',{skip:process.platform!=='linux'},()=>{
  const tracker=new InteractiveProcessResourceTracker(()=>readProcessSnapshot(process.pid));
  tracker.begin('real');const until=performance.now()+80;while(performance.now()<until){Math.sqrt(4321)}
  const observation=tracker.finish('real',true)!;assert.equal(observation.resources.measurementStatus,'observed');
  if(observation.resources.measurementStatus==='observed'){assert.ok(observation.resources.userCpuMs+observation.resources.systemCpuMs>0);assert.ok(observation.resources.rssBoundaryMaxKiB>0)}
});
