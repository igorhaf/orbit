// Only TCP forwarding runs in this worker. Synchronous Git and signature checks
// stay on the supervisor thread. No keys, credentials or request bodies over IPC.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {createServer,createConnection} from 'node:net';
import {once} from 'node:events';

const host='127.0.0.1';
const channels=['api','web'];
// The first word contains the selected slot (bit 30) and two 15-bit connection
// counts. A connection must claim its slot atomically with reading the selector.
// Four separate words hold the ports. Only a fully drained slot may be reused.
const selector=1<<30,mask=(1<<15)-1;
const index=state=>(state&selector)?1:0;
const count=(state,i)=>(state>>>(15*i))&mask;
const portIndex=(i,channel)=>1+i*2+channel;

function forward(memory,channel,client){
  let i,step;
  for(;;){
    const state=Atomics.load(memory,0);
    i=index(state);
    if(count(state,i)===mask){client.destroy();return;}
    step=1<<(15*i);
    if(Atomics.compareExchange(memory,0,state,state+step)===state)break;
  }
  const port=Atomics.load(memory,portIndex(i,channel));
  const upstream=createConnection({host,port,allowHalfOpen:true});
  const fail=()=>{client.destroy();upstream.destroy();};
  client.on('error',fail);
  upstream.on('error',fail);
  upstream.setTimeout(3000,fail);
  upstream.once('connect',()=>upstream.setTimeout(0));
  let remaining=2;
  const finish=()=>{if(!--remaining)Atomics.sub(memory,0,step);};
  client.once('close',finish);
  upstream.once('close',finish);
  client.pipe(upstream).pipe(client);
}

async function listen({memory,ports}){
  const servers=[],front={};
  let ready=false;
  for(const [i,channel] of channels.entries()){
    const server=createServer({allowHalfOpen:true},client=>{
      if(!ready)return client.destroy();
      forward(memory,i,client);
    });
    try{
      server.listen({host,port:ports[i],exclusive:true});
      await once(server,'listening');
    }catch(error){
      // A failed second bind must release the first listener before retry.
      await Promise.all(servers.map(open=>new Promise(done=>open.close(done))));
      throw error;
    }
    servers.push(server);
    front[channel]=server.address().port;
  }
  parentPort.once('message',()=>{
    ready=false;
    for(const server of servers)server.close();
    parentPort.close();
  });
  ready=true;
  parentPort.postMessage(front);
}

if(!isMainThread&&workerData?.orbitForwarder===true)await listen(workerData);

export async function openForwarder(initial,ports){
  const memory=new Int32Array(new SharedArrayBuffer(5*Int32Array.BYTES_PER_ELEMENT));
  const slots=[initial,null];
  function configure(i,target){
    slots[i]=target;
    for(const [channel,key] of channels.entries())Atomics.store(memory,portIndex(i,channel),target[key]);
  }
  configure(0,initial);
  const worker=new Worker(import.meta.filename,{
    workerData:{orbitForwarder:true,memory,ports},env:{},execArgv:[],name:'orbit-traffic'
  });
  let closed=false,failed=false;
  const exited=new Promise(resolve=>{
    worker.once('error',()=>{failed=true;});
    worker.once('exit',code=>{failed ||= !closed||code!==0;closed=true;resolve();});
  });
  let front;
  try{
    front=await Promise.race([once(worker,'message').then(([value])=>Object.freeze(value)),
      exited.then(()=>{throw Error('traffic-worker-unavailable');})]);
  }catch(error){
    // 'error' can precede native handle cleanup. Preserve the bind error.
    await exited;
    throw error;
  }
  function status(){
    const state=Atomics.load(memory,0),i=index(state),remaining=count(state,1-i);
    return {connections:count(state,i),remaining,draining:remaining?slots[1-i].commit:null,closed,failed};
  }
  function select(target){
    if(closed||failed)throw Error('traffic-worker-unavailable');
    const state=Atomics.load(memory,0),next=1-index(state);
    // Rollback may return to the previous slot while it is still draining.
    if(slots[next]!==target){
      if(count(state,next))throw Error('traffic-draining');
      configure(next,target);
    }
    Atomics.xor(memory,0,selector);
  }
  async function close(){
    if(!closed){closed=true;worker.postMessage('close');}
    await exited;
  }
  return {front,status,select,close,exited};
}
