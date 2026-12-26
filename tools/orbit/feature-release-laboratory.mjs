import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {featureReleases} from './feature-release.mjs';
import {git,head,hash,fingerprint} from './generation-baseline.mjs';
import {laboratoryAuthority} from './evolution-laboratory.mjs';
import {digest} from './ucs-contract.mjs';

import {featurePreview} from './feature-workspace.mjs';
import {fileURLToPath} from 'node:url';

export async function releaseLaboratory(t,lab,changed=['api','web']){
  const {service,selection}=lab;
  const parent=mkdtempSync(join(tmpdir(),'feature-dev-release-'));
  t.after(()=>rmSync(parent,{recursive:true,force:true}));
  const folder=name=>{
    const root=join(parent,name);
    mkdirSync(root,{mode:0o700});
    return root;
  };
  const home=folder('state');
  const env={block:null,authorized:true,dependent:false,corrupt:false,approve:true,now:500,cache:[],checked:[]};
  const inventory=['api','web','catalog'].map(id=>{
    const path=folder(id);
    git(path,'init','--initial-branch=dev','--quiet');
    writeFileSync(join(path,'feature.txt'),'base '+id+'\n');
    git(path,'add','feature.txt');git(path,'commit','-qm','Initial '+id);
    const base=head(path);
    git(path,'branch','prod',base);
    const content='completed '+id+'\n';
    const sha256=hash(content);
    return {id,path,base,dev:'dev',repositoryId:randomUUID(),contract:fingerprint(id),version:'1.0.0',
      dependencies:id==='web'?['api']:[],receipt:fingerprint([id,base]),content,
      delta:()=>[{path:'feature.txt',mode:0o644,state:'present',sha256}],
      qualify:({root,files,runs,objective})=>{
        const actual=readFileSync(join(root,'feature.txt'),'utf8');
        return actual===content&&files.length===1&&runs.length===objective.cards.length&&env.block!=='review'?
          fingerprint([id,objective,runs,actual]):null;
      }};
  });
  const targets=inventory.map(repo=>({id:repo.id,commit:repo.base,receipt:repo.receipt,
    files:changed.includes(repo.id)?['feature.txt']:[]}));
  const access=laboratoryAuthority();
  const observe=()=>({status:'resolved',settings:fingerprint('dev'),impact:fingerprint(targets),
    targets,dependents:env.dependent?['other']:[],previous:env.cache,
    baseline:fingerprint(targets.map(({files,...target})=>target))});
  const host={home,service,selection,inventory,authorize:()=>env.authorized,observe,
    keys:{...access,stage:'dev'},clock:()=>env.now,
    sign:body=>{
      const receipts=access.approve(body);

      if(env.corrupt)receipts.control=receipts.approval;
      return receipts;
    },
    validate:({row,now,parts})=>{
      env.checked.push(row.id);
      if(env.block===row.id)return null;
      const repo=inventory.find(entry=>entry.id===row.id);
      const change=parts.find(entry=>entry.repository===row.id);
      const captured=git(repo.path,'show',row.release.commit+':feature.txt');
      const expectedContent=change?repo.content.trimEnd():'base '+repo.id;
      if(captured!==expectedContent||git(repo.path,'rev-parse',row.release.commit+'^{tree}')!==row.source)return null;
      const tests=[{id:'verified-tree',status:'passed',evidenceHash:fingerprint([row.source,row.contract])}];
      return {status:'passed',key:row.key,evidence:fingerprint({key:row.key,tests}),tests,
        testedAt:now,expires:now+240000,verifier:'feature-dev'};
    },
    verify:async({kind,run,subject,receipt})=>{
      if(kind==='matrix')return false;
      if(kind==='card')return lab.host.verify({kind:'reuse',value:run});
      return env.approve&&receipt===digest([kind,subject]);
    }};
  const release=featureReleases(host);
  lab.host.receiptForAttempt=release.receiptForAttempt;
  lab.host.statusForCards=release.status;
  const initial=await lab.approve();
  const work=id=>join(home,initial.goal,'v1',id);
  const repo=id=>inventory.find(row=>row.id===id);
  const modify=id=>writeFileSync(join(work(id),'feature.txt'),repo(id).content);
  async function complete(){
    let result=initial;
    for(const id of selection.members)result=await lab.next(result);
    if(result.state!=='verified')throw Error('feature-not-verified');
    return result;
  }
  async function simulationRequest(){
    const {challenge}=await release.status();
    return {manifest:challenge.manifest,artifact:challenge.artifact,
      homolog:digest(['homolog',challenge]),authorization:digest(['control-dev',challenge])};
  }
  return {lab,release,initial,host,home,inventory,env,work,repo,modify,complete,simulationRequest};
}

export async function releasePreview({mountCards}={}){
  return featurePreview({mountCards,mountRelease:async (t,lab)=>{
    const {release,initial,complete,modify,simulationRequest}=await releaseLaboratory(t,lab);
    const plan=await release.prepare();
    await complete();
    for(const id of plan.targets){
      modify(id);
      await release.commit(id);
    }
    await release.seal();
    await release.simulate(await simulationRequest());
    return {goal:initial.goal,version:initial.version,status:release.status};
  }});
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const demo=await releasePreview();
  console.log('Workspace DEV · '+demo.origin+'/workspace');
  console.log('Código local desta sessão · '+demo.access);
  console.log('Abra a prévia dos quatro Cards selecionados e consulte Entrega da jornada.');
  process.once('SIGINT',demo.close);
  process.once('SIGTERM',demo.close);
}
