// WCX is a Workspace adapter for the disposable DEV host. Base owns demand and facet revisions.
import {installAuthoring} from './card-authoring.mjs';
import {boardColumns} from './card-board.mjs';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {digest} from './ucs-contract.mjs';

const forge=createRequire(new URL('../../forge/app/package.json',import.meta.url));
const {require:load}=forge('tsx/cjs/api');
const store=new URL('../../forge/app/apps/api/src/plugins/card-facet-store.ts',import.meta.url);
const {readCardFacets,writeCardFacetInTransaction}=load(fileURLToPath(store),import.meta.url);
const {redactContext}=load(fileURLToPath(new URL('../../packages/orbit-core/src/adapters/execution-secret-redaction.ts',import.meta.url)),import.meta.url);
const requireThat=(ok,reason)=>{if(!ok)throw Error(reason);};
const text=value=>typeof value==='string'&&value.trim().length>0;
const shared=['objective','expected_result','acceptance_criteria'];
export const fields={
  management:[...shared,'functional_guidance','rules','limits','references','complexity','nature'],
  development:[...shared,'functional_summary','scope_impact','components','dependencies','specification',
    'interfaces','strategy','tasks','tests','risks']
};
const facets=Object.keys(fields);
const changed=(left,right)=>[...new Set([...Object.keys(left),...Object.keys(right)])]
  .filter(key=>digest([left[key]??null,Object.hasOwn(left,key)])!==digest([right[key]??null,Object.hasOwn(right,key)]));
const populated=value=>text(value)||(Array.isArray(value)&&value.length>0&&value.every(text));

function readiness(base,management,development,policy,blocked){
  const {complexity='simple',nature='task'}=management;
  const full=complexity==='complex'||nature==='engineering'||policy.technical||Boolean(management.wcx_business);
  const requirements=full?{management:shared,development:[...shared,'specification','components','tests']}:{};
  const missing=['title','description'].filter(key=>!text(base[key]));
  for(const facet of facets){
    const content=facet==='management'?management:development;
    for(const key of new Set([...(requirements[facet]??[]),...(policy[facet]??[])])){
      requireThat(fields[facet].includes(key),'invalid-board-policy');
      if(!populated(content[key]))missing.push(facet+'.'+key);
    }
  }
  if(blocked)missing.push('dependencies');
  let stage='preparation';
  if(missing.length)stage=missing.some(key=>key.startsWith('management.'))?'business':
    missing.some(key=>key.startsWith('development.'))?'specification':'intake';
  else if(full||policy.review)stage='acceptance';
  return {stage,missing,ready:stage==='preparation',complexity,nature};
}

function validate(facet,patch){
  requireThat(Object.hasOwn(fields,facet)&&patch&&Object.getPrototypeOf(patch)===Object.prototype&&
    Object.keys(patch).length>0&&Object.keys(patch).every(key=>fields[facet].includes(key)),'invalid-field');
  for(const [key,value] of Object.entries(patch)){
    requireThat(typeof value==='string'&&value.length<=12000&&!value.includes('\0'),'invalid-value');
    if(key==='complexity')requireThat(['simple','complex'].includes(value),'invalid-complexity');
    if(key==='nature')requireThat(['task','engineering','incident'].includes(value),'invalid-nature');
  }
}

async function trace(lab,id,revision){
  const history=await lab.record.history(id);
  const snapshots=new Map(),attempts=[];
  for(const {type,hash,payload} of history){
    const {card,executionId,attempt,baseline,tree,status,snapshotHash,contextHash,changed,diffComplete}=payload;
    requireThat(card.id===id&&card.version<=revision,'inconsistent-card-history');
    if(type==='cards.snapshot'){
      snapshots.set(hash,card.version);
      continue;
    }
    requireThat(snapshots.get(snapshotHash)===card.version,'unbound-card-snapshot');
    if(lab.state.revoked.has(executionId))throw Error('forbidden-evidence');
    const checkpoint=await lab.runner.read(executionId);
    const worker=await lab.continuity.read(executionId,attempt);
    const {identity,candidate,phase,acceptance}=checkpoint;
    requireThat(identity.cardId===id&&identity.revision===card.version&&identity.executionId===executionId&&
      worker.cardId===id&&worker.cardRevision===card.version&&worker.executionId===executionId&&
      worker.principal===identity.agent&&worker.policy===identity.policy&&worker.attempt===attempt&&
      worker.scope.actorId===lab.actor&&worker.scope.projectId===lab.scope.projectId&&
      identity.objective===contextHash&&phase===status&&baseline===identity.baseline,'inconsistent-card-execution');
    const {content:{detail,diff}}=await lab.record.read(hash,true);
    const context=detail.context;
    requireThat(digest(context)===contextHash&&context.card===id&&context.revision===card.version&&
      context.snapshot===snapshotHash&&context.contract===identity.contract,'inconsistent-card-context');
    // Project only the permitted evidence. Never expose capture, input text or raw logs.
    const {knowledge,authority,feature,version}=context;
    attempts.push({knowledge,authority,feature,version,changes:diff.changes,executionId,attempt,revision:card.version,status,baseline,tree,changed,diffComplete,
      snapshotHash,contextHash,receipt:hash,commit:candidate?.code??null,agent:worker.principal,
      collaborator:worker.collaborator?.id??null,policy:worker.policy,route:worker.route,sequence:checkpoint.sequence,
      validations:(acceptance??[]).map(({criterion,kind,result,evidence})=>({criterion,kind,result,evidence}))});
  }
  return {snapshots:[...snapshots].map(([hash,version])=>({hash,version})),attempts};
}

export async function installCardPerspectives(lab,policy={},library=null){
  const {pool,host,scope,listId,actor}=lab;
  requireThat(scope.environment==='dev'&&scope.runtimeId==='dev'&&actor===host.actor,'invalid-wcx-host');
  const userId=randomUUID();
  await pool.query(readFileSync(new URL('../../packages/orbit-core/sql/migrations/240_card_facets.sql',import.meta.url),'utf8'));
  await pool.query('INSERT INTO users(id) VALUES($1)',[userId]);
  const board=await boardColumns(lab,userId);
  const permit=(card,operation='read-card')=>host.authorize({operation,context:{card,board:scope.boardId},actor});
  const facetState=(db,id)=>readCardFacets({query:async(...args)=>(await db.query(...args)).rows},id);
  // Facet changes must also invalidate an approved journey, even at the same Base revision.
  lab.state.cardFacts=async(db,id)=>{
    const {management,development}=await facetState(db,id);
    if(!management.revision&&!development.revision)return {};
    const pin=digest([management.content_hash??null,development.content_hash??null]);
    return {related:pin,decisions:[pin],context:digest(['wcx',pin])};
  };
  async function transaction(id,write,action){
    const operation=write?'write-card':'read-card';
    requireThat(permit(id,operation),'card-forbidden');
    const db=await pool.connect();
    try{
      await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      const result=await action(db);
      requireThat(permit(id,operation),'card-forbidden');
      await db.query('COMMIT');
      return result;
    }catch(error){
      await db.query('ROLLBACK');
      if(error.code==='40001')throw Error('stale-card');
      throw error;
    }finally{db.release();}
  }
  async function current(db,id,write=false){
    const {rows:[base]}=await db.query(`SELECT id,title,description,list_id,completed,card_revision FROM cards
      WHERE id=$1 AND ai_project_id=$2 AND list_id=ANY($3::uuid[]) AND kind='normal' AND archived_at IS NULL
      ${write?'FOR UPDATE':''}`,[id,scope.projectId,board.allowed]);
    requireThat(base&&permit(id),'card-forbidden');
    const {management,development}=await facetState(db,id);
    const {rows:links}=await db.query(`SELECT d.kind,c.id,c.title,c.card_revision=d.captured_revision AS current
      FROM card_dependencies d LEFT JOIN cards c ON c.id=d.depends_on_card_id AND c.list_id=ANY($2::uuid[])
      AND c.ai_project_id=$3 AND c.archived_at IS NULL WHERE d.card_id=$1 ORDER BY d.depends_on_card_id`,
      [id,board.allowed,scope.projectId]);
    const visible=links.filter(link=>link.id&&permit(link.id));
    const blocked=visible.length!==links.length||visible.some(link=>!link.current&&['execution','mandatory'].includes(link.kind));
    const {wcx_review,...authored}=management.content;
    const binding=digest([scope,base.id,base.card_revision,authored,development.revision,links,blocked,policy]);
    const stamp=digest([binding,management.revision,base.list_id,base.completed]);
    const refinement=readiness(base,management.content,development.content,policy,blocked);
    if(management.content.wcx_business&&!authors?.approved({base,management})){
      refinement.stage='business';
      refinement.ready=false;
      refinement.missing.push('management.approval');
    }
    if(management.content.wcx_business&&refinement.stage==='acceptance'){
      const checks=development.content;
      if(shared.some(key=>management.content[key]!==checks[key])){
        refinement.stage='specification';
        refinement.missing.push('development.acceptance_criteria');
      }
    }
    if(refinement.stage==='acceptance'&&wcx_review===binding){
      refinement.ready=true;
      refinement.stage='preparation';
    }
    return {base,management,development,visible,stamp,refinement,binding,blocked};
  }
  lab.state.ensureReady=async(db,id)=>{
    const card=await current(db,id);
    requireThat(card.refinement.ready,'card-not-ready');
  };
  const demand=({title,description})=>{
    requireThat(text(title)&&title.length<=300&&text(description)&&description.length<=12000,'invalid-demand');
    return [title,description];
  };
  async function create(input){
    requireThat(Object.keys(input).every(k=>['title','description'].includes(k)),'invalid-field');
    const id=randomUUID();
    return transaction(id,true,async db=>{
      await db.query('INSERT INTO cards(id,title,description,ai_project_id,list_id) VALUES($1,$2,$3,$4,$5)',
        [id,...demand(input),scope.projectId,listId]);
      return id;
    });
  }
  async function apply(db,card,facet,patch,{review=false}={}){
    const id=card.base.id;
    if(facet==='move'){
      requireThat(board.columns.has(patch)&&permit(id,'move-card'),'invalid-list');
      await db.query('UPDATE cards SET list_id=$2 WHERE id=$1',[id,patch]);
    }else if(facet==='base'){
      requireThat(Object.keys(patch).every(k=>['title','description'].includes(k)),'invalid-field');
      const [title,description]=demand({...card.base,...patch});
      await db.query('UPDATE cards SET title=$2,description=$3 WHERE id=$1 AND card_revision=$4',
        [id,title,description,card.base.card_revision]);
    }else{
      if(facet==='review'){
        requireThat(card.refinement.stage==='acceptance'&&patch===true,'review-unavailable');
        facet='management';
        patch={wcx_review:card.binding};
      }else if(!review)validate(facet,patch);
      const prior=card[facet];
      const content={...prior.content,...patch};
      if(facet==='management'&&!patch.wcx_review){
        delete content.wcx_review;
        if(!review&&Object.hasOwn(prior.content,'wcx_business')){
          // An amended agreement requires renewed approval even when a simple task would otherwise be ready.
          content.wcx_business='requires-review';
        }
      }
      await writeCardFacetInTransaction(db,id,userId,facet,{expected_revision:prior.revision,content,request_key:randomUUID()},{allowReplacement:true});
    }
  }
  const authors=library?.authorRoute?await installAuthoring({lab,route:library.authorRoute,transaction,
    current,permit,apply,redact:redactContext,policy:policy.authoring}):null;
  async function edit(id,expected,facet,patch){
    return transaction(id,true,async db=>{
      const card=await current(db,id,true);
      requireThat(expected===card.stamp,'stale-card');
      await apply(db,card,facet,patch);
      return (await current(db,id)).stamp;
    });
  }

  async function versions(db,id,includeContent=false){
    const {rows}=await db.query(`SELECT 'base' AS facet,revision,created_at,content_hash,snapshot AS content,
      content_hash=encode(sha256(convert_to(snapshot::text,'UTF8')),'hex') AS intact,'base' AS origin FROM card_revisions WHERE card_id=$1
      UNION ALL SELECT facet,revision,created_at,content_hash,content,
      content_hash=encode(sha256(convert_to(content::text,'UTF8')),'hex'),origin FROM card_facet_revisions WHERE card_id=$1
      ORDER BY created_at,facet,revision`,[id]);
    const previous=new Map();
    return rows.map(({facet,revision,created_at,content,content_hash,intact,origin})=>{
      requireThat(intact,'damaged-history');
      const prior=previous.get(facet);
      previous.set(facet,content);
      const allowed=facet==='base'?['title','description']:fields[facet];
      const diff=changed(prior??{},content).filter(key=>allowed.includes(key))
        .map(key=>({key,from:prior?.[key]??null,to:content[key]??null}));
      return {facet,...(includeContent?{content}:{}),revision:Number(revision),at:created_at.toISOString(),hash:content_hash,origin,diff,
        decision:content.wcx_review??null};
    });
  }
  async function read(id){
    return transaction(id,false,async db=>{
      const {base,management,development,visible,stamp,refinement}=await current(db,id);
      const {rows:[{valid}]}=await db.query('SELECT count(*)=$2::int AS valid FROM card_revisions WHERE card_id=$1',[id,base.card_revision]);
      requireThat(valid,'incomplete-card-history');
      const history=await versions(db,id);
      const authorship=authors?await authors.history(db,id):[];
      const businessSigned=authors?.approved({base,management})??false;
      const {snapshots,attempts}=await trace(lab,id,base.card_revision);
      const last=attempts.length>0;
      let active=null,progress=null;
      if(lab.selection.members.includes(id)&&lab.selection.members.every(member=>permit(member))){
        const plan=await board.preview();
        const run=plan?.runs[id];
        if(run&&plan.stable)progress=run.state;
        if(run?.executionId&&plan.stable&&(plan.recovered.includes(id)||run.state==='failed'||run.state==='active')){
          active=attempts.find(item=>item.executionId===run.executionId&&item.revision===base.card_revision&&
            item.receipt===run.evr&&item.contextHash===run.contextHash);
          if(run.state==='active'&&run.revision===base.card_revision){
            requireThat(!lab.state.revoked.has(run.executionId),'forbidden-evidence');
            active={executionId:run.executionId,revision:run.revision,status:'active',agent:run.principal.agent};
          }
        }
      }
      requireThat(visible.every(link=>permit(link.id))&&attempts.every(item=>!lab.state.revoked.has(item.executionId)),
        'card-forbidden');
      const project=(facet,entry)=>Object.fromEntries(fields[facet].filter(key=>Object.hasOwn(entry.content,key))
        .map(key=>[key,entry.content[key]]));
      const identity=await board.identity(db,id);
      return {id,...identity,businessSigned,revision:base.card_revision,stamp,kanban:{list:base.list_id,completed:base.completed},refinement,
        business:{title:base.title,description:base.description,...project('management',management),
          links:visible.filter(item=>item.kind!=='execution')},
        development:{...project('development',development),links:visible.filter(item=>item.kind==='execution'),
          diff:active?.changes??null},
        execution:{status:active?.status??(last?'historical':'idle'),progress,current:active??null,metrics:null,console:active?.executionId??null},
        audit:{history,snapshots,attempts,authorship,release:null}};
    });
  }
  async function compare(id,{family='base',left,right,execution}={}){
    requireThat(family==='base'||Object.hasOwn(fields,family),'invalid-version-family');
    const operation='compare-card';
    requireThat(permit(id,operation),'card-forbidden');
    return transaction(id,false,async db=>{
      const {base}=await current(db,id);
      const rows=(await versions(db,id,true)).filter(item=>item.facet===family);
      requireThat(rows.length>0,'no-card-version');
      const attempts=family==='base'?(await trace(lab,id,base.card_revision)).attempts:[];
      const run=execution?attempts.find(item=>item.executionId===execution):null;
      requireThat(!execution||run,'unknown-attempt');
      const version=key=>{
        const item=rows.find(row=>String(row.revision)===String(key));
        requireThat(item,'unknown-card-version');
        const keys=family==='base'?['title','description','kind','start_date','due_date','recurrence']:fields[family];
        const content={};
        for(const field of keys){
          if(!Object.hasOwn(item.content,field)||!permit(id,'read-version-'+field))continue;
          const value=item.content[field];
          const clean=entry=>typeof entry==='string'?redactContext(entry):entry;
          if(value===null||['number','boolean','string'].includes(typeof value))content[field]=clean(value);
          else if(Array.isArray(value)&&value.every(text))content[field]=value.map(clean);
        }
        return {revision:item.revision,at:item.at,hash:item.hash,content};
      };
      const end=run?.revision??right??rows.at(-1).revision;
      const start=run?Math.max(1,end-1):left??rows.at(-2)?.revision??end;
      const before=version(start),after=version(end);
      const proofs=attempts.filter(row=>run?row===run:[before.revision,after.revision].includes(row.revision));
      for(const row of proofs){
        if(host.receiptForAttempt&&permit(id,'read-card-release')&&lab.selection.members.every(member=>permit(member))){
          row.release=await host.receiptForAttempt({card:id,executionId:row.executionId,receipt:row.receipt});
        }
        const {body}=await lab.record.read(row.snapshotHash);
        requireThat(body.payload.sourceHash===rows.find(item=>item.revision===row.revision)?.hash,'snapshot-drift');
      }
      requireThat(permit(id,operation)&&proofs.every(row=>!lab.state.revoked.has(row.executionId)),'forbidden-comparison');
      if(proofs.some(row=>row.release))requireThat(permit(id,'read-card-release')&&
        lab.selection.members.every(member=>permit(member)),'forbidden-comparison');
      return {id,family,repository:scope.repositoryId,before,after,proofs,
        choices:rows.map(({revision,at})=>({revision,at})),runs:attempts.map(({executionId,revision,attempt})=>({executionId,revision,attempt}))};
    });
  }
  return {create,edit,read,compare,authors,list:board.listing,columns:board.columns,journey:board.journey};
}
