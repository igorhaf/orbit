import {forgeApi} from '../tools/orbit/host-sources.mjs';
// Native Control entry point. Read operator-provisioned public keys and
// signed observations outside all Git trees. This process cannot sign.
import {readSettings,readPrivateJson} from './native-settings.mjs';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {userInfo} from 'node:os';
import {fingerprint,verifyProof,requireState,head,dirty} from '../tools/orbit/generation-baseline.mjs';
import {layout,verifyInitialComposition} from './inventory.mjs';
import {promotionApi} from './promotion-api.mjs';
import {setSchema} from './promotion-set.mjs';

const supervisorRoot=resolve(import.meta.dirname,'..');
export function nativeSettings(root,directory){
  const stage=root===supervisorRoot?'prod':'laboratory';
  const {config,keys:authorities}=readSettings(directory);
  const keys={stage,...authorities};
  const {credentials,coordination,port}=config;
  const revision=head(root),composition=fingerprint(layout(root).composition);
  const pending=()=>{
    requireState(fingerprint(config)===fingerprint(readPrivateJson(directory,'settings.json',8192))&&
      head(root)===revision&&fingerprint(layout(root).composition)===composition,'control-reload-required');
    const entries=readPrivateJson(directory,'pending.json',2097152);
    requireState(Array.isArray(entries)&&entries.length<=10,'invalid-inbox');
    return entries;
  };
  function observe(component,to,release,operation){
    const candidates=pending().filter(row=>fingerprint(row.intent)===operation);
    requireState(candidates.length===1,'withdrawn-promotion');
    const entry=candidates[0];
    const {body,approval,control}=entry.intent.plan.schema===setSchema?entry.witnesses[component]:entry.witness;
    requireState(body.schema==='orbit.control-observation/1'&&body.stage===stage&&body.revision===revision&&
      body.composition===composition&&body.operation===operation&&body.component===component&&
      body.to===to&&body.release===release&&verifyProof(approval,keys.approver,body)&&
      verifyProof(control,keys.supervisor,body),'untrusted-observation');
    const {observed}=body.live;
    requireState(Number.isSafeInteger(observed.checkedAt)&&observed.checkedAt<=Date.now()&&
      observed.checkedAt>Date.now()-60000&&observed.control?.stage===stage&&observed.control.authority===true&&
      observed.control.commit===revision&&observed.acm?.healthy===true&&observed.healthy===true,'inactive-control');
    if(stage==='prod')requireState(!dirty(root),'dirty-supervisor');
    return body.live;
  }
  return {port,coordination,options:{root,credentials,keys,pending,observe}};
}

async function start(mode){
  requireState(['--check','--serve'].includes(mode)&&process.argv.length===3,'invalid-command');
  const directory=join(userInfo().homedir,'.config/orbit/control-git');
  let settings;
  try{settings=nativeSettings(supervisorRoot,directory);}
  catch(error){
    if(error.code!=='ENOENT'||![directory,join(directory,'settings.json')].includes(error.path))throw error;
    console.error('Configuração ausente. Confira ~/.config/orbit/control-git/ ou prepare a instalação com node scripts/provision-control-git.mjs --prepare.');
    process.exitCode=1;
    return;
  }
  const {port,coordination,options}=settings;
  verifyInitialComposition(supervisorRoot);
  const pending=options.pending();
  requireState(!dirty(supervisorRoot),'dirty-supervisor');
  if(mode==='--check'){
    console.log(JSON.stringify({settings:'valid',pending:pending.length,listening:false}));
    return;
  }
  const {Pool}=createRequire(forgeApi)('pg');
  const coordinationPool=new Pool({host:coordination.host,user:coordination.user,port:coordination.port,
    database:coordination.database,ssl:false,connectionTimeoutMillis:3000,statement_timeout:5000,max:1});
  const server=promotionApi({...options,coordinationPool});
  try{
    await coordinationPool.query('SELECT 1');
    const url=await server.open(port);
    console.log(url);
    await new Promise(done=>{
      process.once('SIGTERM',done);
      process.once('SIGINT',done);
    });
  }finally{await server.close();await coordinationPool.end();}
}

if(process.argv[1]===import.meta.filename)start(process.argv[2]).catch(()=>{
  console.error('Control indisponível. Verifique os arquivos privados, a composição e a coordenação local.');
  process.exitCode=1;
});
