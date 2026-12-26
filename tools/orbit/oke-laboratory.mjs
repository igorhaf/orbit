import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {contextScope} from './ucs-examples.mjs';
import {digest,hashText} from './ucs-contract.mjs';
import {install} from './ucs-fixture.mjs';
import {drainOne} from './ucs-ledger.mjs';
import {knowledgeDDL,knowledgeEngine} from './oke.mjs';
import {reviewedContract,sources} from './oke-sources.mjs';

export const catalog=[
  {id:'checkout',kind:'contract',paths:['api.json'],contract:'permissions',schema:1,select:{minimum:'number'}},
  {id:'guard',kind:'code',paths:['guard.json'],contract:'guard',schema:1,select:{applies:'boolean'},depends:['checkout']},
  {id:'map',kind:'atlas',contract:'atlas',schema:1,select:{minimum:'number'},depends:['guard']},
  {id:'guide',kind:'page',contract:'guide',schema:1,select:{minimum:'number'},depends:['map']},
  {id:'cost',kind:'domain',contract:'economic',schema:1,select:{amount:'number'}},
  {id:'note',kind:'decision',contract:'annotation',schema:1,select:{note:'identifier'}},
  {id:'meaning',kind:'decision',contract:'review',schema:1,select:{meaning:'identifier'},semantic:true},
  {id:'proposal',kind:'model',contract:'model',schema:1,select:{version:'version'}}
];

export async function knowledgeLaboratory(t,custom={}){
  const lab=custom.fixture??await install(t);
  const {pool,git,projections}=lab;
  const binding=custom.scope??{...contextScope};
  const scope=structuredClone(binding);
  await pool.query(readFileSync(new URL('./historical-context.sql',import.meta.url),'utf8'));
  await pool.query(knowledgeDDL);
  await pool.query('CREATE TABLE public.oke_inventory (id text primary key, amount int, private_note text)');
  await pool.query("INSERT INTO public.oke_inventory VALUES ('part',8,'private-marker')");
  let head=null;
  const user={PATH:process.env.PATH,HOME:lab.dir,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_AUTHOR_NAME:'fixture',GIT_AUTHOR_EMAIL:'fixture@invalid.test',
    GIT_COMMITTER_NAME:'fixture',GIT_COMMITTER_EMAIL:'fixture@invalid.test'};
  const run=(args,input)=>execFileSync('git',['-c','core.hooksPath=/dev/null',...args],
    {cwd:lab.dir,env:user,input,encoding:'utf8',timeout:3000}).trim();
  const history=new Map();
  const state={access:true,domainActive:true,propose:true,reject:null,traces:[],reviews:[],revoke:new Set(),
    receipt:null,epoch:1,model:'1.0',grant:true};
  function commit(minimum,extra='out-of-scope'){
    const raw=JSON.stringify({minimum,extra});
    const oid=run(['hash-object','-w','--stdin'],raw);
    const tree=run(['mktree'],'100644 blob '+oid+'\tapi.json\n');
    head=run(['commit-tree',tree,...(head?['-p',head]:[]),'-m','Contract fixture']);
    history.set(head,{minimum,hash:hashText(raw)});
    return head;
  }
  const verifiedGit=(id,field,record)=>{
    const source=reviewedContract({git,commit:id,path:'api.json',expected:record.hash,
      approved:({commit})=>history.has(commit),pick:parsed=>({[field]:parsed.minimum})});
    return source;
  };
  const versions=new Map();
  const resolve=async({db,rule,inputs})=>{
    state.traces.push(rule.id);
    const facts={};
    let evidence=digest(rule.id),revision=state.epoch,commitRef=null;
    if(rule.kind==='contract'){
      const reading=verifiedGit(head,'minimum',history.get(head));
      Object.assign(facts,reading.facts);
      commitRef=head;evidence=reading.evidence;revision=history.size;
    }else if(rule.kind==='code'){
      facts.applies=true;
      commitRef=head;evidence=digest(['guard',head]);revision=history.size;
    }else if(rule.kind==='domain'){
      const {rows:[stock]}=await db.query("SELECT amount FROM public.oke_inventory WHERE id='part' FOR SHARE");
      facts.amount=stock.amount;evidence=digest(['amount',stock.amount]);
    }else if(rule.kind==='decision'){
      if(rule.id==='note')facts.note='reviewed-by-human';
      else facts.meaning='awaiting-confirmation';
    }else if(rule.kind==='model'){
      facts.version=state.model;
    }else{
      facts.minimum=history.get(head).minimum;
      evidence=digest(inputs);
    }
    return {scope,authority:sources[rule.kind],kind:rule.kind,id:rule.id,partition:rule.partition,
      schema:rule.schema,contract:rule.contract,active:state.domainActive,classification:'approved-facts',
      facts,projection:digest(facts),approved:true,version:revision,commit:commitRef,evidence,pins:state.receipt?[state.receipt]:[]};
  };
  const config={pool,scope,projections,catalog,actor:'reviewer',product:scope.runtimeId,
    authorize:()=>state.access,resolve,
    async confirm({operation,proposal,rule,fingerprint,origin,review,historical}){
      if(!state.grant||rule.id===state.reject)return false;
      if(operation==='capture')return true;
      if(['review','publish'].includes(operation)){
        state.reviews.push(rule.id);
        if(operation==='review'&&state.propose)return {status:'proposed'};
        const receipt=digest(['checked',fingerprint]);
        versions.set(receipt,{origin:proposal.origin,subject:rule.id});
        return {status:'approved',classification:'approved-facts',fingerprint,receipt,reviewer:'independent',
          actors:['reviewer'],products:[scope.runtimeId],schema:rule.schema,expiresAt:'2099-01-01T00:00:00.000Z'};
      }
      if(!versions.has(review)||state.revoke.has(review))return false;
      if(rule.kind==='domain'&&!state.domainActive)return false;
      if(!historical&&rule.kind==='contract'&&origin.projection!==digest({minimum:history.get(head).minimum}))return false;
      return versions.get(review).subject===rule.id;
    },...custom.host};
  const registry=knowledgeEngine(config);
  const host={scope,actorId:'reviewer',product:scope.runtimeId,consumer:'OKE',aclVersion:'session-1',maxBytes:190000,authorize:()=>state.access};
  function notification(kind,...subjects){
    const at=new Date().toISOString(),cause=digest([kind,subjects,head,state.epoch,state.model]);
    return {at,cause,id:digest([at,cause]),scope,kind,subjects:subjects.sort()};
  }
  async function flush(){
    const results=[];
    for(let i=0;i<128;i++){
      const next=await drainOne(pool,projections,(item,action)=>state.access&&item.scope.projectId===scope.projectId);
      if(!next)return results;
      if(['written','indexed','operational'].includes(next.status))continue;
      if(next.status!=='reconciled')throw Error('unconfirmed '+next.status+' '+next.error_code);
      results.push(next);
    }
    throw Error('Exceeded projection budget');
  }
  return {...lab,scope,registry,host,state,notification,flush,commit,history,config,head:()=>head};
}
