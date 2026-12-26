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
    const provider=apiProviderAdapter('openai',{simulated:true,transport:async(url,options)=>{
      if(options.method!=='GET'||url!=='https://api.openai.com/v1/models/synthetic-model')
        throw new Error('Only laboratory metadata is available');
      return Response.json({id:'synthetic-model'});
    }});
    const manager=connectivityManager({mode:'laboratory',adapters:[provider],
      authorize:({principal,operation})=>principal==='operator'&&['configure','inspect','probe','revoke'].includes(operation),
      vault:{resolve:async()=>({secret:'synthetic',billing:'usage',simulated:true})}});
    const connections=controlConnections(manager,[{id:'laboratorio',transport:provider.transport,reference:'synthetic',
      scope,models:['synthetic-model'],purposes:['fixture'],dataClasses:['internal'],efforts:[]}]);
    const app=await launch({stage:'laboratory',connections});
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
