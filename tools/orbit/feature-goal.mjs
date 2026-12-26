import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {canonical,digest} from './ucs-contract.mjs';
import {preparePlan,selection,compileFeature,equal,check,ticket,pin} from './feature-plan.mjs';

export const featureGoalDDL=readFileSync(new URL('./feature-goal.sql',import.meta.url),'utf8');
const idPattern=/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,93}$/;
const gitObject=value=>typeof value==='string'&&/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(value);
const newest=state=>Object.values(state.runs).find(run=>run.state==='active');
const effectKinds=['implementation','functional','compatibility'];

export function featureJourneys({pool,scope,actor,authorize,loadCard,resolveScope,resolveContext,verify,ensureReady,clock=Date.now}){
  scope=structuredClone(scope);
  check(scope.environment==='dev'&&['projectId','runtimeId','workspaceId','repositoryId','boardId','acl'].every(k=>
    typeof scope[k]==='string'&&scope[k].length)&&pin(scope.acl)&&idPattern.test(actor)&&
    [authorize,loadCard,resolveScope,resolveContext,verify].every(fn=>typeof fn==='function'),'invalid-feature-host');
  const {boardId,acl,...cardScope}=scope;
  const binding={runtimeId:scope.runtimeId,projectId:scope.projectId,workspaceId:scope.workspaceId,repositoryId:scope.repositoryId,
    productId:scope.runtimeId,actorId:actor};
  const encoded=canonical(scope);
  const permit=(operation,context)=>authorize({operation,actor,scope:structuredClone(scope),
    context:structuredClone(context)})===true;
  const approve=(op,value)=>check(permit(op,value),'feature-forbidden');
  const evidence=async(kind,value)=>check(await verify({kind,actor,scope:structuredClone(scope),
    value:structuredClone(value)})===true,'unverified-feature-proof');
  const lockKey=digest(['feature-goal',scope.projectId,scope.workspaceId,scope.repositoryId,scope.runtimeId]);
  async function serial(operation,subject,call){
    approve(operation,{subject});
    const db=await pool.connect();
    try{
      await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
      await db.query("SET LOCAL lock_timeout='1750ms'");
      await db.query("SET LOCAL statement_timeout='5000ms'");
      // This lock makes overlapping groups and stale client approvals visible.
      // Card/link writers also participate in PostgreSQL's serialization rules.
      const {rows:[lock]}=await db.query('SELECT pg_try_advisory_xact_lock(hashtextextended($1,24)) AS granted',[lockKey]);
      check(lock.granted,'concurrent-goal');
      const result=await call(db);
      approve(operation,{subject});
      await db.query('COMMIT');
      return structuredClone(result);
    }catch(error){
      await db.query('ROLLBACK').catch(()=>{});
      if(['40001','40P01','55P03','23505'].includes(error.code))throw Error('concurrent-goal');
      throw error;
    }finally{db.release();}
  }
  async function head(db,feature,revision=null){
    check(ticket(feature)&&(!revision||Number.isInteger(revision)&&revision>0),'invalid-feature');
    const {rows:[row]}=await db.query(`SELECT v.*,g.id FROM orbit_ucs.feature_goal g JOIN orbit_ucs.feature_version v
      ON v.goal=g.id WHERE g.scope=$1 AND g.feature=$2 AND ($3::int IS NULL OR v.version=$3)
      ORDER BY v.version DESC LIMIT 1`,[encoded,feature,revision]);
    if(!row)return null;
    const {manifest,proposal}=row;
    check(manifest.feature===feature&&equal(manifest.scope,scope)&&row.id===manifest.goal&&
      digest(manifest)===proposal,'corrupt-feature');
    for(const card of manifest.watched)check(permit('read-card',{card}),'inaccessible-linked-card');
    const {rows:events}=await db.query(`SELECT * FROM orbit_ucs.feature_progress WHERE goal=$1 AND version=$2
      ORDER BY seq LIMIT 1025`,[row.id,row.version]);
    check(events.length&&events.length<=1024,'invalid-feature-history');
    let parent=proposal;
    for(const event of events){
      check(event.body.parent===parent&&event.fingerprint===digest([row.id,row.version,event.seq,event.actor,event.body]),
        'corrupt-feature-history');
      parent=event.fingerprint;
    }
    return {row,manifest,events,rev:parent,latest:events.at(-1).body,version:row.version};
  }
  async function append(db,goal,version,previous,kind,runs,extra={}){
    const seq=(previous?.events.length??0)+1;
    check(seq<=1024,'feature-history-limit');
    const parent=previous?.rev??extra.proposal;
    const state=newest({runs})?'running':Object.values(runs).some(run=>run.state==='failed')?'incomplete':
      Object.values(runs).every(run=>run.state==='verified')?'verified':'ready';
    const body={parent,kind,at:clock(),state,runs,...extra};
    const rev=digest([goal,version,seq,actor,body]);
    await db.query('INSERT INTO orbit_ucs.feature_progress(goal,version,seq,actor,body,fingerprint) VALUES($1,$2,$3,$4,$5,$6)',
      [goal,version,seq,actor,canonical(body),rev]);
    return {goal,version,rev,state,kind,runs};
  }
  async function acceptable(run,context){
    return run?.state==='verified'&&run.content===context.content&&run.contract===context.contract&&
      await verify({kind:'reuse',actor,scope:structuredClone(scope),value:structuredClone(run)})===true;
  }
  async function preview(db,input){
    const spec=selection(input);
    const previous=await head(db,spec.feature);
    const plan=await preparePlan({db,scope,actor,input:spec,prior:previous?.manifest,loadCard,permit,resolveScope});
    const stable=previous?.manifest.binding===plan.hash;
    const reviews=plan.requests.filter(row=>row.mode==='human');
    for(const row of plan.requests){
      const review={...row,proposal:plan.hash};
      await db.query(`INSERT INTO orbit_ucs.feature_review(scope,request,subject,revision,review)
        VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,[encoded,digest([plan.hash,row.id]),row.card,row.version,canonical(review)]);
    }
    const expected=previous?.rev??null;
    const token=digest([scope,actor,plan.hash,expected,plan.requests]);
    const recovered={};
    for(const id of spec.members){
      const prior=previous?.latest.runs[id];
      if(await acceptable(prior,plan.manifest.contexts[id]))recovered[id]=prior;
    }
    for(const id of plan.manifest.order)if(plan.manifest.contexts[id].needs.some(parent=>!recovered[parent]))delete recovered[id];
    const status=!previous?'draft':!stable?'needs-review':spec.members.some(id=>previous.latest.runs[id]?.state==='verified'&&!recovered[id])?'stale-proof':previous.latest.state;
    const decision={goal:previous?.row.id??null,selection:spec,version:previous?.version??0,expected,proposal:token,
      stable:Boolean(stable),status,reviews:reviews.map(item=>item.id),requests:plan.requests,changes:plan.impact,
      order:plan.manifest.order,links:plan.manifest.links,cards:plan.cards,summary:plan.hash,governance:plan.manifest.governance,
      recovered:Object.keys(recovered),runs:previous?.latest.runs??{}};
    return {plan,previous,decision,recovered};
  }
  async function approvePlan(db,input){
    const {plan,previous,decision:view,recovered}=await preview(db,input);
    check(input.proposal===view.proposal&&input.expected===view.expected,'changed-since-preview');
    if(view.stable&&view.status!=='stale-proof')return {...view,replayed:true};
    check(!previous||!newest(previous.latest),'execution-in-flight');
    check(Array.isArray(input.approvals)&&equal([...input.approvals].sort(),view.reviews.slice().sort())&&
      input.group===true&&input.scopeAccepted===true,'outstanding-context-review');
    approve('bind-selection',view.selection);
    if(ensureReady)for(const card of view.selection.members)await ensureReady(db,card);
    for(const request of view.requests)if(request.mode==='human')approve('semantic-review',request);
    const id=previous?.row.id??randomUUID(),version=view.version+1;
    if(!previous)await db.query('INSERT INTO orbit_ucs.feature_goal VALUES($1,$2,$3)',[encoded,view.selection.feature,id]);
    for(const card of view.selection.members.filter(card=>!previous?.manifest.members.includes(card))){
      await db.query('INSERT INTO orbit_ucs.feature_member VALUES($1,$2)',[id,card]);
    }
    const manifest={...plan.manifest,goal:id,binding:plan.hash,revision:version,
      grants:[...input.approvals].sort(),proof:view.proposal,reviewedBy:digest(actor)};
    const proposal=digest(manifest);
    await db.query('INSERT INTO orbit_ucs.feature_version(goal,version,proposal,manifest,reviewer) VALUES($1,$2,$3,$4,$5)',
      [id,version,proposal,canonical(manifest),actor]);
    const runs={};
    for(const card of manifest.order){
      runs[card]=recovered[card]?{...recovered[card],reusedFrom:previous.version}:
        {state:'pending',attempt:0,content:manifest.contexts[card].content,contract:manifest.contexts[card].contract};
    }
    return append(db,id,version,null,'approved',runs,{proposal,approvals:manifest.grants,
      previous:previous?.rev??null,proof:view.proposal});
  }
  async function admitted(db,request,operation){
    const current=await head(db,request.feature);
    check(current&&request.expected===current.rev&&request.version===current.version,'stale-feature');
    const {manifest,latest}=current;
    const plan=await preparePlan({db,scope,actor,input:manifest,prior:manifest,loadCard,permit,resolveScope});
    check(plan.hash===manifest.binding,'context-refresh-required');
    approve(operation,{selection:plan.selected,revision:current.version});
    for(const [id,run] of Object.entries(latest.runs))if(run.state==='verified'){
      check(await acceptable(run,manifest.contexts[id]),'stale-evidence');
    }
    return {current,plan};
  }
  async function reserve(input){
    return serial('dispatch',input.feature,async db=>{
      const {current}=await admitted(db,input,'dispatch');
      const {manifest,latest,version}=current;
      if(ensureReady)await ensureReady(db,input.card);
      const active=newest(latest);
      if(active){
        check(active.card===input.card&&active.actor===actor&&input.resume===active.executionId,'sequential-execution');
        return {goal:current.row.id,version,rev:current.rev,run:active,replayed:true};
      }
      const card=manifest.order.find(id=>latest.runs[id].state!=='verified');
      check(card&&card===input.card&&manifest.contexts[card].needs.every(id=>latest.runs[id].state==='verified'),'step-not-ready');
      const row=manifest.pins.find(row=>row.id===card);
      const governance=manifest.governance;
      const attempt=latest.runs[card].attempt+1;
      check(attempt<=governance.budget+1,'intervention-required');
      const principal={executionId:randomUUID(),cardId:card,cardRevision:row.revision,actorId:actor,
        runtimeId:scope.runtimeId,projectId:scope.projectId,workspaceId:scope.workspaceId,queue:'card_runs',
        runId:current.row.id,executor:governance.agent,executionType:'engineering'};
      const run={...latest.runs[card],executionId:principal.executionId,principal,actor,card,attempt,state:'active',
        revision:row.revision,version,session:digest([current.rev,principal,governance]),workspace:governance.git};
      const result=await append(db,current.row.id,version,current,'dispatch',{...latest.runs,[card]:run});
      return {goal:result.goal,version,rev:result.rev,run};
    });
  }
  function activity({feature,version=null}){
    return serial('history',feature,async db=>{
      const prior=await head(db,feature,version);
      check(prior,'missing-feature');
      return {manifest:prior.manifest,receipts:prior.events.map(row=>({seq:row.seq,op:row.body.kind,state:row.body.state,
        at:row.body.at,actor:digest(row.actor),hash:row.fingerprint,body:row.body}))};
    });
  }
  async function settle(input,run,result){
    return serial('checkpoint',input.feature,async db=>{
      const {current}=await admitted(db,input,'checkpoint');
      const running=newest(current.latest);
      check(running&&equal(run,running)&&result.executionId===run.executionId&&result.card===run.card&&
        result.contract===run.contract&&result.content===run.content&&result.attempt===run.attempt,'unbound-attempt');
      check(result.state==='failed'||result.state==='verified','missing-verdict');
      await evidence(result.state==='verified'?'accepted':'failed',{goal:current.row.id,version:current.version,result});
      const runs={...current.latest.runs,[run.card]:result};
      return append(db,current.row.id,current.version,current,'checkpoint',runs,
        {source:input.expected,execution:run.executionId,card:run.card});
    });
  }
  async function obsolete(input){
    return serial('interrupt',input.feature,async db=>{
      const current=await head(db,input.feature);
      check(current&&input.expected===current.rev,'stale-feature');
      const run=newest(current.latest);
      check(run&&permit('intervene',{run}),'no-active-run');
      await evidence('drained',{run,receipt:input.receipt});
      check(pin(input.receipt),'unconfirmed-drain');
      return append(db,current.row.id,current.version,current,'intervention',
        {...current.latest.runs,[run.card]:{...run,state:'failed',reason:'revoked-context',withdrawal:input.receipt}});
    });
  }
  async function dispatch(input){
    const {goal,version,rev,run}=await reserve(input);
    const slot={feature:input.feature,expected:rev,version};
    const context=await serial('prepare',input.feature,async db=>{
      const {current}=await admitted(db,slot,'prepare');
      check(equal(newest(current.latest),run),'stale-dispatch');
      return current.manifest;
    });
    const demand=context.pins.find(row=>row.id===run.card);
    const grant=await resolveContext({run:structuredClone(run),scope:structuredClone(scope),source:structuredClone(demand),
      selector:structuredClone(context.contexts[run.card].refs),governance:structuredClone(context.governance)});
    check(grant&&pin(grant.knowledgeReceipt)&&pin(grant.actionReceipt)&&grant.contextReceipt===demand.context&&
      grant.definition===context.governance.definition&&grant.worktree===context.governance.git&&gitObject(grant.baseline)&&
      grant.checkpoint&&grant.record&&grant.continuity&&grant.execute&&grant.process&&
      digest(grant.content.title)===demand.titleHash,'incomplete-dispatch');
    const packet=compileFeature({manifest:context,card:run.card,identity:run.principal,visibility:grant.metadata.visibility,
      metadata:{envelope:grant.metadata,content:grant.content},host:grant.compiler,knowledge:grant.knowledge});
    const snapshot=await grant.record.snapshot({card:{id:run.card,version:run.revision},metadata:grant.metadata});
    const detail={manifest:packet.manifest,feature:goal,version,session:run.session,card:run.card,
      revision:run.revision,contract:run.contract,selector:packet.selector,knowledge:grant.knowledgeReceipt,
      context:grant.contextReceipt,authority:grant.actionReceipt,snapshot:snapshot.body.hash};
    const contextHash=digest(detail);
    const identity={executionId:run.executionId,cardId:run.card,revision:run.revision,baseline:grant.baseline,
      worktree:grant.worktree,contract:run.contract,objective:contextHash,
      criteria:demand.criteria.filter(rule=>rule.required).map(rule=>rule.key),policy:context.governance.policy,
      agent:context.governance.agent,budget:context.governance.budget};
    const current=async (operation='run')=>serial(operation,input.feature,async db=>{
      const {current}=await admitted(db,slot,operation);
      check(equal(newest(current.latest),run),'stale-dispatch');
      return current.rev;
    });
    const {budget,...contractIdentity}=identity;
    let state;
    try{state=await grant.checkpoint.read(run.executionId);}
    catch(error){
      if(!/^Unknown execution$/.test(error.message))throw error;
      state=await grant.checkpoint.register(identity);
    }
    check(equal(state.identity,contractIdentity)&&equal(state.scope,binding)&&state.budget===budget,'different-execution-contract');
    if(!['completed','failed'].includes(state.phase)){
      const send=async job=>{
        await current('run');
        return grant.execute({job,identity:structuredClone(identity),packet:packet.packet,manifest:structuredClone(detail),
          run:structuredClone(run),beforeEffect:()=>current('effect')});
      };
      await grant.process({identity:structuredClone(identity),run:structuredClone(run),dispatch:send,
        grant:()=>current('invoke'),snapshot:snapshot.body.hash,agent:context.governance.agent,
        collaborators:structuredClone(context.governance.collaborators)});
      state=await grant.checkpoint.read(run.executionId);
    }
    check(['completed','failed'].includes(state.phase)&&equal(state.identity,contractIdentity)&&equal(state.scope,binding)&&state.budget===budget&&
      Object.values(state.effects).every(effect=>effect.status==='confirmed'),'unconfirmed-execution');
    const worker=await grant.continuity.read(run.executionId,state.attempt);
    check(worker.principal===identity.agent&&worker.definition===context.governance.definition&&
      worker.instance===context.governance.instance&&worker.cardId===run.card&&worker.cardRevision===run.revision&&
      worker.policy===context.governance.policy&&equal(worker.scope,binding)&&
      (!worker.collaborator||context.governance.collaborators.includes(worker.collaborator.id)),'wrong-agent');
    const artifact=await grant.record.execution({card:{id:run.card,version:run.revision},executionId:run.executionId,
      attempt:state.attempt,baseline:grant.baseline,tree:await grant.tree(state),status:state.phase==='completed'?'completed':'failed',
      snapshotHash:snapshot.body.hash,contextHash,detail:{context:detail},ndjson:'',metadata:grant.metadata});
    const passed=state.phase==='completed';
    if(passed){
      check(state.acceptance?.length===identity.criteria.length*effectKinds.length&&
        identity.criteria.every(key=>effectKinds.every(kind=>state.acceptance.some(row=>row.criterion===key&&row.kind===kind&&
          row.result==='pass'&&row.contract===run.contract))),'incomplete-coverage');
    }
    const verdict={...run,state:passed?'verified':'failed',contextHash,manifest:packet.hash,
      snapshot:snapshot.body.hash,evr:artifact.body.hash,agentReceipt:digest(worker),esv:digest(state),
      candidate:state.candidate&&digest(state.candidate),proofs:state.acceptance?.map(entry=>({
        card:run.card,criterion:entry.criterion,kind:entry.kind,evidence:entry.evidence,contract:entry.contract}))??[],
      origin:context.contexts[run.card].refs,gate:state.receipts[state.phase]};
    return settle(slot,run,verdict);
  }
  return Object.freeze({
    preview:input=>serial('preview',input.feature,async db=>(await preview(db,input)).decision),
    approve:input=>serial('approve',input.feature,db=>approvePlan(db,input)),
    execute:dispatch,history:activity,intervene:obsolete
  });
}
