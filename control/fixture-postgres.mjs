import {forgeApi} from '../tools/orbit/host-sources.mjs';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomInt} from 'node:crypto';

const {Pool}=createRequire(forgeApi)('pg');

// Private Unix socket. Never select a host database from the environment.
export async function withFixtureDatabases(run){
  const bin=execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
  const home=mkdtempSync(join(tmpdir(),'orbit-queue-')),port=randomInt(20000,60000);
  const pg=(name,...args)=>execFileSync(join(bin,name),args,{cwd:home,env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},timeout:30000,stdio:'pipe'});
  let started=false;
  const pools=[],closed=[];
  // pg-pool may resolve end() after removing clients from its list, before
  // the sockets have closed. Do not stop PostgreSQL with clients in flight.
  try{
    pg('initdb','-D','db','--no-sync','-A','trust','-U','fixture','--locale=C','--encoding=UTF8');
    pg('pg_ctl','-D','db','-l','server.log','-w','-o',`-k ${home} -p ${port} -c listen_addresses='' -c shared_buffers=12MB -c unix_socket_permissions=0700`,'start');
    started=true;
    for(const database of ['workspace_fixture','forge_fixture']){
      pg('createdb','-h',home,'-p',String(port),'-U','fixture',database);
      const pool=new Pool({host:home,port,user:'fixture',database,max:3,connectionTimeoutMillis:3000,statement_timeout:5000,ssl:false});
      pool.on('connect',client=>closed.push(new Promise(resolve=>client.once('end',resolve))));
      pools.push(pool);
    }
    return await run(...pools);
  }finally{
    await Promise.all(pools.map(pool=>pool.end()));
    await Promise.all(closed);
    if(started)pg('pg_ctl','-D','db','-m','fast','-w','stop');
    rmSync(home,{recursive:true,force:true});
  }
}
