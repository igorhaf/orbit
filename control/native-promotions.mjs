import {forgeApi} from '../tools/orbit/host-sources.mjs';
// Native Control entry point. Read operator-provisioned public keys and
// signed observations outside all Git trees. This process cannot sign.
import {checkPrivateDirectory,forgePeer,readSettings,readPrivateJson} from './native-settings.mjs';
import {inspectControlBase} from './stable-release.mjs';
import {authorizeBootstrap,authorizeLocalOwner} from './handover.mjs';
import {forgeDelivery} from './forge-delivery.mjs';
import {homRequests} from './hom-request.mjs';
import {lstatSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';
import {userInfo} from 'node:os';
import {fingerprint,verifyProof,requireState,head,dirty} from '../tools/orbit/generation-baseline.mjs';
import {layout,verifyInitialComposition} from './inventory.mjs';
import {promotionApi} from './promotion-api.mjs';
import {setSchema} from './promotion-set.mjs';
import {deploymentAuthorizer,deploymentJournal} from './deployment-authorization.mjs';
import {openTrafficSwitch} from './traffic-switch.mjs';
import {nativeProbe} from './native-traffic.mjs';
import {superviseTraffic} from './traffic-service.mjs';

const supervisorRoot=resolve(import.meta.dirname,'..');
export function nativeSettings(root,directory){
  const stage=root===supervisorRoot?'prod':'laboratory';
  const {config,keys:authorities}=readSettings(directory);
  const keys={stage,...authorities};
  const {credentials,coordination,port}=config;
  const delivery=forgeDelivery(join(directory,'../forge-releases'));
  const revision=head(root),composition=fingerprint(layout(root).composition);
  let delegated;
  async function bootstrap(){
    requireState(stage==='prod','production-host-required');
    const snapshot=await inspectControlBase();
    checkCurrent();
    if(config.authority==='local-owner'){
      requireState(snapshot.localOwner?.commit===revision,'control-reload-required');
      delegated=authorizeLocalOwner(snapshot.localOwner,directory);
      options.homRequests=homRequests({root,directory,keys,checkCurrent,delivery,observation:snapshot.localOwner.observation});
      const {cardReviews}=await import('./card-reviews.mjs');
      const {workspaceReviewSource}=await import('./project-bindings.mjs');
      options.reviews=cardReviews(directory,workspaceReviewSource,checkCurrent);
      options.stageRefresh=async args=>(await import('./refresh-stage.mjs')).refresh(args);
      return snapshot.localOwner;
    }
    delegated=authorizeBootstrap(snapshot,revision,directory);
    return snapshot.release.handover;
  }
  const checkCurrent=()=>{
    requireState(fingerprint(config)===fingerprint(readPrivateJson(directory,'settings.json',8192))&&
      head(root)===revision&&fingerprint(layout(root).composition)===composition,'control-reload-required');
  };
  const localQueue=()=>{
    checkCurrent();
    const entries=readPrivateJson(directory,'pending.json',2097152);
    requireState(Array.isArray(entries)&&entries.length<=10,'invalid-inbox');
    return entries;
  };
  const pending=()=>delivery.pending(localQueue());
  function observe(component,to,release,operation,source=pending){
    const candidates=source().filter(row=>fingerprint(row.intent)===operation);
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
      observed.control.commit===revision&&observed.healthy===true,'inactive-control');
    if(stage==='prod')requireState(!dirty(root),'dirty-supervisor');
    if(stage==='prod'){
      requireState(typeof delegated==='function','control-handover-required');
      delegated(observed);
    }
    return body.live;
  }
  const options={root,credentials,keys,pending,observe,checkCurrent,localOwner:config.authority==='local-owner'};
  // Host-only adapter. The promotion API cannot bind a listener or select
  // a deployment target. The private, signed inbox is consulted on each check.
  async function openTraffic(operation){
    const authorize=deploymentAuthorizer({...options,pending:localQueue,
      observe:(id,to,release,operation)=>observe(id,to,release,operation,localQueue)});
    const plan=localQueue().find(row=>fingerprint(row.intent)===operation)?.intent.plan;
    requireState(plan?.schema==='orbit.traffic-switch/1','withdrawn-deployment');
    authorize(plan,operation);
    const {component,previous,next,front}=plan;
    const ports=[previous,next,front].flatMap(row=>[row.api,row.web]);
    requireState(ports.every(p=>Number.isInteger(p)&&p>=1024&&p<=65535)&&new Set(ports).size===6&&
      previous.listeners&&next.listeners,'invalid-native-deployment');
    const repo=join(layout(root).storage,component+'.git');
    requireState(!lstatSync(join(repo,'orbit-traffic.pending'),{throwIfNoEntry:false})&&
      !lstatSync(join(repo,'orbit-traffic-'+operation+'.json'),{throwIfNoEntry:false}),'deployment-review-required');
    return openTrafficSwitch({component,initial:previous,listen:front,probe:nativeProbe,authorize,
      journal:deploymentJournal(root)});
  }
  async function trafficService(component,signals,report){
    requireState(['workspace','forge'].includes(component),'invalid-traffic-product');
    function select(){
      const entry=readPrivateJson(directory,'traffic-'+component+'.json',512);
      requireState(Object.keys(entry).length===1&&typeof entry.operation==='string'&&
        /^[a-f0-9]{64}$/.test(entry.operation),'invalid-traffic-selection');
      const {operation}=entry;
      const rows=localQueue().filter(row=>fingerprint(row.intent)===operation);
      const intent=rows[0]?.intent;
      requireState(rows.length===1&&intent.action==='deploy'&&intent.plan.component===component&&
        intent.plan.schema==='orbit.traffic-switch/1','wrong-traffic-selection');
      return {operation,next:intent.plan.next};
    }
    const router=await openTraffic(select().operation);
    return superviseTraffic(router,select,signals,report);
  }
  return {port,coordination,options,openTraffic,trafficService,bootstrap};
}

function localPool(coordination){
  if(coordination.host===forgePeer.host){
    checkPrivateDirectory(coordination.host);
    const socket=lstatSync(join(coordination.host,'.s.PGSQL.'+coordination.port));
    requireState(socket.isSocket()&&socket.uid===process.getuid(),'invalid-coordination-socket');
  }
  const {Pool}=createRequire(forgeApi)('pg');
  return new Pool({...coordination,ssl:false,connectionTimeoutMillis:3000,statement_timeout:5000,max:1,
    options:'-c search_path=pg_catalog -c default_transaction_read_only=on'});
}

export async function verifyCoordination(pool,coordination){
  const result=await pool.query(`SELECT current_user AS role,current_database() AS db,
    inet_server_addr() IS NULL AS local, current_setting('port')::int AS port,
    session_user=current_user AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
      AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_auth_members WHERE member=pg_roles.oid) AS restricted,
    NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON c.relnamespace=n.oid
      WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND c.relkind IN ('r','p','v','m','f')
      AND (has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        OR has_any_column_privilege(c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))) AS isolated,
    pg_try_advisory_xact_lock(721819,pg_backend_pid()) AS locked
    FROM pg_catalog.pg_roles WHERE rolname=current_user`);
  const row=result.rows[0];
  requireState(row?.role===coordination.user&&row.db===coordination.database&&row.port===coordination.port&&
    row.local&&row.restricted&&row.isolated&&row.locked,'unsafe-coordination-pool');
}

export async function withForgePeer(callback){
  const pool=localPool(forgePeer);
  try{
    await verifyCoordination(pool,forgePeer);
    return await callback(pool);
  }finally{await pool.end();}
}

async function start(mode){
  requireState(mode==='--traffic'?process.argv.length===4:
    ['--check','--check-peer','--check-handover','--serve'].includes(mode)&&process.argv.length===3,'invalid-command');
  if(mode==='--check-peer'){
    await withForgePeer(()=>console.log(JSON.stringify({coordination:'verified',productTableAccess:false,listening:false})));
    return;
  }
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
  const grant=await settings.bootstrap();
  const coordinationPool=localPool(coordination);
  if(mode==='--check-handover'){
    try{
      await verifyCoordination(coordinationPool,coordination);
      console.log(JSON.stringify({authority:options.localOwner?'local-owner':'signed',handover:grant.observation,coordination:'verified',listening:false}));
    }finally{await coordinationPool.end();}
    return;
  }
  if(mode==='--traffic'){
    try{await verifyCoordination(coordinationPool,coordination);}
    finally{await coordinationPool.end();}
    await settings.trafficService(process.argv[3]);
    return;
  }
  const server=promotionApi({...options,coordinationPool});
  try{
    await verifyCoordination(coordinationPool,coordination);
    const url=await server.open(port);
    console.log(url);
    await new Promise(done=>{
      process.once('SIGTERM',done);
      process.once('SIGINT',done);
    });
  }finally{await server.close();await coordinationPool.end();}
}

if(process.argv[1]===import.meta.filename)start(process.argv[2]).catch(error=>{
  if(error.message==='control-handover-required'){
    console.error('A transferência de autoridade exige uma versão estável certificada. Confira node control/bootstrap.mjs --request <backup> <sha256>.');
    process.exitCode=1;
    return;
  }
  console.error('Control indisponível. Verifique os arquivos privados, a composição e a coordenação local.');
  process.exitCode=1;
});
