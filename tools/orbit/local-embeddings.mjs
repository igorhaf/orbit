import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {createReadStream,existsSync,readFileSync,mkdirSync,copyFileSync,renameSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {availableParallelism} from 'node:os';

export const localModelId='multilingual-e5-small-q8@761b726dd34fb83930e26aab4e9ac3899aa1fa78';
const repository='Xenova/multilingual-e5-small',revision='761b726dd34fb83930e26aab4e9ac3899aa1fa78';
const files={
  'config.json':'cb99455288675345e1a4f411438d5d0adbba5fbd3a67ea4fb03c015433b996c1',
  'tokenizer.json':'0b44a9d7b51c3c62626640cda0e2c2f70fdacdc25bbbd68038369d14ebdf4c39',
  'tokenizer_config.json':'a1d6bc8734a6f635dc158508bef000f8e2e5a759c7d92f984b2c86e5ff53425b',
  'special_tokens_map.json':'d05497f1da52c5e09554c0cd874037a083e1dc1b9cfd48034d1c717f1afc07a7',
  'onnx/model_quantized.onnx':'f80102d3f2a1229f387d3c81909990d8945513e347b0eab049f7de3c6f98c193',
};
const runtimeVersion='3.7.2';
const locations=root=>{const directory=resolve(root,'.orbit/local/embedding-provider'),models=resolve(directory,'models');return {directory,models,model:resolve(models,repository)};};
async function digest(path){const hash=createHash('sha256');for await(const block of createReadStream(path))hash.update(block);return hash.digest('hex');}
async function assets(root){
  const paths=locations(root);
  for(const [name,expected] of Object.entries(files)){
    const path=resolve(paths.model,name);if(!existsSync(path)||await digest(path)!==expected)throw new Error(`Arquivo de modelo ausente ou com hash divergente: ${name}`);
  }
  const manifest=JSON.parse(readFileSync(resolve(paths.directory,'node_modules/@huggingface/transformers/package.json'),'utf8'));
  if(manifest.version!==runtimeVersion)throw new Error('Versão da biblioteca de inferência divergente.');
  return paths;
}
export async function provision(root){
  const paths=locations(root),source=resolve(root,'tools/orbit/local-embeddings');mkdirSync(paths.directory,{recursive:true});
  for(const name of ['package.json','package-lock.json'])copyFileSync(resolve(source,name),resolve(paths.directory,name));
  let installed=false;
  try{installed=JSON.parse(readFileSync(resolve(paths.directory,'node_modules/@huggingface/transformers/package.json'),'utf8')).version===runtimeVersion;}catch{}
  if(!installed){
    const result=spawnSync('npm',['ci','--no-audit','--no-fund'],{cwd:paths.directory,env:{...process.env,ONNXRUNTIME_NODE_INSTALL_CUDA:'skip'},stdio:'inherit',timeout:600_000});
    if(result.error||result.status!==0)throw new Error('Não foi possível instalar o runtime local de embeddings.');
  }
  const downloaded=[];
  for(const [name,expected] of Object.entries(files)){
    const path=resolve(paths.model,name);if(existsSync(path)&&await digest(path)===expected)continue;
    mkdirSync(dirname(path),{recursive:true});const temporary=path+'.part';
    const url=`https://huggingface.co/${repository}/resolve/${revision}/${name}`;
    const result=spawnSync('curl',['--fail','--silent','--show-error','--location','--retry','2','--max-time','180',url,'--output',temporary],{stdio:'inherit',timeout:400_000});
    if(result.error||result.status!==0||await digest(temporary)!==expected)throw new Error(`Download ou digest inválido: ${name}`);
    renameSync(temporary,path);downloaded.push(name);
  }
  await assets(root);return {ok:true,model:localModelId,dimensions:384,runtimeVersion,revision,downloaded,reused:Object.keys(files).length-downloaded.length};
}
function settings(){
  const port=Number(process.env.ORBIT_LOCAL_EMBEDDINGS_PORT??4090),token=process.env.ORBIT_LOCAL_EMBEDDINGS_TOKEN?.trim();
  if(!Number.isInteger(port)||port<1024||port>65535||!token||token.length<32)throw new Error('Porta ou credencial do provedor local inválida.');
  return {port,token};
}
function authorized(req,token){const actual=Buffer.from(req.headers.authorization??'','utf8'),expected=Buffer.from('Bearer '+token,'utf8');return actual.length===expected.length&&timingSafeEqual(actual,expected);}
function send(res,status,payload){const content=JSON.stringify(payload);res.writeHead(status,{'content-type':'application/json','content-length':Buffer.byteLength(content),'cache-control':'no-store'});res.end(content);}
async function requestBody(req){let collected=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>1024*1024)throw new Error('size');collected.push(chunk);}return JSON.parse(Buffer.concat(collected).toString('utf8'));}
function validate(body){return body&&typeof body==='object'&&body.model===localModelId&&body.encoding_format==='float'&&Array.isArray(body.input)&&body.input.length>=1&&body.input.length<=64&&body.input.every(text=>typeof text==='string'&&text.trim()&&text.length<=8000)&&Array.isArray(body.roles)&&body.roles.length===body.input.length&&body.roles.every(role=>role==='query'||role==='passage');}

export async function serve(root){
  const paths=await assets(root),{port,token}=settings();
  const require=createRequire(resolve(paths.directory,'package.json'));
  const {pipeline,env}=require('@huggingface/transformers');
  env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath=paths.models+'/';env.useFSCache=false;
  const threads=Math.max(1,Math.min(4,availableParallelism()));
  const extract=await pipeline('feature-extraction',repository,{device:'cpu',dtype:'q8',local_files_only:true,session_options:{intraOpNumThreads:threads,interOpNumThreads:1,executionMode:'sequential'}});
  let pending=0,tail=Promise.resolve();
  const server=createServer(async(req,res)=>{
    if(req.method==='GET'&&req.url==='/health')return send(res,200,{status:'ready',model:localModelId,device:'cpu',threads});
    if(req.method!=='POST'||req.url!=='/v1/embeddings')return send(res,404,{error:'not_found'});
    if(!authorized(req,token))return send(res,401,{error:'unauthenticated'});
    if(pending>=8)return send(res,503,{error:'capacity'});
    pending++;
    try{
      let body;try{body=await requestBody(req);}catch{return send(res,400,{error:'invalid_request'});}
      if(!validate(body))return send(res,400,{error:'invalid_request'});
      const work=tail.then(async()=>{
        const data=[];
        for(let offset=0;offset<body.input.length;offset+=8){
          const batch=body.input.slice(offset,offset+8).map((text,index)=>`${body.roles[offset+index]}: ${text}`);
          const result=await extract(batch,{pooling:'mean',normalize:true});const vectors=result.tolist();
          for(const [index,embedding] of vectors.entries()){
            if(!Array.isArray(embedding)||embedding.length!==384||embedding.some(value=>typeof value!=='number'||!Number.isFinite(value)))throw new Error('invalid_vector');
            data.push({index:offset+index,embedding});
          }
        }
        return data;
      });
      tail=work.then(()=>undefined,()=>undefined);
      const data=await work;return send(res,200,{model:localModelId,data});
    }catch{return send(res,503,{error:'inference_unavailable'});}finally{pending--;}
  });
  server.requestTimeout=30000;server.headersTimeout=10000;
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,'127.0.0.1',ok);});
  console.log(JSON.stringify({status:'ready',model:localModelId,port,device:'cpu',threads}));
  // Keep the process alive under the native service manager; SIGTERM drains connections.
  const stop=()=>server.close(()=>process.exit(0));process.once('SIGTERM',stop);process.once('SIGINT',stop);
  return {ok:true,model:localModelId,device:'cpu',port};
}

function cosine(left,right){let sum=0;for(let i=0;i<left.length;i++)sum+=left[i]*right[i];return sum;}
export async function verify(){
  const {port,token}=settings();
  // Synthetic Portuguese cross-domain corpus. No project or personal content is transmitted.
  const queries=['Onde consultar demonstrativos de movimentações pessoais?','Como descobrir o endereço de uma pilha de chamadas que interrompeu o programa?','Quais compromissos foram marcados para a semana que vem?'];
  const passages=['O extrato bancário lista lançamentos de débito, crédito e saldo.','O rastreamento de exceções identifica a função com falha pela stack trace.','O calendário apresenta reuniões e agendamentos futuros.','A irrigação mantém a umidade do solo em hortas.','Receitas culinárias com legumes e cereais.'];
  const inputs=[...queries,...passages],roles=[...queries.map(()=> 'query'),...passages.map(()=> 'passage')],start=performance.now();
  const response=await fetch(`http://127.0.0.1:${port}/v1/embeddings`,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({model:localModelId,input:inputs,roles,encoding_format:'float'}),signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error(`Provedor local retornou HTTP ${response.status}.`);
  const value=await response.json(),vectors=value.data.map(item=>item.embedding);
  const cases=queries.map((_query,i)=>{const ranking=passages.map((_passage,j)=>({candidate:j,score:Number(cosine(vectors[i],vectors[queries.length+j]).toFixed(6))})).sort((a,b)=>b.score-a.score);return {case:i,expected:i,ranking,matched:ranking[0].candidate===i};});
  return {ok:cases.every(item=>item.matched),model:localModelId,device:'cpu',dimensions:vectors[0].length,cases,elapsedMs:Math.round(performance.now()-start),inputs:inputs.length};
}
export async function execute(_command,args,{root}){
  if(args.length!==1||!['provision','serve','verify'].includes(args[0]))throw new Error('Uso: embeddings provision|serve|verify.');
  if(args[0]==='provision')return provision(root);if(args[0]==='serve')return serve(root);return verify();
}
