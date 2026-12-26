import {modelId,ProviderFault} from './acm-adapters.mjs';

const invalid=()=>{throw new ProviderFault('invalid-provider-response');};
const label=(name,id)=>typeof name==='string'&&name.length<=128&&!/[\p{C}<>]/u.test(name)?name:id;
const limit=value=>Number.isSafeInteger(value)&&value>0?value:null;
const identifier=value=>modelId(value)?value:invalid();

function fromApi(provider,row){
  const id=identifier(row?.id);
  if(provider==='openai'&&row.object!=='model'||provider==='anthropic'&&row.type!=='model')invalid();
  // Neither creation dates nor mutable identifiers prove an immutable snapshot.
  const life=typeof row.lifecycle==='string'?row.lifecycle:row.lifecycle?.stage;
  if(life!=null&&!['active','deprecated','retired'].includes(life))invalid();
  const end=row.retires_at;
  if(end!=null&&(typeof end!=='string'||!Number.isFinite(Date.parse(end))))invalid();
  const levels=row.capabilities?.effort;
  const supported=levels?.supported===true?Object.entries(levels)
    .filter(([name,spec])=>modelId(name)&&spec?.supported===true).map(([name])=>name):null;
  return {id,alias:label(row.display_name,id),snapshot:null,
    lifecycle:['deprecated','retired'].includes(life)?life:'listed',
    retiresAt:end?Date.parse(end):null,window:limit(row.max_input_tokens),maxOutput:limit(row.max_tokens),efforts:supported};
}

function fromClient(provider,row){
  const codex=provider==='codex';
  const id=identifier(codex?row?.model:row?.id);
  if(codex&&(!Array.isArray(row.supportedReasoningEfforts)||typeof row.hidden!=='boolean'))invalid();
  const options=codex?row.supportedReasoningEfforts.map(item=>item?.reasoningEffort):row.efforts;
  if(options!=null&&(!Array.isArray(options)||options.length>24||!options.every(modelId)))invalid();
  return {id,alias:label(row.displayName,id),snapshot:row.modelVersion?identifier(row.modelVersion):null,
    lifecycle:row.hidden===true?'hidden':'listed',window:limit(row.contextWindow),
    maxOutput:limit(row.maxOutputTokens),efforts:options??null};
}

// Only return allowlisted fields. A partial page or a cursor cycle invalidates
// the entire observation, including any apparent removals on earlier pages.
export async function discoverModels(provider,page,signal){
  const client=['codex','claude'].includes(provider);
  const entries=new Map(),seen=new Set();
  let cursor=null;
  for(let index=0;index<32;index++){
    signal.throwIfAborted();
    const result=await page(cursor);
    if(!Array.isArray(result?.data)||result.data.length>4096||entries.size+result.data.length>4096)invalid();
    for(const row of result.data){
      const model=client?fromClient(provider,row):fromApi(provider,row);
      if(entries.has(model.id))invalid();
      entries.set(model.id,model);
    }
    if(client){
      if(!Object.hasOwn(result,'nextCursor'))invalid();
      cursor=result.nextCursor;
    }else{
      if(provider==='openai'&&result.object!=='list')invalid();
      if(provider==='anthropic'&&typeof result.has_more!=='boolean')invalid();
      if(result.has_more!=null&&typeof result.has_more!=='boolean')invalid();
      // OpenAI's list operation advertises no cursor input in the v1 contract.
      if(provider==='openai'&&result.has_more)throw new ProviderFault('incomplete');
      cursor=result.has_more?identifier(result.last_id):null;
    }
    if(cursor===null){
      if(!entries.size)throw new ProviderFault('incomplete');
      return [...entries.values()].sort((a,b)=>a.id.localeCompare(b.id));
    }
    if(typeof cursor!=='string'||!cursor||cursor.length>1024||seen.has(cursor))invalid();
    seen.add(cursor);
  }
  throw new ProviderFault('response-limit');
}
