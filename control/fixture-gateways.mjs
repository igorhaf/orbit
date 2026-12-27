// Only for verify-queue's disposable PostgreSQL pools. No persistent service,
// secret or environment file is used. The local ACL and card snapshot are fixtures.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {join} from 'node:path';

function consumeNonce(pool,table){
  return async(nonce,expires)=>Boolean((await pool.query(
    'INSERT INTO '+table+'(nonce,expires_at) VALUES($1,to_timestamp($2::double precision / 1000)) ON CONFLICT DO NOTHING RETURNING nonce',
    [nonce,expires])).rowCount);
}
function accessFor(actor){
  return {
    account:async id=>assert.equal(id,actor),
    require:async(id,permission)=>{
      assert.equal(id,actor);
      assert.ok(['ai.write','ai.read','projects.read'].includes(permission));
    },
  };
}

export async function withSignedGateways({workspace,forge,source,db,actor,owner,projects,worker,map,cards=false,goals=false},run){
  const require=createRequire(join(forge,'package.json'));
  const plugin=(api,name)=>require(join(api,'dist/plugins/codex-ide',name+'.js'));
  const {forgeGatewayHandler}=plugin(forge,'forge-gateway.controller');
  const {forgeRunGatewayHandler}=plugin(workspace,'forge-run-gateway');
  const {callForgeRunGateway}=require(join(workspace,'dist/execution/forge-run-service-client.js'));
  const secret=randomBytes(32).toString('hex');
  const options={secret,allowLoopbackHttp:true};
  const servers=[];
  let authorize;
  const sourceService=new (plugin(workspace,'codex-ide.controller').CodexIdeService)(
    null,accessFor(actor),null,null,{authorizeForgeRun:request=>authorize(request)});
  const targetService=new (plugin(forge,'codex-ide.controller').CodexIdeService)(
    db,accessFor(owner),{isEnabled:id=>id==='ai'},projects,worker,null);
  async function listen(handler,path){
    const server=createServer(handler);
    servers.push(server);
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    const origin='http://127.0.0.1:'+server.address().port;
    const unsigned=await fetch(origin+path,{method:'POST',body:'{}',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(3000)});
    assert.equal(unsigned.status,401);
    await unsigned.body.cancel();
    return origin;
  }
  const settings=['ORBIT_API_ENV_FILE','ORBIT_ENV','ORBIT_FORGE_CODEX_SECRET','ORBIT_FORGE_CODEX_LOOPBACK_HTTP',
    'ORBIT_WORKSPACE_CODEX_LOOPBACK_HTTP','ORBIT_FORGE_CODEX_ORIGIN','ORBIT_WORKSPACE_CODEX_ORIGIN','ORBIT_FORGE_CODEX_PROJECT_MAP'];
  const saved=new Map(settings.map(key=>[key,process.env[key]]));
  try{
    const workspaceOrigin=await listen(forgeRunGatewayHandler({...options,
      consumeNonce:consumeNonce(source,'forge_run_gateway_nonces'),
      dispatch:payload=>sourceService.authorizeWorkspaceRun(payload)}),'/internal/forge/workspace-run');
    const forgeOrigin=await listen(forgeGatewayHandler({...options,
      consumeNonce:consumeNonce(db.pool,'workspace_codex_gateway_nonces'),
      dispatch:payload=>targetService.gateway(payload)}),'/internal/workspace/codex');
    delete process.env.ORBIT_API_ENV_FILE;
    Object.assign(process.env,{ORBIT_ENV:'development',ORBIT_FORGE_CODEX_SECRET:secret,
      ORBIT_FORGE_CODEX_LOOPBACK_HTTP:'1',ORBIT_WORKSPACE_CODEX_LOOPBACK_HTTP:'1',
      ORBIT_FORGE_CODEX_ORIGIN:forgeOrigin,ORBIT_WORKSPACE_CODEX_ORIGIN:workspaceOrigin,
      ORBIT_FORGE_CODEX_PROJECT_MAP:JSON.stringify(map)});
    const results=await run({call:callForgeRunGateway,setAuthorizer:fn=>{authorize=fn;}});
    const count=async(pool,table)=>Number((await pool.query('SELECT count(*) FROM '+table)).rows[0].count);
    // Success uses two Forge requests and four Workspace callbacks. The
    // stale facet adds two each per product. Envelope tests add one denial per side.
    const extra=cards?2*results.length:1;
    assert.equal(await count(db.pool,'workspace_codex_gateway_nonces'),2*results.length+extra);
    // Each write is separately reauthorized before Git creates its branch.
    if(goals)assert.deepEqual(results.filter(row=>row.isolatedWrite).map(row=>row.id).sort(),['core','forge','gastro-oceanica','rumo','workspace']);
    assert.equal(await count(source,'forge_run_gateway_nonces'),4*results.length+extra+(goals?results.length:0));
    return results;
  }finally{
    for(const [key,value] of saved)if(value===undefined)delete process.env[key];else process.env[key]=value;
    await Promise.all(servers.map(server=>new Promise(done=>{server.close(done);server.closeAllConnections();})));
    await targetService.onModuleDestroy();
    await sourceService.onModuleDestroy();
  }
}
