// Loopback data plane for a stable Control host. Only the supervisor supplies
// slots and authorization. One pointer routes both listeners, per connection.
import {createServer,createConnection} from 'node:net';
import {once} from 'node:events';

const channels=['api','web'];
const host='127.0.0.1';
const check=(ok,error)=>{if(!ok)throw new Error(error);};
const validPort=n=>Number.isInteger(n)&&n>=1024&&n<=65535;
function slot({commit,artifact,api,web,listeners}){
  check(/^[a-f0-9]{40}$/.test(commit)&&/^[a-f0-9]{64}$/.test(artifact)&&
    validPort(api)&&validPort(web)&&api!==web,'invalid-service-slot');
  const release={commit,artifact,api,web};
  if(listeners!==undefined){
    check(channels.every(key=>typeof listeners?.[key]==='string'&&/^[a-f0-9]{64}$/.test(listeners[key]))&&
      listeners.web!==listeners.api,'invalid-listener-identities');
    release.listeners=Object.freeze({api:listeners.api,web:listeners.web});
  }
  return Object.freeze(release);
}

export async function openTrafficSwitch({component,initial,listen,probe,authorize,journal}){
  check(['workspace','forge','gastro-oceanica','rumo'].includes(component)&&
    typeof probe==='function'&&typeof authorize==='function','invalid-traffic-host');
  const ports=channels.map(key=>listen[key]);
  let active=slot(initial),busy=false,closed=false,draining=null;
  check(ports.every(p=>p===0||validPort(p)&&p!==active.api&&p!==active.web)&&
    (!ports[0]||ports[0]!==ports[1]),'invalid-listeners');
  const connections=new Map(),servers=[],attempted=new Set();
  const status=()=>({component,active:active.commit,connections:connections.get(active)??0,
    draining:draining?.commit??null,remaining:connections.get(draining)??0,busy,closed});
  function select(next){
    const previous=active;
    active=next;
    draining=connections.has(previous)?previous:null;
  }
  function forward(channel,client){
    const selected=active;
    connections.set(selected,(connections.get(selected)??0)+1);
    const upstream=createConnection({host,port:selected[channel],allowHalfOpen:true});
    const fail=()=>{client.destroy();upstream.destroy();};
    client.on('error',fail);
    upstream.on('error',fail);
    upstream.setTimeout(3000,fail);
    upstream.once('connect',()=>{upstream.setTimeout(0);});
    let remaining=2;
    function finish(){
      if(--remaining)return;
      const count=connections.get(selected)-1;
      if(count)connections.set(selected,count);
      else{
        connections.delete(selected);
        if(draining===selected)draining=null;
      }
    }
    client.once('close',finish);
    upstream.once('close',finish);
    client.pipe(upstream).pipe(client);
  }
  async function healthy(target){
    const signal=AbortSignal.timeout(3000);
    const timeout=new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('health-timeout')),{once:true}));
    const checks=channels.map(async channel=>{
      const result=await probe({component,slot:target,channel,signal});
      check(result?.healthy===true&&result.component===component&&result.channel===channel&&
        result.commit===target.commit&&result.artifact===target.artifact,'unhealthy-service-slot');
    });
    await Promise.race([Promise.all(checks),timeout]);
  }
  async function close(){
    check(!busy,'switch-in-progress');
    closed=true;
    await Promise.all(servers.map(server=>new Promise(done=>server.close(done))));
  }
  const front={};
  await healthy(active);
  try{
    for(const [i,channel] of channels.entries()){
      const server=createServer({allowHalfOpen:true},client=>forward(channel,client));
      server.listen({host,port:ports[i],exclusive:true});
      await once(server,'listening');
      servers.push(server);
      front[channel]=server.address().port;
    }
  }catch(error){await close();throw error;}
  Object.freeze(front);
  async function switchTo(candidate,operation){
    check(!closed&&!busy&&!draining,'switch-not-ready');
    check(typeof operation==='string'&&/^[a-f0-9]{64}$/.test(operation)&&!attempted.has(operation),'invalid-switch-operation');
    const next=slot(candidate),previous=active;
    check(next.commit!==previous.commit&&new Set([front.api,front.web,previous.api,previous.web,next.api,next.web]).size===6,
      'overlapping-service-slots');
    const plan=Object.freeze({schema:'orbit.traffic-switch/1',component,front,previous,next});
    const confirm=()=>{
      // Synchronous reauthorization prevents yielding between the final check
      // and the route change. Never replay a failed request on the other slot.
      check(authorize(plan,operation)===operation,'unauthorized-switch');
    };
    busy=true;
    try{
      confirm();
      await Promise.all([healthy(previous),healthy(next)]);
      confirm();
      const record=journal?.(plan,operation);
      attempted.add(operation);
      select(next);
      let outcome='switched';
      try{
        await healthy(next);
        confirm();
      }catch{
        select(previous);
        await healthy(previous);
        outcome='rolled-back';
      }
      const result={operation,status:outcome,...status(),busy:false};
      record?.(result);
      return result;
    }finally{busy=false;}
  }
  return {front,status,switchTo,close};
}
