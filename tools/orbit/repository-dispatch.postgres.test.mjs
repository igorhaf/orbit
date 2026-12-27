import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomInt} from 'node:crypto';

test('Workspace and Forge dispatch with a disposable PostgreSQL socket',()=>{
  const home=mkdtempSync(join(tmpdir(),'orbit-repository-pg-'));
  const bin=execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim();
  const port=randomInt(20000,60000);
  const pg=(name,...args)=>execFileSync(join(bin,name),args,{cwd:home,env:{PATH:'/usr/bin:/bin',LC_ALL:'C'},timeout:30000,stdio:'pipe'});
  let started=false;
  try{
    pg('initdb','-D','db','--no-sync','-A','trust','-U','fixture','--locale=C','--encoding=UTF8');
    pg('pg_ctl','-D','db','-l','server.log','-w','-o',`-k ${home} -p ${port} -c listen_addresses='' -c shared_buffers=12MB -c unix_socket_permissions=0700`,'start');
    started=true;
    for(const [runtime,host,spec] of [['dev','forge','execution/repository-checkout'],['prod','workspace','plugins/environment-management/runtime/product-repository-settings']]){
      const cwd=resolve(import.meta.dirname,'../..',host,'app/apps/api');
      const env={PATH:'/usr/bin:/bin',ORBIT_TEST_RUNTIME:runtime,DATABASE_URL:`postgresql://fixture@localhost:${port}/postgres?host=${encodeURIComponent(home)}`};
      execFileSync('./node_modules/.bin/tsx',['--test','--test-concurrency=1','src/execution/workspace-run-repository.spec.ts',`src/${spec}.spec.ts`],{cwd,env,timeout:60000,stdio:'inherit'});
    }
  }finally{
    if(started)pg('pg_ctl','-D','db','-m','fast','-w','stop');
    rmSync(home,{recursive:true,force:true});
  }
});
