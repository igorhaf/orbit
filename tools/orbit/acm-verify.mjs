import {constants} from 'node:fs';
import {open} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {apiProviderAdapter,modelId,ProviderFault} from './acm-adapters.mjs';
import {serviceCredentialVault} from './acm-credentials.mjs';

const identity=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(value);
const fields=['provider','model','reference','credentialDirectory','releaseOfAuthorization','workspaceId','actorId','expiresAt'];
const sha=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

async function loadGrant(path){
  if(typeof path!=='string'||!isAbsolute(path))throw new ProviderFault('private-grant-required');
  const file=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const info=await file.stat();
    if(!info.isFile()||info.uid!==process.getuid()||(info.mode&0o077)||info.nlink!==1||
      info.size<2||info.size>8192)throw new ProviderFault('private-grant-required');
    const buffer=Buffer.alloc(info.size+1);
    const {bytesRead}=await file.read(buffer,0,buffer.length,0);
    if(bytesRead!==info.size)throw new ProviderFault('private-grant-required');
    return JSON.parse(buffer.subarray(0,bytesRead).toString('utf8'));
  }finally{await file.close();}
}

export async function verifyConnection(grantPath,{transport=fetch,clock=Date.now}={}){
  const grant=await loadGrant(grantPath);
  const expiry=Date.parse(grant?.expiresAt);
  if(!grant||Object.keys(grant).length!==fields.length||fields.some(key=>!Object.hasOwn(grant,key))||
    !['openai','anthropic'].includes(grant.provider)||!modelId(grant.model)||
    !identity(grant.reference)||!identity(grant.workspaceId)||!identity(grant.actorId)||
    !sha(grant.releaseOfAuthorization)||!Number.isFinite(expiry)||expiry<=clock()||
    typeof grant.credentialDirectory!=='string'||!isAbsolute(grant.credentialDirectory))
    throw new ProviderFault('invalid-verification-grant');

  const scope={runtimeId:'acm-test',productId:'orbit',projectId:'t22',workspaceId:grant.workspaceId,actorId:grant.actorId};
  const binding={reference:grant.reference,scope,provider:grant.provider,billing:'usage',version:1,testOnly:true};
  const vault=serviceCredentialVault({directory:grant.credentialDirectory,bindings:[binding],
    authorize:request=>request.operation==='probe'&&expiry>clock()});
  const adapter=apiProviderAdapter(grant.provider,{transport});
  const signal=AbortSignal.timeout(7000);
  const {secret}=await vault.resolve({...binding,mode:'isolated-probe',operation:'probe',signal});
  const result=await adapter.probe({model:grant.model,secret,signal});
  return {schemaVersion:1,operation:'t22-model-metadata',scope:'isolated',
    provider:grant.provider,transport:adapter.transport,model:grant.model,accountAccess:result.accountAccess,
    observedAt:new Date(clock()).toISOString(),authorization:grant.releaseOfAuthorization};
}

if(process.argv[1]===import.meta.filename){
  try{
    if(process.argv.length!==4||process.argv[2]!=='--grant')throw new ProviderFault('use--grant-private-file');
    const result=await verifyConnection(process.argv[3]);
    console.log(JSON.stringify(result));
  }catch(error){
    const known=['private-grant-required','invalid-verification-grant','use--grant-private-file',
      'denied','authentication-required','not-authorized','rate-limited','unavailable','invalid-provider-response'];
    const code=error instanceof ProviderFault&&known.includes(error.code)?error.code:'verification-unavailable';
    console.error(JSON.stringify({operation:'t22-model-metadata',status:'failed',code}));
    process.exitCode=1;
  }
}
