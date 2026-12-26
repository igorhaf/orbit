import {DatabaseSync} from 'node:sqlite';
import {modelRegistry} from './dmr.mjs';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {controlConnections} from './acm-control.mjs';
import {apiProviderAdapter} from './acm-adapters.mjs';
import {connectivityManager} from './acm.mjs';
import {candidate} from './control-candidate.mjs';

export async function startLaboratory(){
  const cleanup=[];
  const scope={runtimeId:'laboratory',productId:'orbit',projectId:'synthetic',workspaceId:'example',actorId:'operator'};
  try{
    const root=candidate({after:callback=>cleanup.unshift(callback)});
    const {launch}=await import(pathToFileURL(join(root,'service.mjs')));
    let generation=0;
    const provider=apiProviderAdapter('openai',{simulated:true,transport:async(url,options)=>{
      if(options.method==='GET'&&url==='https://api.openai.com/v1/models'){
        generation++;
        const ids=generation===1?['synthetic-model']:generation===2?
          ['synthetic-model','synthetic-new']:['synthetic-new'];
        return Response.json({object:'list',data:ids.map(id=>({object:'model',id}))});
      }
      if(options.method!=='GET'||url!=='https://api.openai.com/v1/models/synthetic-model')
        throw new Error('Only laboratory metadata is available');
      return Response.json({id:'synthetic-model'});
    }});
    const manager=connectivityManager({mode:'laboratory',adapters:[provider],
      authorize:({principal,operation})=>principal==='operator'&&['configure','inspect','probe','revoke','catalog','evaluate'].includes(operation),
      vault:{resolve:async()=>({secret:'synthetic',billing:'usage',simulated:true})}});
    const db=new DatabaseSync(':memory:');
    cleanup.unshift(()=>db.close());
    const registry=modelRegistry({manager,db,authorize:({principal})=>principal==='operator'});
    const preview={purpose:'fixture',dataClass:'internal',paid:true,requires:['text'],inputTokens:10,maxOutputTokens:10};
    const connections=controlConnections(manager,[{id:'laboratorio',transport:provider.transport,reference:'synthetic',
      scope,models:['synthetic-model'],purposes:['fixture'],dataClasses:['internal'],efforts:[]}],{registry,preview});
    cleanup.unshift(connections.schedule('operator',3600000));
    const perform=connections.perform;
    const panel={...connections,async perform(role,request){
      await perform(role,request);
      if(request.action==='acm-register'||request.action==='acm-reconnect'||request.action==='acm-check'){
        const amount=request.action==='acm-check'?3:1;
        registry.publish(role,request.target,'synthetic-model',{source:'contract',reference:'fixture-'+amount,
          effective:Date.now(),table:{currency:'USD',lines:[{type:'input',unit:'token',amount,per:1000}]}});
      }
    }};
    const app=await launch({stage:'laboratory',connections:panel});
    cleanup.unshift(()=>app.close());
    const access=join(app.home,'access.json');
    await writeFile(access,JSON.stringify({operator:app.credentials.operator}),{mode:0o600,flag:'wx'});
    return {endpoint:app.endpoint,access,close:async()=>{for(const callback of cleanup.splice(0))await callback();}};
  }catch(error){
    for(const callback of cleanup)await callback();
    throw error;
  }
}

if(process.argv[1]===import.meta.filename){
  process.umask(0o077);
  const lab=await startLaboratory();
  console.log(JSON.stringify({endpoint:lab.endpoint,access:lab.access,simulated:true}));
  const stop=async()=>{await lab.close();process.exitCode=0;};
  process.once('SIGTERM',stop);
  process.once('SIGINT',stop);
}
