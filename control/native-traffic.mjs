// Linux, same-user native services only. Collect no environment, command line,
// request body or credentials. A listener digest is not a build attestation.
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,readlinkSync,statSync} from 'node:fs';
import {get} from 'node:http';
import {join,resolve} from 'node:path';
import {promisify} from 'node:util';
import {loadComposition} from '../tools/orbit/composition-manifest.mjs';

const run=promisify(execFile);
const check=(ok,code)=>{if(!ok)throw Error(code);};
const host='127.0.0.1';
const channels=['api','web'];
const root=resolve(import.meta.dirname,'..');

async function listener(port,signal,expected){
  check(Number.isInteger(port)&&port>=1024&&port<=65535,'invalid-native-port');
  const {stdout}=await run('/usr/bin/ss',['-Hlntpe','sport = :'+port],{
    env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},timeout:1000,signal,maxBuffer:8192});
  const row=stdout.trim();
  const owners=[...row.matchAll(/,pid=(\d+),fd=(\d+)\)/g)];
  const inode=row.match(/\bino:(\d+)\b/)?.[1];
  check(!row.includes('\n')&&row.split(/\s+/)[3]===host+':'+port&&inode&&owners.length===1,
    'ambiguous-native-listener');
  const [,pid,fd]=owners[0],proc='/proc/'+pid;
  const uid=statSync(proc).uid;
  check(uid===process.getuid()&&readlinkSync(proc+'/fd/'+fd)==='socket:['+inode+']','wrong-socket-owner');
  const cwd=readlinkSync(proc+'/cwd'),exe=readlinkSync(proc+'/exe');
  const group=readFileSync(proc+'/cgroup','utf8').trim();
  const stat=readFileSync(proc+'/stat','utf8');
  const start=stat.slice(stat.lastIndexOf(') ')+2).split(' ')[19];
  check(/^\d+$/.test(start)&&!cwd.endsWith(' (deleted)')&&!exe.endsWith(' (deleted)'),'stale-native-process');
  if(expected)check(cwd===expected.cwd&&group.endsWith('/'+expected.unit),'wrong-native-service');
  const boot=readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim();
  return createHash('sha256').update(JSON.stringify({boot,uid,pid,start,exe,cwd,group,port,inode})).digest('hex');
}

function health(port,channel,signal){
  const api=channel==='api';
  return new Promise((resolve,reject)=>{
    const request=get({host,port,path:api?'/health':'/',agent:false,signal,headers:{
      'Accept-Encoding':'identity','Cache-Control':'no-cache'
    }},async response=>{
      try{
        const type=response.headers['content-type']?.split(';')[0].trim().toLowerCase();
        check(response.statusCode===200&&type===(api?'application/json':'text/html'),'unhealthy-native-response');
        const chunks=[];
        let size=0;
        for await(const chunk of response){
          size+=chunk.length;
          check(size<=(api?8192:1048576),'native-health-too-large');
          chunks.push(chunk);
        }
        const body=Buffer.concat(chunks).toString('utf8');
        let healthy=false;
        if(api){
          // JSON parse errors may contain response data. Never log them.
          try{healthy=JSON.parse(body)?.status==='ok';}catch{}
        }else healthy=/^<!doctype html>/i.test(body)&&/<\/html>\s*$/i.test(body)&&!body.includes('__next_error__');
        check(response.complete&&healthy,'unhealthy-native-body');
        resolve();
      }catch(error){response.destroy();reject(error);}
    });
    request.once('error',reject);
  });
}

export async function inspectEndpoint({port,channel,expected,identity,signal=AbortSignal.timeout(3000)}){
  check(channels.includes(channel),'invalid-native-channel');
  const before=await listener(port,signal,expected);
  if(identity!==undefined)check(before===identity,'native-listener-changed');
  await health(port,channel,signal);
  check(before===await listener(port,signal,expected),'native-listener-changed');
  return before;
}

export async function nativeProbe({component,channel,slot,signal}){
  const identity=slot.listeners?.[channel];
  check(typeof identity==='string'&&/^[0-9a-f]{64}$/.test(identity),'missing-listener-identity');
  await inspectEndpoint({port:slot[channel],channel,identity,signal});
  // The signed plan binds these observed listeners to the approved release.
  return {component,channel,healthy:true,commit:slot.commit,artifact:slot.artifact};
}

export async function inspectStableHosts(){
  const {runtimes}=JSON.parse(readFileSync(join(root,'orbit.workspace.json')));
  const hosts=[];
  for(const component of loadComposition(root).components){
    if(component.id==='core')continue;
    const runtime=runtimes.find(r=>r.id===component.runtime);
    check(runtime&&(component.sourceRoots.some(dir=>runtime.app===dir||runtime.app===dir+'/app')||
      runtime.app===component.checkout),'unexpected-native-root');
    for(const channel of channels){
      const port=runtime[channel+'Port'];
      const expected={cwd:join(root,runtime.app,'apps',channel),unit:'native-'+component.projectEnvironmentId+'-'+channel+'.service'};
      const identity=await inspectEndpoint({port,channel,expected});
      hosts.push({component:component.id,channel,port,identity});
    }
  }
  return {hosts,artifactVerified:false,activated:false};
}

if(process.argv[1]===import.meta.filename){
  check(process.argv.length===3&&process.argv[2]==='--check-hosts','invalid-command');
  console.log(JSON.stringify(await inspectStableHosts(),null,2));
}
