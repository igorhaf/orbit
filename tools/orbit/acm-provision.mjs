import {constants} from 'node:fs';
import {lstat,open,writeFile} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {createHash} from 'node:crypto';
import {modelId,ProviderFault} from './acm-adapters.mjs';

const id=value=>typeof value==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(value);

export async function provisionVerification({directory,provider,model,reference,workspaceId,actorId,authorizationFile}){
  if(typeof directory!=='string'||!isAbsolute(directory)||!['openai','anthropic'].includes(provider)||
    !modelId(model)||!id(reference)||reference==='t22-grant'||!id(workspaceId)||!id(actorId)||
    typeof authorizationFile!=='string'||!isAbsolute(authorizationFile))throw new ProviderFault('invalid-test-config');
  const folder=await lstat(directory);
  if(!folder.isDirectory()||folder.uid!==process.getuid()||(folder.mode&0o077))
    throw new ProviderFault('private-test-directory-required');
  const credential=await lstat(join(directory,reference));
  if(!credential.isFile()||credential.uid!==process.getuid()||(credential.mode&0o077)||credential.nlink!==1||
    credential.size<1||credential.size>8192)throw new ProviderFault('test-credential-required');

  const file=await open(authorizationFile,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  let digest;
  try{
    const info=await file.stat();
    if(!info.isFile()||info.uid!==process.getuid()||(info.mode&0o077)||info.nlink!==1||
      info.size<1||info.size>8192||info.dev===credential.dev&&info.ino===credential.ino)
      throw new ProviderFault('private-authorization-receipt-required');
    const data=Buffer.alloc(info.size+1);
    try{
      const {bytesRead}=await file.read(data,0,data.length,0);
      if(bytesRead!==info.size)throw new ProviderFault('private-authorization-receipt-required');
      digest=createHash('sha256').update(data.subarray(0,bytesRead)).digest('hex');
    }finally{data.fill(0);}
  }finally{await file.close();}
  const path=join(directory,'t22-grant.json');
  await writeFile(path,JSON.stringify({provider,model,reference,credentialDirectory:directory,
    workspaceId,actorId,releaseOfAuthorization:digest,expiresAt:new Date(Date.now()+900000).toISOString()})+'\n',
    {mode:0o600,flag:'wx'});
  return path;
}

if(process.argv[1]===import.meta.filename){
  try{
    const [directory,provider,model,reference,workspaceId,actorId,authorizationFile,...extra]=process.argv.slice(2);
    if(extra.length||!authorizationFile)throw new ProviderFault('use-directory-provider-model-reference-workspace-actor-authorization-file');
    const path=await provisionVerification({directory,provider,model,reference,workspaceId,actorId,authorizationFile});
    console.log(JSON.stringify({operation:'t22-provision',path}));
  }catch(error){
    let code='test-provision-unavailable';
    if(error instanceof ProviderFault)code=error.code;
    if(error?.code==='EEXIST')code='grant-already-exists';
    console.error(JSON.stringify({operation:'t22-provision',status:'failed',code}));
    process.exitCode=1;
  }
}
