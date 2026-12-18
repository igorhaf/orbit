import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {createReadStream,existsSync,readFileSync,mkdirSync,copyFileSync,renameSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {availableParallelism} from 'node:os';

export const localModelId='multilingual-e5-base-q8@d59ab9ac3405fabf723089ec5577010211014c99';
const repository='Xenova/multilingual-e5-base',revision='d59ab9ac3405fabf723089ec5577010211014c99';
const files={
  'config.json':'4c27930e59106027abab56f7531c1fa6b14bbf31e8229ec36d68affa4e869bcd',
  'tokenizer.json':'62c24cdc13d4c9952d63718d6c9fa4c287974249e16b7ade6d5a85e7bbb75626',
  'tokenizer_config.json':'efb5c0d09722e5fe59a462cd2a9976ee216d55b037597d997cd3fe833216da15',
  'special_tokens_map.json':'06e405a36dfe4b9604f484f6a1e619af1a7f7d09e34a8555eb0b77b66318067f',
  'onnx/model_quantized.onnx':'df7a9a29309e3ad491e1783adf8baee710262cc06079c7cbab63c630277fac94',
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
  await assets(root);return {ok:true,model:localModelId,dimensions:768,runtimeVersion,revision,downloaded,reused:Object.keys(files).length-downloaded.length};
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
  let pending=0,tail=Promise.resolve(),completedRequests=0,embeddedInputs=0;
  const server=createServer(async(req,res)=>{
    if(req.method==='GET'&&req.url==='/health')return send(res,200,{status:'ready',model:localModelId,device:'cpu',threads,...(authorized(req,token)?{completedRequests,embeddedInputs}: {})});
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
            if(!Array.isArray(embedding)||embedding.length!==768||embedding.some(value=>typeof value!=='number'||!Number.isFinite(value)))throw new Error('invalid_vector');
            data.push({index:offset+index,embedding});
          }
        }
        return data;
      });
      tail=work.then(()=>undefined,()=>undefined);
      const data=await work;completedRequests++;embeddedInputs+=data.length;return send(res,200,{model:localModelId,data});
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
export async function verify(root){
  const {port,token}=settings();
  const {passages,suites,minimumSimilarity,minimumMargin}=JSON.parse(readFileSync(resolve(root,'tools/orbit/local-embeddings/evaluation.json'),'utf8'));
  const start=performance.now(),results=[];
  for(const suite of suites){
    const queries=suite.cases.map(item=>item.query),inputs=[...queries,...passages],roles=[...queries.map(()=> 'query'),...passages.map(()=> 'passage')];
    const response=await fetch(`http://127.0.0.1:${port}/v1/embeddings`,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({model:localModelId,input:inputs,roles,encoding_format:'float'}),signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw new Error(`Provedor local retornou HTTP ${response.status}.`);
    const value=await response.json(),vectors=value.data.map(item=>item.embedding);
    if(value.model!==localModelId||vectors.length!==inputs.length||vectors.some(vector=>vector.length!==768))throw new Error('Invalid evaluation response.');
    const cases=suite.cases.map((item,i)=>{
      const ranking=passages.map((_passage,j)=>({candidate:j,score:cosine(vectors[i],vectors[queries.length+j])})).sort((a,b)=>b.score-a.score);
      const best=ranking[0],margin=best.score-ranking[1].score,accepted=best.score>=minimumSimilarity&&margin>=minimumMargin;
      return {case:i,expected:item.expected,top:best.candidate,accepted,score:Number(best.score.toFixed(6)),margin:Number(margin.toFixed(6))};
    });
    const correct=cases.filter(item=>item.accepted&&item.top===item.expected).length;
    results.push({name:suite.name,inputs:inputs.length,positive:cases.filter(item=>item.expected!==null).length,negative:cases.filter(item=>item.expected===null).length,correct,incorrect:cases.filter(item=>item.accepted&&item.top!==item.expected).length,cases});
  }
  const total=results.reduce((sum,suite)=>({positive:sum.positive+suite.positive,negative:sum.negative+suite.negative,correct:sum.correct+suite.correct,incorrect:sum.incorrect+suite.incorrect,inputs:sum.inputs+suite.inputs}),{positive:0,negative:0,correct:0,incorrect:0,inputs:0});
  // The independent challenge must also retrieve real matches; an always-abstaining provider fails.
  const ok=total.incorrect===0&&total.correct/total.positive>=0.4&&results.every(suite=>suite.correct/suite.positive>=1/3);
  return {ok,model:localModelId,device:'cpu',dimensions:768,minimumSimilarity,minimumMargin,...total,results,elapsedMs:Math.round(performance.now()-start)};
}
export async function execute(_command,args,{root}){
  if(args.length!==1||!['provision','serve','verify'].includes(args[0]))throw new Error('Uso: embeddings provision|serve|verify.');
  if(args[0]==='provision')return provision(root);if(args[0]==='serve')return serve(root);return verify(root);
}
