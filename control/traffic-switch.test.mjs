import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer,request} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {openTrafficSwitch} from './traffic-switch.mjs';

const operation='a'.repeat(64);
const channels=['web','api'];
async function fixture(t){
  const servers=[],blocked=[],events=[];
  async function create(name,char){
    const slot={commit:char.repeat(40),artifact:char.repeat(64)};
    for(const channel of channels){
      const server=createServer((req,res)=>{
        if(req.url==='/health'){
          res.end(JSON.stringify({component:'rumo',channel,commit:slot.commit,artifact:slot.artifact,healthy:true}));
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
    router=await openTrafficSwitch({component:'rumo',initial,listen:{web:0,api:0},probe,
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

test('web and API keep streaming across a joint cutover and drain without dropping or replaying requests',async t=>{
  const {start,read,candidate,blocked,events}=await fixture(t);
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
