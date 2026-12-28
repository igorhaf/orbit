import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {Worker} from 'node:worker_threads';
import assert from 'node:assert/strict';
import {createServer,request} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {openTrafficSwitch} from './traffic-switch.mjs';

const operation='a'.repeat(64);
const channels=['web','api'];
async function fixture(t,component='fixture'){
  const servers=[],blocked=[],events=[];
  async function create(name,char){
    const slot={commit:char.repeat(40),artifact:char.repeat(64)};
    for(const channel of channels){
      const server=createServer((req,res)=>{
        if(req.url==='/health'){
          res.end(JSON.stringify({component,channel,commit:slot.commit,artifact:slot.artifact,healthy:true}));
          return;
        }
        const tag=name+'-'+channel;
        events.push(tag);
        res.writeHead(200,{'connection':'close'});
        res.write(tag);
        if(req.url==='/stream')blocked.push(()=>res.end('-end'));
        else res.end();
      });
      server.listen(0,'127.0.0.1');
      await once(server,'listening');
      slot[channel]=server.address().port;
      servers.push(server);
    }
    return slot;
  }
  const initial=await create('original','1'),candidate=await create('candidate','2');
  function read(port,path='/',first=()=>{}){
    return new Promise((resolve,reject)=>{
      const req=request({host:'127.0.0.1',port,path,agent:false,timeout:3500},res=>{
        let data='';
        res.on('data',chunk=>{if(!data)first();data+=chunk;});
        res.on('end',()=>resolve(data));
        res.on('error',reject);
      });
      req.on('timeout',()=>req.destroy(Error('timeout')));
      req.on('error',reject);
      req.end();
    });
  }
  const probe=async({slot,channel})=>JSON.parse(await read(slot[channel],'/health'));
  let router;
  const start=async(options={})=>{
    router=await openTrafficSwitch({component,initial,listen:{web:0,api:0},probe,
      authorize:(_,id)=>id===operation?id:null,...options});
    return router;
  };
  t.after(async()=>{
    for(const release of blocked)release();
    for(const server of servers){server.closeAllConnections();server.close();}
    await router?.close();
  });
  return {start,initial,candidate,blocked,events,read,probe};
}

for(const component of ['fixture','forge','workspace'])test(component+' keeps web and API streams during cutover without dropping or replaying requests',async t=>{
  const {start,read,candidate,blocked,events}=await fixture(t,component);
  const router=await start();
  const streams=[];
  for(const channel of channels){
    const ready=Promise.withResolvers();
    streams.push(read(router.front[channel],'/stream',ready.resolve));
    await ready.promise;
  }
  const switching=router.switchTo(candidate,operation);
  await assert.rejects(router.switchTo(candidate,operation),/switch-not-ready/);
  const result=await switching;
  assert.equal(result.status,'switched');
  assert.equal(result.remaining,2);
  for(let i=0;i<10;i++){
    assert.deepEqual(await Promise.all(channels.map(key=>read(router.front[key]))),['candidate-web','candidate-api']);
  }
  assert.equal(router.status().remaining,2);
  for(const release of blocked)release();
  assert.deepEqual(await Promise.all(streams),['original-web-end','original-api-end']);
  for(let i=0;i<20&&router.status().remaining;i++)await delay(5);
  assert.equal(router.status().draining,null);
  assert.equal(events.length,22);
  assert.deepEqual(events.slice(0,2),['original-web','original-api']);
});

test('bad health, wrong artifact, unapproved target and revoked grant leave both listeners on the original',async t=>{
  const {start,read,candidate,initial,probe}=await fixture(t);
  let checks=0;
  const router=await start({authorize:(_,id)=>++checks===2?null:id});
  await assert.rejects(router.switchTo({...candidate,api:initial.web},operation),/overlapping/);
  await assert.rejects(router.switchTo(candidate,operation),/unauthorized/);
  await assert.rejects(router.switchTo({...candidate,artifact:'0'.repeat(64)},operation),/unhealthy/);
  await assert.rejects(router.switchTo({...candidate,api:candidate.web,web:candidate.api},operation),/unhealthy/);
  assert.deepEqual(await Promise.all(channels.map(key=>read(router.front[key]))),['original-web','original-api']);
  await assert.rejects(openTrafficSwitch({component:'core',initial,probe,authorize:()=>null}),/invalid-traffic-host/);
});

test('failed post-switch health restores both listeners and rejects replay',async t=>{
  const {start,read,initial,candidate,probe}=await fixture(t);
  let checks=0;
  const router=await start({probe:async args=>{
    const result=await probe(args);
    if(args.slot.commit===candidate.commit&&args.channel==='api'&&++checks===2)result.healthy=false;
    return result;
  }});
  const result=await router.switchTo(candidate,operation);
  assert.equal(result.status,'rolled-back');
  assert.equal(router.status().active,initial.commit);
  await assert.rejects(router.switchTo(candidate,operation),/invalid-switch-operation/);
  assert.deepEqual(await Promise.all(channels.map(key=>read(router.front[key]))),['original-web','original-api']);
});

test('both ports respond while synchronous approval blocks the main event loop',async t=>{
  // Backends and clients must run independently of the intentionally blocked test thread.
  const services=new Worker(`
    const {parentPort}=require('node:worker_threads');
    const {createServer}=require('node:http');
    const names=['old-web','old-api','new-web','new-api'];
    Promise.all(names.map(name=>new Promise(resolve=>{
      const server=createServer((req,res)=>res.end(name));
      server.listen(0,'127.0.0.1',()=>resolve(server.address().port));
    }))).then(ports=>parentPort.postMessage(ports));
  `,{eval:true,env:{},execArgv:[]});
  t.after(()=>services.terminate());
  const [[web,api,nextWeb,nextApi]]=await once(services,'message');
  const initial={api,web,commit:'1'.repeat(40),artifact:'1'.repeat(64)};
  const next={api:nextApi,web:nextWeb,commit:'2'.repeat(40),artifact:'2'.repeat(64)};
  const samples=[];
  const router=await openTrafficSwitch({component:'workspace',initial,listen:{api:0,web:0},
    probe:async({slot,component,channel})=>({...slot,component,channel,healthy:true}),
    authorize:({front},id)=>{
      const body=execFileSync(process.execPath,['--input-type=module','-e',`
        const responses=await Promise.all(process.argv.slice(1).map(async port=>
          (await fetch('http://127.0.0.1:'+port,{headers:{connection:'close'}})).text()));
        console.log(responses.join(','));
      `,String(front.web),String(front.api)],{env:{},encoding:'utf8',timeout:3000});
      samples.push(body.trim());
      return id;
    }});
  t.after(()=>router.close());
  assert.equal((await router.switchTo(next,operation)).status,'switched');
  assert.deepEqual(samples,['old-web,old-api','old-web,old-api','new-web,new-api']);
});

test('rollback keeps streams from both releases, then reuses the drained slot',async t=>{
  const {start,read,initial,candidate,probe,blocked}=await fixture(t);
  const check=Promise.withResolvers(),resume=Promise.withResolvers();
  let checks=0;
  const router=await start({authorize:(_,id)=>id,probe:async args=>{
    const response=await probe(args);
    if(args.slot.commit===candidate.commit&&args.channel==='web'&&++checks===2){
      check.resolve();
      await resume.promise;
      return {...response,healthy:false};
    }
    return response;
  }});
  const first=Promise.withResolvers(),second=Promise.withResolvers();
  const old=read(router.front.web,'/stream',first.resolve);
  await first.promise;
  const change=router.switchTo(candidate,operation);
  await check.promise;
  const fresh=read(router.front.api,'/stream',second.resolve);
  await second.promise;
  resume.resolve();
  const result=await change;
  assert.equal(result.status,'rolled-back');
  assert.equal(result.active,initial.commit);
  assert.equal(result.draining,candidate.commit);
  assert.equal(result.connections,1);
  assert.equal(result.remaining,1);
  const retry='b'.repeat(64);
  await assert.rejects(router.switchTo(candidate,retry),/switch-not-ready/);
  for(const release of blocked)release();
  assert.deepEqual(await Promise.all([old,fresh]),['original-web-end','candidate-api-end']);
  for(let i=0;i<40&&router.status().remaining;i++)await delay(5);
  assert.equal(router.status().remaining,0);
  assert.equal((await router.switchTo(candidate,retry)).status,'switched');
});

test('a busy web port does not leave the API listening after a failed startup',async t=>{
  const {start}=await fixture(t);
  const api=createServer(),web=createServer();
  const bind=async(server,port=0)=>{
    server.listen(port,'127.0.0.1');
    await once(server,'listening');
    return server.address().port;
  };
  t.after(()=>{api.close();web.close();});
  const listen={api:await bind(api),web:await bind(web)};
  await new Promise(done=>api.close(done));
  for(let attempt=0;attempt<3;attempt++){
    await assert.rejects(start({listen}),{code:'EADDRINUSE',port:listen.web});
    assert.equal(await bind(api,listen.api),listen.api);
    await new Promise(done=>api.close(done));
  }
  await new Promise(done=>web.close(done));
  const router=await start({listen});
  assert.deepEqual(router.front,listen);
});
