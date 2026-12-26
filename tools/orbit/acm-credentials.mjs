import {constants} from 'node:fs';
import {open,stat} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {ProviderFault} from './acm-adapters.mjs';

const referenceId=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/;

// The service manager mounts per-service credential files. Host provisioning
// maps names to accounts and scopes. Only the producing service can rotate them.
export function serviceCredentialVault({directory,bindings,authorize}){
  if(typeof directory!=='string'||!isAbsolute(directory)||!Array.isArray(bindings)||typeof authorize!=='function')
    throw new Error('Private credential directory and policy required');
  const table=new Map();
  for(const entry of bindings){
    if(!referenceId.test(entry.reference??'')||table.has(entry.reference)||
      !['usage','subscription'].includes(entry.billing))throw new Error('Invalid credential binding');
    table.set(entry.reference,structuredClone(entry));
  }
  return {
    async resolve(request){
      const entry=table.get(request.reference);
      const isolatedProbe=request.mode==='isolated-probe'&&request.operation==='probe'&&
        entry?.testOnly===true&&entry.billing==='usage'&&entry.scope?.runtimeId==='acm-test';
      const production=request.mode==='prod'&&entry?.testOnly!==true;
      if((!production&&!isolatedProbe)||!entry||request.signal.aborted||entry.provider!==request.provider||
        entry.billing!==request.billing||entry.version!==request.version||
        !['runtimeId','productId','projectId','workspaceId','actorId'].every(key=>entry.scope[key]&&entry.scope[key]===request.scope[key])||
        authorize(request)!==true)throw new ProviderFault('denied');
      if(entry.billing==='subscription'){
        // Host-provisioned opaque identity. CLI auth material never enters ACM.
        if(!referenceId.test(entry.profile??''))throw new ProviderFault('authentication-required');
        return {profile:entry.profile,billing:entry.billing,simulated:false};
      }
      let file;
      try{
        const folder=await stat(directory);
        if(!folder.isDirectory()||(folder.mode&0o022))throw new ProviderFault('denied');
        file=await open(join(directory,entry.reference),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
        const info=await file.stat();
        if(!info.isFile()||(info.mode&0o077)||info.size<1||info.size>8192)throw new ProviderFault('denied');
        const bytes=Buffer.alloc(8193);
        try{
          const {bytesRead}=await file.read(bytes,0,bytes.length,0);
          if(bytesRead!==info.size)throw new ProviderFault('denied');
          if(request.signal.aborted||authorize(request)!==true)throw new ProviderFault('denied');
          return {secret:bytes.subarray(0,bytesRead).toString('utf8').replace(/\r?\n$/,''),billing:entry.billing,simulated:false};
        }finally{bytes.fill(0);}
      }catch(error){
        if(error instanceof ProviderFault)throw error;
        throw new ProviderFault('authentication-required');
      }finally{await file?.close();}
    }
  };
}
