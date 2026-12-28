// Import only Forge metadata. The Workspace process never reads another product's credentials or database.
import {createRequire} from 'node:module';
import {readFileSync,lstatSync,realpathSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {join} from 'node:path';
import {root,stageBase,plans,privateDirectory,check} from './stage-layout.mjs';
import {verifyDispatchInputs} from './inventory.mjs';

async function inventory(plan){
  const home=join(stageBase,'forge-dev');
  privateDirectory(home);
  const file=join(home,'acesso-dev.env'),stat=lstatSync(file);
  check(stat.isFile()&&stat.uid===process.getuid()&&!(stat.mode&0o077)&&stat.nlink===1,'invalid-dev-credentials');
  const env=parseEnv(readFileSync(file,'utf8'));
  const request=async(path,options)=>{
    const response=await fetch('http://127.0.0.1:'+plan.apiPort+path,{...options,redirect:'error',signal:AbortSignal.timeout(6000)});
    check(response.ok,'forge-inventory-http-'+response.status);
    return response.json();
  };
  const {token,user}=await request('/auth/login',{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:env.ORBIT_BOOTSTRAP_ROOT_EMAIL,password:env.ORBIT_BOOTSTRAP_ROOT_PASSWORD})});
  check(user?.is_root&&typeof token==='string'&&token,'invalid-forge-dev-account');
  const result=await request('/plugins',{headers:{authorization:'Bearer '+token}});
  check(result.runtime?.id===plan.runtime&&Array.isArray(result.plugins),'invalid-forge-catalog');
  return result.plugins;
}

async function synchronize(){
  check(process.argv.length===3&&['--preview-dev','--apply-dev'].includes(process.argv[2]),'use --preview-dev or --apply-dev');
  const stages=plans(),forge=stages.find(p=>p.slot==='forge-dev'),workspace=stages.find(p=>p.slot==='workspace-dev');
  check(forge.stage==='dev'&&workspace.stage==='dev'&&forge.apiPort===14001&&workspace.pgPort===15000,'invalid-native-dev');
  verifyDispatchInputs();
  const lib=createRequire(join(root,workspace.app,'apps/api/dist/main.js'));
  const {nativeInventory,syncNativePlugins}=lib('./plugins/project-boards/native-plugins.js');
  const plugins=await inventory(forge);
  const rows=nativeInventory(plugins);
  if(process.argv[2]==='--preview-dev')return rows;
  const home=join(stageBase,workspace.slot);
  privateDirectory(home);
  const {Client}=lib('pg');
  const client=new Client({host:join(home,'socket'),port:workspace.pgPort,user:workspace.role,
    database:workspace.database,ssl:false,connectionTimeoutMillis:3000,statement_timeout:8000});
  try{
    await client.connect();
    check(realpathSync('/proc/'+client.processID+'/cwd')===join(home,'pgdata'),'wrong-workspace-cluster');
    await client.query('BEGIN');
    const {rows:[state]}=await client.query(`SELECT current_database() AS db,current_user AS actor,
      current_setting('orbit.identity_namespace') AS namespace,current_setting('is_superuser') AS admin`);
    check(state.db===workspace.database&&state.actor===workspace.role&&state.namespace==='DEV'&&state.admin==='off','wrong-workspace-stage');
    const counts=await syncNativePlugins(client,plugins,forge.commit);
    verifyDispatchInputs();
    check(plans().filter(p=>p.stage==='dev').every(p=>stages.some(s=>s.slot===p.slot&&s.commit===p.commit)),'dev-revision-changed');
    await client.query('COMMIT');
    return {...counts,forge:forge.commit,workspace:workspace.commit};
  }finally{await client.end()}
}
console.log(JSON.stringify(await synchronize()));
