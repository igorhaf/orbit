import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {install} from './ucs-fixture.mjs';
import {digest,envelope} from './ucs-contract.mjs';
import {exampleMetadata} from './ucs-examples.mjs';
import {cardsJson,cardsJsonDDL} from './cards-json.mjs';
import {executionCheckpoints,executionCheckpointDDL} from './execution-checkpoint.mjs';
import {agentContinuity,agentContinuityDDL} from './agent-continuity.mjs';
import {featureJourneys,featureGoalDDL} from './feature-goal.mjs';
import {git as gitAt} from './generation-baseline.mjs';

const cardsDDL=readFileSync(new URL('../../workspace/app/apps/api/sql/migrations/314_card_dependencies.sql',import.meta.url),'utf8');
const proof=label=>digest(['fixture-version-1',label]);
export async function featureLaboratory(t,{actor='reviewer'}={}){
  const fixture=await install(t);
  const {pool}=fixture;
  await pool.query("CREATE TABLE users(id uuid PRIMARY KEY)");
  for(const ddl of [cardsJsonDDL,executionCheckpointDDL,agentContinuityDDL,cardsDDL,featureGoalDDL])await pool.query(ddl);
  const projectId=randomUUID(),boardId=randomUUID(),listId=randomUUID(),repositoryId=randomUUID();
  const scope={runtimeId:'dev',environment:'dev',workspaceId:'group',projectId,repositoryId,boardId,acl:digest('acl')};
  const {boardId:board,acl,...cardScope}=scope;
  const executionScope={runtimeId:'dev',projectId,workspaceId:'group',repositoryId,actorId:actor,productId:'dev'};
  const root=mkdtempSync(join(tmpdir(),'orbit-feature-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const git=(...args)=>gitAt(root,...args);
  git('init','--initial-branch=dev','--quiet');
  writeFileSync(join(root,'flow.js'),'export const limit=1;\n');
  git('add','flow.js');git('commit','-qm','Feature baseline');
  const baseline=git('rev-parse','HEAD');
  const state={lists:[listId],reviews:new Map(),fail:new Set(),deny:new Set(),revoked:new Set(),sent:[],writable:true,checks:new Set(),
    history:new Map(),metadata:new Map(),setup:new Map(),allAgents:[],
    before:null,allow:true,manifestBudget:30000};
  const keyAgents={agent:'lead',instance:'selected',definition:proof('definition'),policy:proof('policy'),
    objective:proof('feature objective'),components:proof('PSR'),git:proof(['worktree',baseline]),
    contracts:proof('contract'),rules:proof('gates'),impact:proof('DA'),recovery:proof('recovery'),
    validation:proof('validation'),configuration:proof('configuration'),budget:3,collaborators:['reviewer-two']};
  const metadata=exampleMetadata({visibility:{actors:[actor],products:['dev'],consumers:['OKE','CC']}});
  const allowed=()=>state.allow;
  const runner=executionCheckpoints({pool,scope:executionScope,authorize:allowed,verifyEvidence:entry=>state.checks.has(digest(entry))});
  const continuity=agentContinuity({pool,scope:executionScope,namespace:'engineering',enabled:true,authorize:allowed,
    selectPrincipal:({identity})=>state.agents?state.agents.principal(identity):({agentId:identity.agent,documentHash:keyAgents.definition,policyHash:identity.policy,
      strategy:'pinned',attempts:[{strategy:'pinned',outcome:'accepted'}]}),
    readInstance:({key})=>state.agents?state.agents.instance(key):({key,enabled:true,frozen:true}),
    selectCollaborator:({id})=>({id,hash:digest(id)})});
  const record=cardsJson({pool,scope:cardScope,root,enabled:true,authorize:allowed});
  const ids=Object.fromEntries(['A','B','C','D','E','N'].map(key=>[key,randomUUID()]));
  const label=id=>Object.entries(ids).find(([,value])=>value===id)[0];
  const titles={A:'A · Exigir confirmação de orçamento',B:'B · Mostrar a confirmação ao salvar',
    C:'C · Preservar permissão de edição',D:'D · Registrar o resultado da confirmação',
    E:'E · Atualizar relatório externo',N:'N · Revisar estilos de impressão'};
  const roles={A:'api',B:'web',C:'access',D:'tests',E:'report',N:'print'};
  const group={A:'confirmation',B:'confirmation',C:'confirmation',D:'confirmation',E:'report',N:'print'};
  for(const [letter,id] of Object.entries(ids)){
    await pool.query('INSERT INTO cards(id,title,description,ai_project_id,list_id) VALUES ($1,$2,$3,$4,$5)',
      [id,titles[letter],'Acceptance criterion '+letter,projectId,listId]);
    await pool.query('INSERT INTO card_dependency_sets(card_id,revision) VALUES($1,1)',[id]);
  }
  async function link(child,parent,kind='mandatory'){
    await pool.query('INSERT INTO card_dependencies(card_id,depends_on_card_id,kind,captured_revision) '+
      'SELECT $1,id,$3,card_revision FROM cards WHERE id=$2',[ids[child],ids[parent],kind]);
  }
  await link('A','C');await link('B','A','execution');await link('D','B');await link('E','A','informative');
  const selection={feature:'confirmation',primary:ids.A,members:[ids.B,ids.A,ids.D,ids.C]};
  const readCard=async({db,card})=>{
    const {rows:[current]}=await db.query('SELECT title,description,list_id,ai_project_id FROM cards WHERE id=$1',[card.id]);
    const name=label(card.id);
    const meaning=digest([current.title,current.description]);
    const value={board:state.lists.includes(current.list_id)?boardId:null,project:current.ai_project_id,repository:repositoryId,acl,area:roles[name],
      feature:group[name],meaning,related:digest('rules'),validity:digest('evidence-policy'),decisions:[digest('decision')],
      paths:['src/'+roles[name]+'.mjs'],context:digest(['approved-context',meaning]),criteria:[{key:'c1',required:true,ref:digest([name,meaning])}]};
    const facts=state.cardFacts?await state.cardFacts(db,card.id):{};
    return {...value,...state.metadata.get(card.id),...facts};
  };
  async function processAttempt({identity,run,dispatch,grant}){
    let snapshot=await runner.read(identity.executionId);
    const id=identity.executionId;
    const next=async(phase,options={})=>{
      snapshot=await runner.transition(id,snapshot.sequence,identity.agent,phase,{receipt:digest([id,phase]),...options});
    };
    if(snapshot.phase==='registered'){
      snapshot=await runner.lease(id,snapshot.sequence,identity.agent,60000);
      for(const phase of ['preparing','context-resolved','routed','queued','running'])await next(phase);
      const agent=await continuity.capture({executionId:id,sequence:snapshot.sequence,instanceKey:state.agents?.instanceKey??keyAgents.instance,
        route:{provider:'deterministic',model:'contract-test',effort:'low'}});
      state.allAgents.push(agent.principal);
      if(state.agents)await state.agents.verifyDecision({identity,agent});
    }
    await grant();
    const product=await dispatch({executionId:id,receipt:digest(snapshot)});
    if(!product.passed){await next('failed');return;}
    const candidate={artifact:digest(product),composition:digest(['composition',product.tree]),
      code:product.commit,diff:digest([identity.baseline,product.tree])};
    await next('validating',{candidate});
    const entries=identity.criteria.flatMap(criterion=>['implementation','functional','compatibility'].map(kind=>({
      criterion,kind,contract:identity.contract,...candidate,result:'pass',test:digest([kind,criterion,product.commit]),
      evidence:digest([id,product.observation,kind,criterion])
    })));
    for(const entry of entries)state.checks.add(digest(entry));
    await next('reconciling',{entries});
    const receipt=digest([id,'completed']);
    state.checks.add(digest({kind:'effective-state',receipt,candidate}));
    await next('completed');
  }
  async function runLocal({beforeEffect,run,packet,manifest}){
    if(state.before)await state.before(run);
    await beforeEffect();
    if(state.history.has(run.executionId))return state.history.get(run.executionId);
    const teamProofs=state.agents?await state.agents.serialReviews({run,packet,manifest}):[];
    if(teamProofs.length)state.reviews.set(run.executionId,teamProofs);
    const card=label(run.card);
    const checks=[packet.includes(titles[card]),packet.includes(manifest.contract)||packet.includes('c1'),
      manifest.feature!=null,manifest.card===run.card];
    state.sent.push({card,revision:run.revision,attempt:run.attempt,dispatch:run.executionId,
      dependencies:manifest.selector.map(parent=>parent.id),packet:digest(packet)});
    const changed='evidence-'+card+'.txt';
    writeFileSync(join(root,changed),JSON.stringify({execution:run.executionId,checks,revision:run.revision,...(teamProofs.length?{teamProofs}:{})})+'\n');
    git('add',changed);
    git('commit','-qm','DEV evidence '+card);
    const result={tree:git('rev-parse','HEAD^{tree}'),commit:git('rev-parse','HEAD'),
      passed:checks.every(Boolean)&&!state.fail.has(run.card),observation:digest([checks,teamProofs])};
    state.history.set(run.executionId,result);
    return result;
  }
  const config={pool,actor,scope,
    ensureReady:(db,id)=>state.ensureReady?.(db,id),
    authorize:({operation,context})=>state.allow&&(!context.card||!state.deny.has(context.card))&&
      (state.writable||['preview','history','read-card','list','compare-card','read-card-release'].includes(operation)||operation.startsWith('read-version-')),
    loadCard:readCard,resolveScope:context=>state.agents?state.agents.scope(context,keyAgents):keyAgents,
    verify:async({kind,value})=>{
      if(kind==='drained')return value.receipt===digest(['drained',value.run.executionId])&&!state.history.has(value.run.executionId);
      const item=value.result??value;
      if(state.revoked.has(item.executionId))return false;
      const checkpoint=await runner.read(item.executionId);
      const {body}=await record.read(item.evr);
      return checkpoint.phase===(kind==='failed'?'failed':'completed')&&
        body.payload.status===checkpoint.phase&&body.payload.contextHash===item.contextHash&&
        checkpoint.identity.contract===item.contract&&item.evr===body.hash&&digest(checkpoint)===item.esv;
    },
    resolveContext:async({run,source,selector,governance})=>{
      const {rows:[card]}=await pool.query('SELECT title,description FROM cards WHERE id=$1',[run.card]);
      const existing=state.setup.get(run.executionId);
      if(digest([card.title,card.description])!==source.semantic)throw Error('changed-source');
      const knowledge=envelope(exampleMetadata({id:'contract-1',scope:cardScope,visibility:metadata.visibility}),
        'rule',{statement:'Preserve authenticated membership.',mandatory:true});
      const accepted=await state.reviewedContract?.(run.card,source.related);
      const references=[knowledge];
      if(accepted)references.push(envelope({...exampleMetadata({scope:cardScope,visibility:metadata.visibility}),id:'approved-demand',version:run.revision,
        dependencies:[{id:knowledge.id,version:knowledge.version,hash:knowledge.hash}]},
        'evidence',{criterion:'wcx-approved',essential:true,summary:accepted.body,
          blob:{hash:digest(accepted.body),key:'wcx-'+accepted.pin,bytes:Buffer.byteLength(accepted.body)}}));
      const answer={record,metadata,checkpoint:runner,continuity,tree:()=>state.history.get(run.executionId).tree,
        content:{...card,criteria:source.criteria},definition:governance.definition,
        baseline:existing??git('rev-parse','HEAD'),worktree:governance.git,
        compiler:{actorId:actor,product:scope.runtimeId,at:run.at??'2026-12-25T12:00:00.000Z',
          maxBytes:state.manifestBudget,aclVersion:'v1',authorize:()=>state.allow},
        knowledge:references,knowledgeReceipt:accepted?digest(references):digest(knowledge),actionReceipt:digest([source,run.session]),
        contextReceipt:source.context,process:processAttempt,execute:runLocal};
      state.setup.set(run.executionId,answer.baseline);
      return answer;
    }};
  async function listCards(){
    if(!config.authorize({operation:'list',context:{board:boardId}}))throw Error('feature-forbidden');
    const result=await pool.query('SELECT id,title,card_revision FROM cards WHERE list_id=ANY($1::uuid[]) AND ai_project_id=$2 AND archived_at IS NULL ORDER BY title',[state.lists,projectId]);
    return result.rows.filter(row=>config.authorize({operation:'read-card',context:{card:row.id}}));
  }
  const service=featureJourneys(config);
  const request=plan=>({...plan.selection,expected:plan.expected,proposal:plan.proposal,approvals:plan.reviews,
    group:true,scopeAccepted:true});
  const approve=async(input=selection)=>service.approve(request(await service.preview(input)));
  const next=async state=>{
    const preview=await service.preview(selection);
    const card=preview.order.find(id=>preview.runs[id]?.state!=='verified');
    return service.execute({feature:selection.feature,version:state.version,expected:state.rev,card});
  };
  return {service,listCards,listId,actor,pool,fixture,continuity,scope,ids,selection,state,host:config,approval:request,approve,next,link,label,titles,runner,record};
}
