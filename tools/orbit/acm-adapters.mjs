import {Readable} from 'node:stream';

export class ProviderFault extends Error {
  constructor(code,{retryAfterMs=null}={}){
    super(code);
    this.code=code;
    this.retryAfterMs=retryAfterMs;
  }
}

const amount=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const textFrame=value=>typeof value==='string'&&value.length<=65536?value:null;
const usageOf=(input,output,cached=null)=>({
  inputTokens:amount(input),outputTokens:amount(output),cachedInputTokens:amount(cached)
});
export const modelId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(value);

function rateDelay(header){
  if(typeof header!=='string'||!/^\d{1,6}$/.test(header))return null;
  return Math.min(3600000,Number(header)*1000);
}

async function check(response){
  if(response.ok)return response;
  await response.body?.cancel().catch(()=>{});
  const code={400:'invalid-request',401:'authentication-required',403:'denied',404:'not-authorized',429:'rate-limited'}[response.status]??
    (response.status>=500?'unavailable':'provider-error');
  throw new ProviderFault(code,{retryAfterMs:response.status===429?rateDelay(response.headers.get('retry-after')):null});
}

async function boundedLines(body,signal,consume){
  if(!body)throw new ProviderFault('invalid-provider-response');
  const source=Readable.fromWeb(body);
  const abort=()=>source.destroy();
  signal.addEventListener('abort',abort,{once:true});
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,buffer='';
  try{
    if(signal.aborted)throw new ProviderFault('canceled');
    for await(const chunk of source){
      if(signal.aborted)throw new ProviderFault('canceled');
      bytes+=chunk.byteLength;
      if(bytes>8*1024*1024)throw new ProviderFault('response-limit');
      buffer+=decoder.decode(chunk,{stream:true});
      let end;
      while((end=buffer.indexOf('\n'))>=0){
        if(end>262144)throw new ProviderFault('response-limit');
        await consume(buffer.slice(0,end).replace(/\r$/,''));
        buffer=buffer.slice(end+1);
      }
      if(buffer.length>262144)throw new ProviderFault('response-limit');
    }
    buffer+=decoder.decode();
    if(buffer)await consume(buffer.replace(/\r$/,''));
  }finally{
    signal.removeEventListener('abort',abort);
    source.destroy();
  }
}

function parse(value){
  try{return JSON.parse(value);}catch{throw new ProviderFault('invalid-provider-response');}
}

function translateSse(provider,event,state){
  if(provider==='openai'){
    if(event.type==='response.output_text.delta')return textFrame(event.delta);
    if(event.type==='response.completed'){
      if(event.response?.status!=='completed')throw new ProviderFault('incomplete');
      const usage=event.response?.usage;
      state.usage=usageOf(usage?.input_tokens,usage?.output_tokens,usage?.input_tokens_details?.cached_tokens);
      state.completed=true;
    }
    if(['response.failed','response.incomplete','error'].includes(event.type))
      throw new ProviderFault(event.type==='response.incomplete'?'incomplete':'provider-error');
  }else{
    if(event.type==='message_start'){
      state.usage=usageOf(event.message?.usage?.input_tokens,null,event.message?.usage?.cache_read_input_tokens);
    }
    if(event.type==='content_block_delta'&&event.delta?.type==='text_delta')return textFrame(event.delta.text);
    if(event.type==='message_delta'){
      if(['max_tokens','refusal','tool_use','pause_turn'].includes(event.delta?.stop_reason))
        throw new ProviderFault('incomplete');
      state.usage={...state.usage,outputTokens:amount(event.usage?.output_tokens)};
    }
    if(event.type==='message_stop')state.completed=true;
    if(event.type==='error')throw new ProviderFault(event.error?.type==='overloaded_error'?'unavailable':'provider-error');
  }
  return null;
}

const api={
  openai:{origin:'https://api.openai.com/v1',path:'/responses',
    headers:secret=>({authorization:'Bearer '+secret}),
    payload:request=>({model:request.model,input:request.text,max_output_tokens:request.maxOutputTokens,
      stream:true,store:false,...(request.effort?{reasoning:{effort:request.effort}}:{})})},
  anthropic:{origin:'https://api.anthropic.com/v1',path:'/messages',
    headers:secret=>({'x-api-key':secret,'anthropic-version':'2023-06-01'}),
    payload:request=>({model:request.model,messages:[{role:'user',content:request.text}],
      max_tokens:request.maxOutputTokens,stream:true})},
};

export function apiProviderAdapter(provider,{transport,simulated=false}={}){
  const contract=Object.hasOwn(api,provider)?api[provider]:null;
  if(!contract||typeof transport!=='function')throw new Error('Provider transport required');
  const send=(path,options,secret,signal)=>transport(contract.origin+path,{
    ...options,signal,redirect:'error',headers:{...contract.headers(secret),...options.headers}
  });
  return {
    provider,simulated,transport:provider+'-api',auth:'api-key',billing:'usage',
    version:provider==='openai'?'responses/v1':'messages/2023-06-01',
    capabilities:{text:'supported',streaming:'supported',cancel:'transport-only',outputLimit:'supported',checkpoint:'unsupported',
      tools:'unsupported',effort:provider==='openai'?'account-dependent':'unsupported',cache:'unknown'},
    async catalogPage({secret,signal,cursor}){
      const query=provider==='anthropic'?'?limit=100'+(cursor?'&after_id='+encodeURIComponent(cursor):''):'';
      const response=await check(await send('/models'+query,{method:'GET'},secret,signal));
      let body='';
      await boundedLines(response.body,signal,line=>{
        body+=line+'\n';
        if(body.length>1048576)throw new ProviderFault('response-limit');
      });
      return parse(body);
    },
    async probe({model,secret,signal}){
      const res=await check(await send('/models/'+encodeURIComponent(model),{method:'GET'},secret,signal));
      const state={text:''};
      await boundedLines(res.body,signal,line=>{
        state.text+=line;
        if(state.text.length>262144)throw new ProviderFault('response-limit');
      });
      const observed=parse(state.text);
      if(observed?.id!==model)throw new ProviderFault('invalid-provider-response');
      return {accountAccess:'observed'};
    },
    async start({request,secret,signal,onText}){
      if(request.effort&&provider==='anthropic')throw new ProviderFault('unsupported');
      const res=await check(await send(contract.path,{method:'POST',headers:{'content-type':'application/json',accept:'text/event-stream'},
        body:JSON.stringify(contract.payload(request))},secret,signal));
      const state={completed:false,output:false,usage:usageOf(null,null)};
      let pending=[];
      async function event(){
        if(!pending.length)return;
        const frame=pending.join('\n');
        pending=[];
        if(frame==='[DONE]')return;
        const chunk=translateSse(provider,parse(frame),state);
        if(chunk){state.output=true;await onText(chunk);}
      }
      await boundedLines(res.body,signal,async line=>{
        if(!line){await event();return;}
        if(line.startsWith('data:'))pending.push(line.slice(5).replace(/^ /,''));
      });
      await event();
      if(!state.completed||!state.output)throw new ProviderFault('incomplete');
      return {usage:state.usage};
    },
  };
}

// CLI profiles are provisioned by the authorized host. The port enforces the
// isolated process, official session store and executable identity. It returns
// private streams, never environment data, account IDs or full transcripts.
export function cliProviderAdapter(provider,{runProfile,version,simulated=false,verifiedEfforts=[]}={}){
  if(!['codex','claude'].includes(provider)||typeof runProfile!=='function'||
    typeof version!=='string'||!/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(version))
    throw new Error('Verified CLI profile and version required');
  const codex=provider==='codex';
  const enabled=new Set(verifiedEfforts);
  if(!Array.isArray(verifiedEfforts)||verifiedEfforts.some(value=>!['low','medium','high','xhigh','max'].includes(value)))
    throw Error('Invalid verified effort list');
  return {
    provider,simulated,transport:codex?'codex-cli':'claude-code',auth:'cli-session',billing:'subscription',
    version,capabilities:{text:'supported',streaming:'supported',cancel:'transport-only',outputLimit:'native-unverified',checkpoint:'unsupported',
      tools:'unsupported',effort:enabled.size?'account-dependent':'unsupported',cache:'unknown'},
    async catalogPage({profile,signal,cursor}){
      // The verified port reads an initialized App Server or authorized client
      // observations. Never turn a metadata request into a CLI prompt.
      const request=codex?{method:'model/list',params:{cursor,limit:100,includeHidden:false}}:{cursor};
      const result=await runProfile({profile,provider,operation:'catalog',signal,request});
      if(result.billing!=='subscription')throw new ProviderFault('billing-unverified');
      return result.page;
    },
    async probe({profile,signal}){
      const result=await runProfile({profile,provider,operation:'probe',signal,args:codex?['login','status']:['auth','status']});
      if(await result.exitCode!==0)throw new ProviderFault(result.status==='not-authenticated'?'authentication-required':'unavailable');
      if(result.billing!=='subscription')throw new ProviderFault('billing-unverified');
      // CLI login on the assigned profile does not establish model access.
      return {accountAccess:'unknown'};
    },
    async start({request,profile,signal,onText}){
      if(request.effort&&!enabled.has(request.effort))throw new ProviderFault('unsupported');
      const args=codex?['exec','--json','--ephemeral','--skip-git-repo-check',
        '-c','approval_policy="never"','-c','mcp_servers={}','--sandbox','read-only','--model',request.model,'-']:
        ['--print','--output-format','stream-json','--verbose','--no-session-persistence',
          '--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--tools','','--model',request.model];
      if(request.effort){
        const config=codex?['-c','model_reasoning_effort='+JSON.stringify(request.effort)]:['--effort',request.effort];
        args.splice(args.length-1,0,...config);
      }
      const result=await runProfile({profile,provider,operation:'start',signal,args,input:request.text});
      if(result.billing!=='subscription')throw new ProviderFault('billing-unverified');
      let completed=false,output=false,usage=usageOf(null,null);
      await boundedLines(result.body,signal,async line=>{
        if(!line.trim())return;
        const event=parse(line);
        if(codex&&event.type==='item.completed'&&event.item?.type==='agent_message'){
          const text=textFrame(event.item.text);
          if(text){output=true;await onText(text);}
        }
        if(codex&&event.type==='turn.completed'){
          completed=true;
          usage=usageOf(event.usage?.input_tokens,event.usage?.output_tokens,event.usage?.cached_input_tokens);
        }
        if(!codex&&event.type==='result'&&event.subtype==='success'&&event.is_error===false){
          const text=textFrame(event.result);
          if(text){output=true;await onText(text);}
          completed=true;
          usage=usageOf(event.usage?.input_tokens,event.usage?.output_tokens,event.usage?.cache_read_input_tokens);
        }
        if(codex&&['error','turn.failed'].includes(event.type)||!codex&&event.type==='result'&&event.is_error)
          throw new ProviderFault('provider-error');
      });
      if(await result.exitCode!==0||!completed||!output)throw new ProviderFault('incomplete');
      return {usage};
    },
  };
}
