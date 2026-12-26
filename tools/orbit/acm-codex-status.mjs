import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {createInterface} from 'node:readline';
import {cliProviderAdapter,ProviderFault} from './acm-adapters.mjs';

const exec=promisify(execFile);

// Use the operator's original CLI profile in place. This port accepts exactly
// one operation and never returns the raw status, account, or catalog.
export async function verifyCodexStatus({signal=AbortSignal.timeout(12000)}={}){
  const env={PATH:process.env.PATH,HOME:process.env.HOME,LANG:'C.UTF-8'};
  if(process.env.CODEX_HOME)env.CODEX_HOME=process.env.CODEX_HOME;
  const options={env,cwd:'/',signal,maxBuffer:16384,timeout:5000};
  const {stdout}=await exec('codex',['--version'],options);
  const version=/^codex-cli (\d+\.\d+\.\d+)$/.exec(stdout.trim())?.[1];
  const profile=Symbol('operator');
  const port=cliProviderAdapter('codex',{version,runProfile:async request=>{
    if(request.profile!==profile||request.operation!=='probe'||request.args.join(' ')!=='login status')
      throw new ProviderFault('denied');
    const result=await exec('codex',['login','status'],options);
    const chat=/(?:^|\n)Logged in using ChatGPT\s*$/i.test(result.stdout+'\n'+result.stderr);
    return {exitCode:0,billing:chat?'subscription':'unknown'};
  }});
  const status=await port.probe({profile,signal});
  const child=spawn('codex',['app-server','-c','mcp_servers={}','-c','sandbox_mode="read-only"',
    '-c','approval_policy="never"'],{env,cwd:'/',stdio:['pipe','pipe','ignore'],signal});
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
  const events=lines[Symbol.asyncIterator]();
  const close=()=>child.kill('SIGTERM');
  child.on('error',close);
  child.stdin.on('error',close);
  let count=0;
  async function call(method,params){
    const id=++count;
    child.stdin.write(JSON.stringify({method,id,params})+'\n');
    for(;;){
      const {done,value}=await events.next();
      if(done||signal.aborted||value.length>2097152)throw new ProviderFault('unavailable');
      const event=JSON.parse(value);
      if(event.id!==id)continue;
      if(event.error||!event.result)throw new ProviderFault('unavailable');
      return event.result;
    }
  }
  try{
    await call('initialize',{clientInfo:{name:'orbit_acm_status',title:'Orbit ACM status',version:'1.0.0'},capabilities:{}});
    child.stdin.write(JSON.stringify({method:'initialized',params:{}})+'\n');
    const {account}=await call('account/read',{refreshToken:false});
    if(account?.type!=='chatgpt')throw new ProviderFault('authentication-required');
    const catalog=await call('model/list',{limit:100,includeHidden:false});
    if(!Array.isArray(catalog.data))throw new ProviderFault('invalid-provider-response');
    return {operation:'t22-codex-status',version,authenticated:true,transport:port.transport,
      accountAccess:status.accountAccess,catalogEntries:catalog.data.filter(row=>row?.model&&!row.hidden).length,
      observedAt:new Date().toISOString()};
  }finally{
    lines.close();
    child.stdin.end();
    close();
  }
}

if(process.argv[1]===import.meta.filename){
  try{
    console.log(JSON.stringify(await verifyCodexStatus()));
  }catch(error){
    const code=error instanceof ProviderFault?error.code:'status-unavailable';
    console.error(JSON.stringify({operation:'t22-codex-status',code}));
    process.exitCode=1;
  }
}
