import {forgeApi} from '../tools/orbit/host-sources.mjs';
// Native Control entry point. Read operator-provisioned public keys and
// signed observations outside all Git trees. This process cannot sign.
import {createPublicKey} from 'node:crypto';
import {openSync,closeSync,constants,fstatSync,lstatSync,realpathSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {userInfo} from 'node:os';
import {fingerprint,verifyProof,requireState,head,dirty} from '../tools/orbit/generation-baseline.mjs';
import {layout,verifyInitialComposition} from './inventory.mjs';
import {promotionApi} from './promotion-api.mjs';
import {setSchema} from './promotion-set.mjs';

const supervisorRoot=resolve(import.meta.dirname,'..');
const privateEntry=info=>info.uid===process.getuid()&&!(info.mode&0o077);
function read(directory,name,maxSize){
  requireState(realpathSync(directory)===directory&&privateEntry(lstatSync(directory)),'invalid-control-directory');
  const fd=openSync(join(directory,name),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const stat=fstatSync(fd);
    requireState(privateEntry(stat)&&stat.isFile()&&stat.nlink===1&&stat.size<=maxSize,'invalid-control-file');
    return JSON.parse(readFileSync(fd,'utf8'));
  }finally{closeSync(fd);}
}
function publicKey(pem){
  requireState(typeof pem==='string'&&pem.startsWith('-----BEGIN PUBLIC KEY-----'),'public-key-required');
  const key=createPublicKey(pem);
  requireState(key.asymmetricKeyType==='ed25519'&&key.export({format:'pem',type:'spki'}).trim()===pem.trim(),'invalid-public-key');
  return key;
}
export function nativeSettings(root,directory){
  const stage=root===supervisorRoot?'prod':'laboratory';
  const config=read(directory,'settings.json',8192);
  const keys={stage,approver:publicKey(config.approver),supervisor:publicKey(config.supervisor)};
  const {credentials,coordination,port}=config;
  requireState(!keys.approver.equals(keys.supervisor)&&Number.isInteger(port)&&port>=1024&&port<=65535&&
    ['operator','observer'].every(role=>typeof credentials?.[role]==='string'&&/^[a-f0-9]{64}$/.test(credentials[role]))&&
    credentials.operator!==credentials.observer,'invalid-control-settings');
  requireState(coordination?.host==='/var/run/postgresql'&&Number.isInteger(coordination.port)&&
    coordination.port>0&&coordination.port<=65535&&[coordination.user,coordination.database].every(
      name=>typeof name==='string'&&/^[a-z_][a-z0-9_]{0,62}$/.test(name)),'invalid-coordination-pool');
  const revision=head(root),composition=fingerprint(layout(root).composition);
  const pending=()=>{
    requireState(fingerprint(config)===fingerprint(read(directory,'settings.json',8192))&&
      head(root)===revision&&fingerprint(layout(root).composition)===composition,'control-reload-required');
    const entries=read(directory,'pending.json',2097152);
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
  const {port,coordination,options}=nativeSettings(supervisorRoot,directory);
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
