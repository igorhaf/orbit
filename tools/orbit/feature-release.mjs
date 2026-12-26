import {existsSync,lstatSync,mkdirSync,readFileSync,realpathSync} from 'node:fs';
import {join} from 'node:path';
import {createVersionManifest,verifyVersionManifest,formalTagName,formalVersionTagMessage,cardCommitMessage,
  git,head,dirty,hash,fingerprint} from './generation-baseline.mjs';
import {journal,privateDirectory,persist,readState,withEnvironmentLocks} from './generation-store.mjs';
import {inspectStagedTree} from './integration-gate.mjs';
import {controlContract} from './control-registry.mjs';
import {dependencyPlan,globalEvidence,validationPolicy,certifySet} from './global-reconciliation.mjs';
import {digest} from './ucs-contract.mjs';
import {check,equal,pin,ticket} from './feature-plan.mjs';

const oid=value=>typeof value==='string'&&/^[0-9a-f]{40}$/.test(value);
const uuid=value=>typeof value==='string'&&/^[0-9a-f-]{36}$/.test(value);
const relative=file=>typeof file==='string'&&file.length<=256&&/^[A-Za-z0-9][A-Za-z0-9_./-]*$/.test(file)&&
  file.split('/').every(part=>part&&!part.startsWith('.'));
const sorted=values=>[...new Set(values)].sort();
const ref=(repo,name)=>git(repo,'for-each-ref','--format=%(objectname) %(refname)',name)
  .split('\n').find(line=>line.endsWith(' '+name))?.split(' ')[0]??null;
const cleanIndex=root=>!git(root,'diff','--cached','--name-only');
const clean=root=>!dirty(root)&&!git(root,'ls-files','--others','--ignored','--exclude-standard');
const revision=repo=>ref(repo.path,'refs/heads/'+repo.dev);
const privateStore=path=>{
  mkdirSync(path,{mode:0o700,recursive:true});
  return privateDirectory(path);
};

// All inputs, including repository inventory, signing keys and checks, are
// supplied by the DEV supervisor. There is no command or promotion endpoint.
export function featureReleases({home,service,selection,inventory,authorize,observe,verify,validate,sign,keys,clock=Date.now}){
  privateDirectory(home);
  selection=structuredClone(selection);
  check(keys.stage==='dev'&&[authorize,observe,verify,validate,sign].every(fn=>typeof fn==='function'),'invalid-dev-host');
  const sources=new Map(inventory.map(row=>[row.id,{...row,dependencies:structuredClone(row.dependencies)}]));
  check(sources.size===inventory.length&&inventory.length&&new Set(inventory.map(row=>row.path)).size===inventory.length&&
    inventory.every(repo=>ticket(repo.id)&&uuid(repo.repositoryId)&&repo.dev==='dev'&&realpathSync(repo.path)===repo.path&&
      git(repo.path,'rev-parse','--show-toplevel')===repo.path&&git(repo.path,'rev-parse','--is-bare-repository')==='false'&&
      !git(repo.path,'remote')&&typeof repo.version==='string'&&pin(repo.contract)&&oid(repo.base)&&
      pin(repo.receipt)&&repo.version&&Array.isArray(repo.dependencies)),
    'isolated-dev-catalog-required');
  const lockIds=inventory.map(row=>'feature-'+fingerprint(realpathSync(row.path)));
  const permit=(op,subject)=>check(authorize({op,subject:structuredClone(subject)})===true,'release-forbidden');
  async function snapshot(){
    const view=await service.preview(selection);
    check(view.stable&&view.goal&&['ready','verified','incomplete'].includes(view.status),'unresolved-context');
    const {manifest,receipts}=await service.history({feature:selection.feature,version:view.version});
    const last=receipts.at(-1);
    check(view.expected===last.hash&&manifest.goal===view.goal&&manifest.scope.environment==='dev'&&
      manifest.scope.projectId&&equal(view.runs,last.body.runs)&&equal(manifest.order,view.order),'stale-feature-receipt');
    const cards=view.order.map(id=>{
      const source=manifest.pins.find(row=>row.id===id);
      check(source&&pin(source.hash)&&source.criteria.some(row=>row.required)&&pin(manifest.contexts[id].contract),'missing-criteria');
      return {cardId:id,revision:source.revision,hash:source.hash,contract:manifest.contexts[id].contract,
        context:manifest.contexts[id].content,criteria:source.criteria.filter(row=>row.required).map(row=>row.key)};
    });
    const project=manifest.scope.projectId;
    const objective={goal:view.goal,version:view.version,origin:selection.feature,project,primary:manifest.primary,
      cards,manifest:digest(manifest),binding:view.summary,policy:manifest.governance.policy};
    const scope=structuredClone(await observe({objective:structuredClone(objective)}));
    check(scope?.status==='resolved'&&pin(scope.baseline)&&pin(scope.impact)&&pin(scope.settings)&&
      Array.isArray(scope.targets)&&scope.targets.length===sources.size&&Array.isArray(scope.dependents)&&Array.isArray(scope.previous),'unresolved-baseline');
    for(const repo of sources.values()){
      const target=scope.targets.filter(row=>row.id===repo.id);
      check(target.length===1&&revision(repo)===repo.base&&target[0].commit===repo.base&&
        target[0].receipt===repo.receipt&&Array.isArray(target[0].files)&&target[0].files.every(relative)&&
        equal(target[0].files,sorted(target[0].files)),'repository-drift');
      check(repo.dependencies.every(id=>sources.has(id)),'missing-dependency');
    }
    check(fingerprint(scope.targets.map(({files,...target})=>target))===scope.baseline,'unreconciled-dev');
    const {dependents,previous,...inputs}=scope;
    check(scope.targets.every(target=>!target.files.length||typeof sources.get(target.id).qualify==='function'&&
      typeof sources.get(target.id).delta==='function'),'missing-delta-policy');
    return {view,objective,scope,proof:fingerprint([objective,inputs,inventory.map(row=>
      [row.id,row.base,row.repositoryId,row.version,row.contract,row.dependencies,realpathSync(row.path)])])};
  }
  async function once(op,fn){
    permit(op,selection.feature);
    return withEnvironmentLocks(home,lockIds,async()=>{
      const record=await snapshot();
      permit(op,record.objective);
      const id=record.view.goal;
      check(uuid(id)&&uuid(record.objective.project)&&ticket(selection.feature),'invalid-goal');
      const dir=privateStore(join(home,id));
      const log=journal(dir);
      const prior=log.events.at(-1);
      const family='goal/'+record.objective.project+'/'+id+'-'+selection.feature;
      const branch=record.view.version===1?family:family+'-r'+record.view.version;
      git(home,'check-ref-format','--branch',branch);
      const folder=privateStore(join(dir,'v'+record.view.version));
      const work=repo=>join(folder,repo.id);
      const tip=repo=>'refs/heads/'+branch;
      const targets=record.scope.targets.filter(row=>row.files.length);
      const current=log.events.filter(row=>row.version===record.view.version);
      check(!prior||prior.version<=record.view.version,'old-journey');
      check(!current.length||current[0].proof===record.proof,'changed-journey');
      const append=(type,data)=>log.append(type,{goal:id,version:record.view.version,proof:record.proof,...data});
      const recheck=async()=>{
        const latest=await snapshot();
        check(latest.proof===record.proof&&latest.view.expected===record.view.expected,'updated-journey');
        permit(op,record.objective);
      };
      return fn({...record,branch,folder,work,tip,targets,prior,current,append,recheck,dir});
    });
  }
  function inspect(ctx,repo,expected,allowChanges=false){
    const root=ctx.work(repo);
    check(existsSync(root)&&lstatSync(root).isDirectory()&&realpathSync(root)===root&&
      realpathSync(git(root,'rev-parse','--path-format=absolute','--git-common-dir'))===
        realpathSync(git(repo.path,'rev-parse','--path-format=absolute','--git-common-dir'))&&
      git(root,'branch','--show-current')===ctx.branch&&head(root)===expected&&ref(repo.path,ctx.tip(repo))===expected&&
      (allowChanges||clean(root)),'preserve-worktree');
    return root;
  }
  function prepare(){
    return once('prepare',async ctx=>{
      const {prior,proof,branch,current,targets,work,tip,append,objective,scope}=ctx;
      const identity=targets.length?branch:null;
      const versions=scope.targets.map(item=>({id:item.id,commit:item.commit,version:sources.get(item.id).version}));
      if(!current.length){
        check(!prior||prior.type==='closed'&&objective.version>prior.version,'prior-revision-open');
        for(const item of targets){
          const repo=sources.get(item.id);
          check(!existsSync(work(repo))&&!ref(repo.path,tip(repo)),'foreign-branch');
        }
        append('intent',{branch:identity,objective,scope,versions,predecessor:prior?.digest??null});
      }else if(prior.type!=='intent'){
        check(['prepared','commit','unchanged'].includes(prior.type),'journey-sealed');
        for(const target of targets){
          const repo=sources.get(target.id);
          inspect(ctx,repo,applied(ctx,target.id)?.commit??repo.base);
        }
        return prior;
      }
      if(!targets.length)return append('unchanged',{branch:null,versions,reason:'diagnostic-only',release:null});
      for(const target of targets){
        const repo=sources.get(target.id);
        const root=work(repo);
        if(!existsSync(root)){
          check(!ref(repo.path,tip(repo)),'incomplete-ownership');
          git(repo.path,'worktree','add','--quiet','--no-track','-b',branch,root,repo.base);
        }
        inspect(ctx,repo,repo.base);
      }
      await ctx.recheck();
      return append('prepared',{branch,versions,targets:targets.map(item=>item.id)});
    });
  }
  const applied=(ctx,id)=>ctx.current.find(event=>event.type==='commit'&&event.repository===id);
  async function proofs(ctx){
    check(ctx.view.status==='verified','feature-incomplete');
    const runs=[];
    for(const source of ctx.objective.cards){
      const run=ctx.view.runs[source.cardId];
      check(run?.state==='verified'&&run.revision===source.revision&&run.contract===source.contract&&run.content===source.context&&
        [run.evr,run.esv,run.gate,run.manifest].every(pin)&&source.criteria.every(key=>
          ['implementation','functional','compatibility'].every(kind=>run.proofs.some(proof=>
            proof.card===source.cardId&&proof.criterion===key&&proof.kind===kind&&proof.contract===source.contract&&pin(proof.evidence))))&&
        await verify({kind:'card',card:source,run:structuredClone(run)})===true,'invalid-card-proof');
      runs.push({card:source.cardId,revision:run.revision,execution:run.executionId,attempt:run.attempt,
        snapshot:run.snapshot,context:run.contextHash,evr:run.evr,esv:run.esv,agent:run.agentReceipt,
        criteria:run.proofs,gate:run.gate});
    }
    return runs;
  }
  async function candidate(ctx,target,runs){
    const repo=sources.get(target.id);
    const existing=applied(ctx,repo.id);
    const root=inspect(ctx,repo,existing?.commit??repo.base,!existing);
    const approved=await repo.delta({objective:structuredClone(ctx.objective),runs:structuredClone(runs)});
    check(equal(approved.map(row=>row.path),target.files)&&approved.every(row=>pin(row.sha256)&&
      [0o644,0o755].includes(row.mode)&&row.state==='present'),'unapproved-delta');
    const files=approved.map(file=>({...file}));
    if(existing){
      check(equal(existing.files,files)&&existing.evidence===fingerprint(runs),'incompatible-commit');
      return existing;
    }
    const status=git(root,'status','--porcelain','--untracked-files=all','--ignored');
    const changed=status.split('\n').filter(Boolean).map(row=>row.slice(3)).sort();
    check(equal(changed,target.files)&&cleanIndex(root),'unrelated-changes');
    for(const file of files){
      const path=join(root,file.path);
      check(realpathSync(path)===path&&lstatSync(path).isFile()&&hash(readFileSync(path))===file.sha256,'source-mismatch');
    }
    const review=await repo.qualify({root,files:structuredClone(files),objective:structuredClone(ctx.objective),runs:structuredClone(runs)});
    check(pin(review)&&head(root)===repo.base&&cleanIndex(root),'missing-integration-review');
    await ctx.recheck();
    inspect(ctx,repo,repo.base,true);
    git(root,'--literal-pathspecs','add','--',...target.files);
    const gate=inspectStagedTree(root,{files},[...new Set(files.map(file=>file.path.split('/')[0]))]);
    check(!gate.blockers.length&&gate.tree&&git(root,'status','--porcelain','--ignored','--untracked-files=all').split('\n')
      .every(line=>/^[AM]  /.test(line)),'integration-gate-blocked');
    check(gate.tree!==git(repo.path,'rev-parse',repo.base+'^{tree}'),'empty-delta');
    const main=ctx.objective.cards.find(row=>row.cardId===ctx.objective.primary);
    const demand={...main,cardCode:null,projectId:ctx.objective.project,repositoryId:repo.repositoryId,
      componentIds:[repo.id],baseline:repo.base,executionId:runs.find(run=>run.card===main.cardId).execution,
      title:'Feature '+ctx.objective.origin,affected:ctx.objective.cards};
    const message=cardCommitMessage(demand);
    const body=[message.body,'Feature-Goal: '+ctx.objective.goal,'Feature-Revision: '+ctx.objective.version,
      'Feature-Context: '+ctx.proof,'Execution-Evidence: '+fingerprint(runs)].join('\n');
    const commit=git(root,'commit-tree',gate.tree,'-p',repo.base,'-m',message.subject,'-m',body);
    await ctx.recheck();
    check(head(root)===repo.base&&git(root,'write-tree')===gate.tree,'changed-index');
    git(root,'update-ref',ctx.tip(repo),commit,repo.base);
    inspect(ctx,repo,commit);
    const artifact=git(root,'diff','--no-ext-diff','--no-textconv','--binary','--full-index',repo.base,commit,'--');
    const result={branch:ctx.branch,repository:repo.id,repositoryId:repo.repositoryId,base:repo.base,commit,
      tree:gate.tree,files,review,evidence:fingerprint(runs),artifact:hash(artifact)};
    persist(join(ctx.dir,result.artifact+'.json'),{artifact},{immutable:true});
    return ctx.append('commit',result);
  }
  function commit(id){
    return once('commit',async ctx=>{
      const item=ctx.targets.find(row=>row.id===id);
      check(item&&['prepared','commit'].includes(ctx.current.at(-1)?.type),'not-prepared');
      return candidate(ctx,item,await proofs(ctx));
    });
  }
  function checkOutputs(ctx,rows){
    for(const item of rows){
      const repo=sources.get(item.repository);
      const root=inspect(ctx,repo,item.commit);
      const artifact=readState(join(ctx.dir,item.artifact+'.json')).artifact;
      check(hash(artifact)===item.artifact&&git(root,'rev-parse','HEAD^{tree}')===item.tree&&
        git(root,'rev-list','--parents','-n','1','HEAD')===item.commit+' '+repo.base&&
        git(root,'diff','--no-ext-diff','--no-textconv','--binary','--full-index',repo.base,item.commit,'--')===artifact,
        'artifact-drift');
    }
  }
  function composition(ctx,runs,parts){
    const changed=new Map(parts.map(item=>[item.repository,item]));
    const rows=ctx.scope.targets.map(target=>{
      const repo=sources.get(target.id),item=changed.get(repo.id);
      return {id:repo.id,dependencies:repo.dependencies,version:item?'0.'+ctx.view.version+'.0-rc.'+item.sequence:repo.version,
        source:item?.tree??git(repo.path,'rev-parse',repo.base+'^{tree}'),contract:repo.contract,
        release:{artifact:item?.artifact??repo.receipt,commit:item?.commit??repo.base}};
    });
    const expected={origin:ctx.scope.baseline,revision:fingerprint([ctx.proof,ctx.view.expected,parts]),
      artifact:fingerprint(rows.map(row=>[row.id,row.release])),settings:ctx.scope.settings,
      gate:fingerprint([runs,parts.map(part=>part.review)]),tree:fingerprint(rows),sequence:ctx.view.version};
    return {rows,expected};
  }
  function approval(receipt,expected,rows){
    const payload=certifySet(receipt,keys,expected,clock());
    check(equal(payload.matrix.map(({id,dependencies,source,contract,release,version})=>
      ({id,dependencies,source,contract,release,version})),rows)&&payload.analysis.revision===expected.revision,
      'different-release-set');
    return payload;
  }
  async function review(ctx,parts,runs){
    const {rows,expected}=composition(ctx,runs,parts);
    const now=clock();
    const config={now,verifier:'feature-dev',defaults:'version-1',acceptance:ctx.objective.manifest,configuration:expected.settings};
    // The supervisor supplies only prior rows from a verified reconciliation set.
    if(ctx.scope.previous.length){
      check(await verify({kind:'matrix',baseline:ctx.scope.baseline,entries:fingerprint(ctx.scope.previous)})===true,
        'untrusted-cache');
    }
    const cache=Object.fromEntries(ctx.scope.previous.map(row=>[row.id,row]));
    const plan=dependencyPlan(rows,cache,validationPolicy(config));
    const matrix=globalEvidence(plan,cache,row=>validate({row:structuredClone(row),parts:structuredClone(parts),
      expected:structuredClone(expected),now}));
    check(matrix.every(item=>config.verifier===item.proof.verifier&&item.proof.testedAt<=now&&
      item.proof.expires>now&&item.proof.expires-item.proof.testedAt<=86400000),'stale-validation');
    const body=createVersionManifest({...expected,schema:'orbit.global-reconciliation/1',stage:keys.stage,decision:'approved',
      issuer:'forge',authority:'control',analysis:{revision:expected.revision,impact:ctx.scope.impact},
      scope:matrix.map(row=>row.id),matrix,matrixHash:fingerprint(matrix),observedAt:now,expires:now+120000});
    const signed={body,...sign(structuredClone(body))};
    approval(signed,expected,rows);
    return signed;
  }
  // Journal the completed cross-repository decision before exposing any tag.
  // A partial tag set is resumable, but cannot be consumed as a release.
  function seal(){
    return once('seal',async ctx=>{
      check(['commit','pending-tags','candidate'].includes(ctx.current.at(-1)?.type),'commits-required');
      const runs=await proofs(ctx);
      const parts=ctx.targets.map(target=>applied(ctx,target.id));
      check(parts.length&&parts.every(item=>item?.evidence===fingerprint(runs)),'partial-composition');
      checkOutputs(ctx,parts);
      const control=controlContract();
      check(control.operationalAuthority===false,'dev-contract-required');
      const {rows,expected}=composition(ctx,runs,parts);
      const version='0.'+ctx.view.version+'.0-rc.'+ctx.view.goal;
      const tag=formalTagName('feature',version);
      const saved=ctx.current.find(row=>row.type==='pending-tags');
      const attestation=saved?.manifest.payload.reconciliation??await review(ctx,parts,runs);
      const checked=approval(attestation,expected,rows);
      const manifest=createVersionManifest({kind:'feature-candidate/1',operation:'candidate-only',stage:'dev',
        version,tag,branch:ctx.branch,objective:ctx.objective,context:ctx.proof,featureReceipt:ctx.view.expected,
        transition:control,components:rows,changes:parts,runs,reconciliation:attestation,artifact:checked.artifact,
        rollback:ctx.current[0].versions});
      const id=manifest.manifestSha256;
      check(!saved||saved.manifest.manifestSha256===id,'candidate-changed');
      const labels=parts.map(item=>{
        const repo=sources.get(item.repository);
        const local=createVersionManifest({component:'feature',version,commit:item.commit,branch:ctx.branch,
          repositoryId:item.repositoryId,parent:id,artifact:item.artifact});
        const message=formalVersionTagMessage(local)+'\nFeature-Manifest: '+id;
        const root=repo.path,tagRef='refs/tags/'+tag;
        const found=ref(root,tagRef);
        if(found)check(saved&&git(root,'cat-file','-t',found)==='tag'&&git(root,'rev-parse',tagRef+'^{commit}')===item.commit&&
          git(root,'tag','-l',tag,'--format=%(contents)')===message,'tag-conflict');
        return {root,item,found,message,local};
      });
      await ctx.recheck();
      const file=join(ctx.dir,id+'.json');
      if(!saved){
        persist(file,manifest,{immutable:true});
        ctx.append('pending-tags',{manifest,branch:ctx.branch});
      }
      check(verifyVersionManifest(readState(file))&&equal(manifest,readState(file)),'altered-manifest');
      for(const label of labels){
        approval(attestation,expected,rows);
        if(!label.found){
          check(!saved||ctx.prior.type==='pending-tags','missing-tag');
          git(label.root,'tag','--no-sign','-a',tag,label.item.commit,'-m',label.message);
        }
        check(git(label.root,'rev-parse','refs/tags/'+tag+'^{commit}')===label.item.commit&&
          git(label.root,'tag','-l',tag,'--format=%(contents)')===label.message,'tag-drift');
        persist(join(ctx.dir,label.local.manifestSha256+'.json'),label.local,{immutable:true});
      }
      await ctx.recheck();
      checkOutputs(ctx,parts);
      approval(attestation,expected,rows);
      const tagObjects=labels.map(item=>({repository:item.item.repository,
        object:ref(item.root,'refs/tags/'+tag),manifest:item.local.manifestSha256}));
      if(ctx.prior.type==='candidate'){
        checkTags(ctx,ctx.prior,parts);
        return ctx.prior;
      }
      return ctx.append('candidate',{branch:ctx.branch,tag,id,tagObjects,artifact:checked.artifact,rollback:manifest.payload.rollback,
        commits:parts.map(row=>({repository:row.repository,commit:row.commit})),promotion:'pending-homolog',published:false});
    });
  }
  function checkTags(ctx,entry,parts){
    for(const row of parts){
      const repo=sources.get(row.repository);
      const name='refs/tags/'+entry.tag;
      const expected=entry.tagObjects.find(item=>item.repository===row.repository);
      check(expected&&ref(repo.path,name)===expected.object&&
        git(repo.path,'rev-parse',name+'^{commit}')===row.commit,'tag-drift');
      const local=readState(join(ctx.dir,expected.manifest+'.json'));
      check(verifyVersionManifest(local)&&local.manifestSha256===expected.manifest&&
        local.payload.parent===entry.id&&local.payload.commit===row.commit&&
        local.payload.repositoryId===row.repositoryId&&local.payload.artifact===row.artifact,'component-drift');
    }
  }
  function challenge(ctx,entry,gate){
    return {operation:'simulate-feature',stage:'homolog',manifest:entry.id,artifact:entry.artifact,gate,
      scope:ctx.proof,sequence:ctx.prior.sequence+1,origin:ctx.scope.baseline};
  }
  function simulate({manifest,artifact,homolog,authorization}){
    return once('simulate',async ctx=>{
      const entry=ctx.current.find(row=>row.type==='candidate');
      check(entry&&['candidate','simulation-blocked','simulation-accepted','rollback-simulated'].includes(ctx.prior.type),
        'candidate-only');
      const candidate=readState(join(ctx.dir,entry.id+'.json'));
      check(verifyVersionManifest(candidate)&&candidate.manifestSha256===entry.id,'corrupt-candidate');
      try{
        const payload=candidate.payload;
        const runs=await proofs(ctx);
        const parts=ctx.targets.map(target=>applied(ctx,target.id));
        checkOutputs(ctx,parts);
        const {rows,expected}=composition(ctx,runs,parts);
        approval(payload.reconciliation,expected,rows);
        checkTags(ctx,entry,parts);
        check(manifest===entry.id&&artifact===entry.artifact&&payload.featureReceipt===ctx.view.expected&&
          equal(payload.changes,parts)&&equal(payload.runs,runs),'not-exact-candidate');
        const subject=challenge(ctx,entry,expected.gate);
        check(await verify({kind:'homolog',subject:structuredClone(subject),receipt:structuredClone(homolog)})===true&&
          await verify({kind:'control-dev',subject:structuredClone(subject),receipt:structuredClone(authorization)})===true,'missing-simulation-gate');
        await ctx.recheck();
        checkOutputs(ctx,parts);
        approval(payload.reconciliation,expected,rows);
        checkTags(ctx,entry,parts);
        return ctx.append('simulation-accepted',{branch:ctx.branch,manifest,artifact,
          homolog:fingerprint(homolog),authorization:fingerprint(authorization),published:false,operationalAuthority:false});
      }catch(error){
        ctx.append('simulation-blocked',{branch:ctx.branch,manifest:entry.id,attempt:fingerprint([manifest,artifact]),published:false});
        throw error;
      }
    });
  }
  function rollback(){
    return once('rollback',async ctx=>{
      check(ctx.current.at(-1)?.type==='simulation-accepted','no-simulation');
      return ctx.append('rollback-simulated',{branch:ctx.branch,from:ctx.prior.manifest,to:ctx.current[0].versions,published:false});
    });
  }
  function close(){
    return once('close',async ctx=>{
      if(ctx.current.at(-1)?.type==='closed')return ctx.prior;
      check(['candidate','unchanged','simulation-accepted','rollback-simulated'].includes(ctx.current.at(-1)?.type)&&
        !ctx.scope.dependents.length,'unfinished-or-dependent');
      for(const row of ctx.targets){
        const repo=sources.get(row.id);
        inspect(ctx,repo,applied(ctx,row.id).commit);
      }
      return ctx.append('closed',{branch:ctx.current[0].branch,retained:true,source:ctx.prior.digest});
    });
  }
  function status(){
    return once('read',async ctx=>{
      const record=ctx.current.find(row=>row.type==='candidate');
      const pending=ctx.current.find(row=>row.type==='pending-tags');
      const challengeForGate=record?challenge(ctx,record,pending.manifest.payload.reconciliation.body.payload.gate):null;
      const blocked=ctx.current.at(-1)?.type==='simulation-blocked';
      const stage=ctx.current.at(-1)?.type??'unprepared';
      const commits=ctx.current.filter(row=>row.type==='commit').map(row=>({
        repository:row.repository,commit:row.commit,base:row.base,artifact:row.artifact}));
      return {goal:ctx.objective.goal,version:ctx.view.version,commits,branch:ctx.current[0]?.branch??null,
        challenge:challengeForGate,status:stage,baseline:ctx.scope.baseline,candidate:record?.id??null,tag:record?.tag??null,stage:'dev',
        promotion:blocked?'blocked':stage==='simulation-accepted'?'simulated':record?.promotion??'pending',
        published:false,rollback:record?.rollback??[],history:ctx.prior?.digest??null};
    });
  }
  // A tag is attributable only through the exact journey evidence used to seal the candidate.
  function receiptForAttempt({card,executionId,receipt}){
    return once('read',async ctx=>{
      const candidate=ctx.current.find(row=>row.type==='candidate');
      if(!candidate)return null;
      const runs=await proofs(ctx);
      if(!runs.some(row=>row.card===card&&row.execution===executionId&&row.evr===receipt))return null;
      const parts=ctx.targets.map(target=>applied(ctx,target.id));
      check(parts.length&&parts.every(item=>item?.evidence===fingerprint(runs)),'partial-composition');
      checkTags(ctx,candidate,parts);
      return {manifest:candidate.id,tag:candidate.tag,commits:candidate.commits,published:candidate.published};
    });
  }
  return Object.freeze({prepare,commit,seal,simulate,rollback,close,status,receiptForAttempt});
}
