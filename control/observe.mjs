// Read-only BIOS bootstrap. No product runtime, database, promotion queue or
// signing key is required to inspect the local Git references.
import {isDeepStrictEqual} from 'node:util';
import {userInfo} from 'node:os';
import {openSync,closeSync,constants,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {readSettings,readPrivateJson} from './native-settings.mjs';
import {repositoryMatrix,layout} from './inventory.mjs';
import {promotionApi} from './promotion-api.mjs';
import {checkBiosAccess} from './verify-bios.mjs';

// access(2) alone does not prove Landlock enforcement. Check the actual
// open operation, without reading any protected bytes.
function requireDenied(path){
  try{closeSync(openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK));}
  catch(error){if(error.code==='EACCES')return;throw error;}
  throw Error('missing-bios-isolation');
}

async function main(){
  const mode=process.argv[2];
  if(process.argv.length!==3||!['--check-host','--observe'].includes(mode))throw Error('invalid-command');
  const root=resolve(import.meta.dirname,'..');
  const directory=join(userInfo().homedir,'.config/orbit/control-git');
  requireDenied(join(directory,'pending.json'));
  const approver=join(directory,'../control-identities/approver.cred');
  if(lstatSync(approver,{throwIfNoEntry:false}))requireDenied(approver);
  const {config}=readSettings(directory);
  const {composition}=layout(root);
  const matrix=repositoryMatrix(root);
  function checkCurrent(){
    if(!isDeepStrictEqual(config,readPrivateJson(directory,'settings.json',8192))||
      !isDeepStrictEqual(composition,layout(root).composition))throw Error('reload-required');
  }
  const server=promotionApi({root,credentials:config.credentials,readOnly:true,checkCurrent,pending:()=>[]});
  if(mode==='--check-host'){
    const result=await checkBiosAccess(server,config.credentials,matrix);
    if(!isDeepStrictEqual(matrix,repositoryMatrix(root)))throw Error('bios-matrix-drift');
    console.log(JSON.stringify({...result,inboxAccess:false,listening:false}));
    return;
  }
  try{
    const url=await server.open(config.port);
    console.log(JSON.stringify({url,readOnly:true}));
    await new Promise(done=>{
      process.once('SIGTERM',done);
      process.once('SIGINT',done);
    });
  }finally{await server.close();}
}

main().catch(()=>{
  console.error('BIOS indisponível. Confira a configuração privada, as referências Git e a porta local.');
  process.exitCode=1;
});
