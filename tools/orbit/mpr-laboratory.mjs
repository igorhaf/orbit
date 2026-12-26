// Explicit synthetic, offline DEV host. All HTTP and profile ports below are
// in-process functions. No process launcher or credential file is involved.
import {DatabaseSync} from 'node:sqlite';
import {digest} from './ucs-contract.mjs';
import {modelRegistry} from './dmr.mjs';
import {apiProviderAdapter,cliProviderAdapter,ProviderFault} from './acm-adapters.mjs';
import {connectivityManager} from './acm.mjs';
import {providerRouter} from './mpr.mjs';

export const scope={runtimeId:'forge-dev',productId:'orbit',projectId:'fixture',workspaceId:'group',actorId:'actor'};
export const fixed='Keep the required receipt. Return a verified draft.';
export const difference='Optional difference from the current revision.';
export const task={executionId:'run',boardId:'board',taskId:'task',purpose:'draft',dataClass:'internal',
  kind:'analysis',instanceKey:'author',revision:1,contextHash:digest([fixed,difference]),acl:digest('acl'),
  criteriaHash:digest('criteria'),tier:1,validation:1,output:100,requires:['text'],evidence:[digest(fixed)]};
export const contextBlock=(key,text,required=true)=>({key,text,required,priority:1,diff:true,hash:digest(text)});
export const testPolicy={level:'global',id:'global',version:'r1',selector:50,mode:'auto',fallback:true,
  input:2000,output:1000,tokens:18000,money:9000000,attempts:6,retries:5,elapsedMs:60000,context:1600,
  retryTokens:13000,validationMs:1000,validationTokens:100,paid:['paid'],allow:['basic','strong','expert','paid'],
  transfer:['first:second','second:first','first:other','first:third','second:third','second:other','third:first','third:second'],
  allowNative:['basic','strong','expert'],minimumTier:1,minimumQuality:30,currency:'USD',minimumValidation:1};
export const offer=(key,connection,provider,fit,economy,tier,effort='native')=>{
  const paid=provider==='openai';
  return {key,connection,provider,transport:provider==='codex'?'codex-cli':provider==='claude'?'claude-code':'openai-api',
    billing:paid?'usage':'subscription',connectionVersion:1,model:'alias',effort,depth:effort==='high'?2:1,
    maxOutputTokens:400,tier,validation:3,timeoutMs:3000,fit,economy,risk:0,evidence:'verified-local',
    expires:Date.now()+300000,safetyTokens:25,quota:60,quotaKey:connection,quotaVersion:'q1',nativeCeiling:paid?null:260};
};
export const offers=()=>[offer('basic','first','codex',.51,1,1),offer('strong','second','codex',.91,.70,3),
  offer('expert','third','claude',.99,.15,5),offer('paid','other','openai',.98,.30,5)];

const frames=body=>new Response(body.map(item=>JSON.stringify(item)).join('\n')+'\n').body;
const apiStream=()=>new Response(['response.output_text.delta','response.completed'].map(type=>
  'data: '+JSON.stringify({type,delta:'fixture',response:{status:'completed',
    usage:{input_tokens:14,output_tokens:4,input_tokens_details:{cached_tokens:0}}}})+'\n\n').join(''));
export async function routingLaboratory(t,{checkpoint,settings,clock=Date.now,scope:binding=scope,db=new DatabaseSync(':memory:'),
  additional={},verifiedEfforts=[],allow=()=>true}={}){
  const calls=[],reads=[],contexts=[],settled=[];
  const bindings=offers();
  const state={failures:new Map(),validate:true,previews:0,bad:new Set(),reviews:new Map()};
  const cli=provider=>cliProviderAdapter(provider,{version:'1.4.2',verifiedEfforts,simulated:true,runProfile:async req=>{
    const id=req.profile;
    if(req.operation==='catalog'){
      const record=provider==='codex'?{model:'alias',hidden:false,supportedReasoningEfforts:[
        {reasoningEffort:'low'},{reasoningEffort:'high'}]}:{id:'alias',efforts:['low','high']};
      return {billing:'subscription',page:{data:[record],nextCursor:null}};
    }
    if(req.operation==='probe')return {exitCode:0,billing:'subscription'};
    if(req.operation!=='start')throw Error('Unexpected CLI operation');
    calls.push({id,args:req.args,text:req.input});
    await state.onCall?.(id);
    const fault=state.failures.get(id);
    if(fault)throw new ProviderFault(fault,{retryAfterMs:2000});
    const data=provider==='codex'?[{type:'item.completed',item:{type:'agent_message',text:'fixture'}},
      {type:'turn.completed',usage:{input_tokens:15,output_tokens:3,cached_input_tokens:0}}]:
      [{type:'result',subtype:'success',is_error:false,result:'fixture',usage:{input_tokens:11,output_tokens:2}}];
    return {exitCode:0,billing:'subscription',body:frames(data)};
  }});
  const adapters=[cli('codex'),cli('claude'),apiProviderAdapter('openai',{simulated:true,transport:async(url,options)=>{
    if(url.endsWith('/models'))return Response.json({object:'list',data:[{id:'alias',object:'model'}]});
    if(url.endsWith('/models/alias'))return Response.json({id:'alias'});
    if(options.method!=='POST')throw Error('Only fixture responses');
    const request=JSON.parse(options.body);
    calls.push({id:'other',text:request.input});
    if(state.failures.get('other'))return Response.json({}, {status:429,headers:{'retry-after':'20'}});
    return apiStream();
  }})];
  const manager=connectivityManager({adapters,mode:'laboratory',clock,ttlMs:300000,
    authorize:({principal})=>principal==='operator',
    vault:{resolve:async spec=>{
      reads.push(spec.operation);
      return {billing:spec.billing,secret:'synthetic',profile:spec.reference,simulated:true};
    }}});
  const registry=modelRegistry({manager,db,clock,authorize:({principal})=>principal==='operator'});
  for(const slot of bindings){
    const id=slot.connection;
    manager.configure('operator',{id,reference:id,transport:slot.transport,scope:binding,
      models:['alias'],purposes:['draft'],dataClasses:['internal'],efforts:['low','high'],expectedVersion:0});
    await registry.sync('operator',id,'connection');
    // CLI status alone is insufficient. A controlled synthetic observation
    // supplies per-account access solely inside this isolated fixture.
    if(slot.billing==='usage')await manager.probe('operator',id,'alias');
    else await manager.start('operator',{connectionId:id,provider:slot.provider,model:'alias',scope:binding,
      billing:'subscription',purpose:'draft',dataClass:'internal',allowNativeOutputLimit:true,
      maxOutputTokens:100,text:'fixture'},()=>{});
    const record=change=>registry.publish('operator',id,'alias',{source:'contract',reference:'fixture',effective:clock(),...change});
    state.reviews.set(id,record);
    record({review:{window:4096,efforts:['low','high'],capabilities:{effort:'supported'}}});
    if(slot.billing==='usage')record({table:{currency:'USD',lines:[
      {type:'input',unit:'token',per:1000,amount:1},{type:'output',unit:'token',per:1000,amount:2}]}});
  }
  calls.length=0;reads.length=0;
  const layers=[structuredClone(testPolicy)];
  const host={scope:binding,principal:'operator',registry,db,clock,authorize:allow,checkpoint,
    settings:settings??(()=>({layers,slots:bindings})),
    readContext:({binding,stage,receipts})=>{
      contexts.push({route:binding.key,stage,receipts});
      return [contextBlock('rule',fixed),contextBlock('diff',difference,false)];
    },
    validate:async({text,level})=>({passed:text==='fixture'&&state.validate===true,evidence:digest([level,text??null])}),
    ...additional};
  t.after(()=>db.close());
  return {host,router:providerRouter(host),registry,manager,db,layers,bindings,state,reads,calls,contexts,settled};
}
