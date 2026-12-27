// Loopback data plane for a stable Control host. Only the supervisor supplies
// slots and authorization. One pointer routes both listeners, per connection.
import {openForwarder} from './traffic-forwarder.mjs';

const channels=['api','web'];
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
  let active=slot(initial),busy=false;
  check(ports.every(p=>p===0||validPort(p)&&p!==active.api&&p!==active.web)&&
    (!ports[0]||ports[0]!==ports[1]),'invalid-listeners');
  const attempted=new Set();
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
  await healthy(active);
  const forwarder=await openForwarder(active,ports);
  const {front,exited}=forwarder;
  const status=()=>({component,active:active.commit,busy,...forwarder.status()});
  function select(target){
    forwarder.select(target);
    active=target;
  }
  async function close(){
    check(!busy,'switch-in-progress');
    await forwarder.close();
  }
  async function switchTo(candidate,operation){
    const {closed,failed,draining}=status();
    check(!closed&&!failed&&!busy&&!draining,'switch-not-ready');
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
        check(!status().closed&&!status().failed,'traffic-worker-unavailable');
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
  return {front,status,switchTo,close,exited};
}
