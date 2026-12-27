// Local, derived references only. The Workspace API remains the ACL boundary
// for all card content. Never ship this index to a browser or a model.
import {createHash,randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,lstatSync,realpathSync,renameSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {runtimeEnvironment} from '../tools/orbit/plugin-state.mjs';
import {stable,workspaceApi} from '../tools/orbit/host-sources.mjs';
import {root} from './stage-layout.mjs';

const read=path=>JSON.parse(readFileSync(path,'utf8'));
const check=(ok,message)=>{if(!ok)throw Error(message)};

export async function indexCards(components,catalog,write){
  const {cardEvidence}=createRequire(workspaceApi)('tsx/cjs/api').require(
    join(root,stable.workspace,'apps/web/plugins/card-layouts/card-evidence.ts'),import.meta.url);
  const runtime=read(join(root,'orbit.workspace.json')).runtimes.find(r=>r.id==='prod');
  const env=runtimeEnvironment(root,runtime);
  check(env.ORBIT_ENV==='development'&&env.NODE_ENV==='development'&&Number.isInteger(runtime.apiPort),'Expected local Workspace');
  async function request(path,options){
    const response=await fetch('http://127.0.0.1:'+runtime.apiPort+path,{...options,redirect:'error',signal:AbortSignal.timeout(8000)});
    check(response.ok,'Workspace request failed: '+response.status);
    return response.json();
  }
  const {token}=await request('/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({email:env.ORBIT_BOOTSTRAP_ROOT_EMAIL,password:env.ORBIT_BOOTSTRAP_ROOT_PASSWORD})});
  check(typeof token==='string'&&token.length>0,'No local session');
  const get=path=>request(path,{headers:{Authorization:'Bearer '+token}});
  const boards=await get('/boards');
  const plans=[];
  for(const component of components){
    const environment=component.projectEnvironmentId;
    const dir=join(root,component.devCheckout,'.orbit/cards/local');
    const stat=lstatSync(dir);
    check(realpathSync(dir)===dir&&stat.isDirectory()&&stat.uid===process.getuid()&&!(stat.mode&0o077),'Unsafe local card directory');
    const current=read(join(dir,'current.json'));
    check(current.environment===environment&&current.product===component.id&&current.schema==='orbita.card-index/1','Unexpected card scope');
    const expected=new Map(current.entries.map(e=>[e.code,e.sha256]));
    const entries=[],coverage={path:0,area:0,title:0,unlinked:0};
    for(const b of boards.filter(b=>b.project_environment_id===environment&&!b.closed_at&&!b.is_inbox&&!b.is_collection)){
      const board=await get('/boards/'+encodeURIComponent(b.id));
      check(board.id===b.id&&board.project_environment_id===environment&&!board.record_scope,'Board scope changed');
      for(const list of board.lists)for(const card of list.cards){
        const code=card.card_code,revision=Number(card.card_revision);
        const reference={schema:'orbita.card-reference/1',product:component.id,environment,code,revision};
        const digest=expected.get(code);
        check(typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest),'Refresh local card index');
        const raw=readFileSync(join(dir,digest+'.json'));
        const previous=JSON.parse(raw);
        check(createHash('sha256').update(raw).digest('hex')===digest&&
          Object.entries(reference).every(([k,v])=>v===previous[k]),'Stale card reference');
        expected.delete(code);
        const evidence=await cardEvidence(board,card,catalog);
        const links=evidence?.matches.map(({source,basis})=>({basis,path:source.path,line:source.line,symbol:source.symbol}))??[];
        coverage[links[0]?.basis??'unlinked']++;
        entries.push({code,revision,impact:card.change_impact?.impact_revision??null,review:!links.length||evidence.review,links});
      }
    }
    check(!expected.size,'Incomplete board inventory');
    entries.sort((a,b)=>a.code.localeCompare(b.code,'en'));
    const index={schema:'orbita.card-evidence/1',product:component.id,environment,
      git:catalog.find(row=>row.environment===environment).revision,entries};
    plans.push({dir,index,coverage});
  }
  for(const {dir,index,coverage} of plans){
    if(write){
      const target=join(dir,'evidence.json'),temp=join(dir,randomUUID()+'.tmp');
      const body=JSON.stringify(index,null,2)+'\n';
      const existing=lstatSync(target,{throwIfNoEntry:false});
      if(existing)check(existing.isFile()&&existing.nlink===1&&existing.uid===process.getuid()&&!(existing.mode&0o077)&&read(target).schema===index.schema,'Invalid evidence file');
      if(!existing||readFileSync(target,'utf8')!==body){
        writeFileSync(temp,body,{mode:0o400,flag:'wx',flush:true});
        renameSync(temp,target);
      }
    }
    console.log(index.product,coverage);
  }
}
