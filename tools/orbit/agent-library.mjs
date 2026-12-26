import {readFileSync} from 'node:fs';
import {digest,canonical} from './ucs-contract.mjs';
import {check,equal,ticket,pin} from './feature-plan.mjs';
import {registeredAgents,resolveRole,roleIndex} from './agent-library-host.mjs';

export const libraryDDL=readFileSync(new URL('./agent-library.sql',import.meta.url),'utf8');
const sorted=items=>[...new Set(items)].sort();
const names=values=>Array.isArray(values)&&values.length<=16&&values.every(ticket)&&new Set(values).size===values.length;
const filterText=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
const validLabel=value=>typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=80&&!/[<>\x00-\x1f]/.test(value);
const uniqueInput=(obj,keys)=>obj&&Object.keys(obj).every(key=>keys.includes(key));
const kindFor=role=>role==='developer'||role==='forge-reconciler'||role==='workspace-orchestrator'?'implementation':'review';
const consultant='orbita-ux';

export function engineeringLibrary({pool,owner,scope,actor,authorize,entry,workflow,roster=registeredAgents,instances,route}){
  check(scope.environment==='dev'&&scope.projectId&&scope.boardId&&owner&&actor&&
    [authorize,entry,workflow,instances,route].every(fn=>typeof fn==='function'),'invalid-library');
  const host=structuredClone(scope);
  const key=digest([host,owner,'engineering']);
  const requireAccess=(action,context={})=>check(authorize({actor,scope:structuredClone(host),action,
    context:structuredClone(context)})===true,'agent-forbidden');
  async function transact(operation,fn,existing){
    requireAccess(operation);
    if(existing)return fn(existing);
    const db=await pool.connect();
    try{
      await db.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
      await db.query("SET LOCAL lock_timeout='1200ms'");
      if(operation!=='read'){
        const {rows:[lock]}=await db.query('SELECT pg_try_advisory_xact_lock(hashtextextended($1,26)) AS granted',[key]);
        check(lock.granted,'registry-busy');
      }
      const result=await fn(db);
      requireAccess(operation);
      await db.query('COMMIT');
      return structuredClone(result);
    }catch(error){
      await db.query('ROLLBACK').catch(()=>{});
      if(['40001','23505','55P03','40P01'].includes(error.code))throw Error('stale-profile');
      throw error;
    }finally{db.release();}
  }
  async function audit(db,kind,subject,data){
    const receipt={...subject,data,scope:key,kind,by:digest(actor)};
    const hash=digest(receipt);
    await db.query(`INSERT INTO orbit_ucs.agent_activity(scope,actor,kind,agent,feature,receipt,proof)
      VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING`,[key,actor,kind,subject.agent??null,
        subject.feature??null,canonical(receipt),hash]);
    return hash;
  }
  async function library(db){
    const {documents,project}=await roster(host);
    check(project.id===host.projectId,'project-mismatch');
    const policy=await entry({scope:structuredClone(host),actor,db});
    check(names(policy.allowed)&&Array.isArray(policy.tools)&&ticket(policy.modelProfile)&&
      Number.isSafeInteger(policy.limit)&&policy.limit>=1&&policy.limit<=8&&pin(policy.revision),'invalid-agent-policy');
    const {rows}=await db.query(`SELECT DISTINCT ON (agent) * FROM orbit_ucs.engineering_profile
      WHERE scope=$1 ORDER BY agent,revision DESC`,[key]);
    const latest=new Map(rows.map(item=>[item.agent,item]));
    const catalog=new Map();
    for(const [id,doc] of documents){
      if(!Object.hasOwn(roleIndex,id)||!policy.allowed.includes(id))continue;
      if(!authorize({actor,scope:host,action:'inspect',context:{id}}))continue;
      const profile=doc.agentProfile;
      const version=latest.get(id);
      const details=version?.data;
      const instance=version?await instances({db,owner,key:version.instance,namespace:'engineering'}):null;
      if(version)check(digest(details)===version.hash&&details.id===id&&details.revision===version.revision&&
        details.document===version.document_hash&&version.instance===details.instance&&version.enabled===details.enabled,
        'invalid-profile-history');
      const fresh=version?.document_hash===doc.hash;
      const online=fresh&&version.enabled&&instance?.enabled===true&&instance.key===version.instance&&
        instance.document===doc.hash&&instance.id===id&&pin(instance.pin);
      catalog.set(id,{id,doc,version,details,online:Boolean(online),instance:online?instance:null,
        profile,label:details?.label??doc.name,role:roleIndex[id][0],tags:sorted([...roleIndex[id],...(details?.tags??[])]),
        status:!version?'available':!fresh?'outdated':!version.enabled?'inactive':online?'ready':'offline'});
    }
    return {catalog,project,policy};
  }
  async function browse({query='',tag='',status=''}={}){
    return transact('read',async db=>{
      check([query,tag,status].every(text=>typeof text==='string'&&text.length<=96),'invalid-filter');
      const {catalog,policy}=await library(db);
      const {rows:history}=await db.query(`SELECT agent,revision,hash,data->>'label' AS label,enabled,
        document_hash FROM orbit_ucs.engineering_profile WHERE scope=$1 ORDER BY revision DESC`,[key]);
      const {rows:usage}=await db.query(`SELECT agent,count(*)::integer AS total FROM orbit_ucs.agent_activity
        WHERE scope=$1 AND kind='observed' GROUP BY agent`,[key]);
      const list=[];
      for(const row of catalog.values()){
        const {id,label,role,tags,profile,doc,version,details}=row;
        const searchable=filterText([id,label,role,profile.responsibility,...tags,...profile.capabilities,...profile.competencies].join(' '));
        if(!searchable.includes(filterText(query.trim()))||tag&&!tags.some(value=>filterText(value)===filterText(tag))||
          status&&status!==row.status)continue;
        list.push({id,label,role,tags,status:row.status,revision:version?.revision??0,document:doc.hash,
          source:'.orbit/agents/'+id+'.md',details:profile.responsibility,inputs:doc.metadata.knowledge??[],
          outputs:profile.validationCriteria,permissions:profile.permissions,skills:doc.metadata.skills??[],
          capabilities:profile.capabilities,area:kindFor(id),issue:details?.note??'',customTags:details?.tags??[],
          eligible:row.online&&authorize({action:'select-agent',actor,scope:host,context:{id}})===true&&
            (kindFor(id)==='implementation'?['filesystem.read','filesystem.write','process.execute']:['filesystem.read'])
              .every(name=>policy.tools.includes(name)&&profile.permissions.includes(name)),
          authorized:policy.tools.filter(name=>profile.permissions.includes(name)),scope:host.environment,
          history:history.filter(record=>record.agent===id),observed:usage.find(entry=>entry.agent===id)?.total??0});
      }
      return list;
    });
  }
  function publish(input){
    return transact('manage',async db=>{
      check(uniqueInput(input,['id','label','tags','enabled','expected','document','note'])&&ticket(input.id)&&
        validLabel(input.label)&&names(input.tags)&&input.tags.length<=8&&typeof input.enabled==='boolean'&&
        Number.isSafeInteger(input.expected)&&validLabel(input.note),'invalid-profile-change');
      const {catalog}=await library(db);
      const row=catalog.get(input.id);
      check(row&&row.doc.hash===input.document,'unregistered-document');
      const prior=row.version;
      check(input.expected===(prior?.revision??0),'stale-profile');
      const action=!prior?'register':input.enabled!==prior.enabled?input.enabled?'activate':'deactivate':'edit';
      requireAccess(action,{id:row.id,document:input.document});
      const instance=await instances({db,owner,namespace:'engineering',id:input.id});
      check(instance?.id===input.id&&instance?.document===row.doc.hash&&ticket(instance.key)&&pin(instance.pin)&&
        (!input.enabled||instance.enabled),'no-reviewed-instance');
      const revision=input.expected+1;
      const data={id:row.id,document:row.doc.hash,revision,label:input.label,tags:sorted(input.tags),
        enabled:input.enabled,instance:instance.key,previous:prior?.hash??null,note:input.note,by:digest(actor)};
      const hash=digest(data);
      await db.query('INSERT INTO orbit_ucs.engineering_profile VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [key,row.id,revision,hash,row.doc.hash,instance.key,data.enabled,canonical(data)]);
      await audit(db,action,{agent:row.id},{revision,hash,previous:data.previous});
      return {id:row.id,revision,hash};
    });
  }
  async function last(db,feature){
    check(ticket(feature),'invalid-feature');
    const {rows:[saved]}=await db.query(`SELECT * FROM orbit_ucs.team_choice WHERE scope=$1 AND feature=$2
      ORDER BY revision DESC LIMIT 1`,[key,feature]);
    if(!saved)return null;
    check(saved.id===digest(saved.data)&&saved.data.revision===saved.revision&&saved.data.scope===key&&
      saved.data.feature===feature,'broken-agent-decision');
    return {...saved.data,id:saved.id};
  }
  async function suggest(db,input){
    check(uniqueInput(input,['feature','principal','collaborators','mode'])&&ticket(input.feature)&&
      ['auto','manual'].includes(input.mode)&&names(input.collaborators)&&
      (input.mode==='auto'?!input.principal&&!input.collaborators.length:ticket(input.principal)),'invalid-agent-selection');
    const {catalog,project,policy}=await library(db);
    const task=await workflow({db,feature:input.feature,actor,scope:structuredClone(host)});
    check(pin(task.context)&&ticket(task.action)&&names(task.reviewers)&&names(task.preferences)&&
      Array.isArray(task.permissions)&&task.permissions.every(permission=>policy.tools.includes(permission))&&
      Number.isSafeInteger(task.revision)&&task.revision>0&&Array.isArray(task.members)&&task.members.length&&
      task.members.includes(task.primary)&&task.members.every(card=>authorize({actor,scope:host,action:'read-card',context:{card}})===true),
      'agent-context-unavailable');
    const previous=await last(db,input.feature);
    check(!previous||previous.team.every(member=>catalog.has(member.id)),'agent-forbidden');
    check(!previous||previous.members.every(card=>task.members.includes(card)&&
      authorize({actor,scope:host,action:'read-card',context:{card}})===true),'agent-context-unavailable');
    const roster=[];
    for(const row of catalog.values()){
      if(!row.online||!policy.allowed.includes(row.id)||row.profile.executor!=='codex'||
        !authorize({action:'select-agent',actor,scope:host,context:{id:row.id}}))continue;
      roster.push(row);
    }
    const members=[];
    const roles=new Set();
    const missing=[];
    const automatic=input.mode==='auto';
    async function choose(principal,role,manual){
      const action=principal?task.action:'review-code';
      const permissions=principal?task.permissions:['filesystem.read'];
      const available=roster.filter(entry=>entry.profile.action===action&&(!role||entry.role.toLowerCase()===role)&&
        !members.some(item=>item.id===entry.id)&&!roles.has(entry.role.toLowerCase())&&
        permissions.every(name=>entry.profile.permissions.includes(name)&&policy.tools.includes(name)));
      const lastUse=previous?.team.find(entry=>entry.position===(principal?'principal':'collaborator'));
      const prior=lastUse&&available.some(item=>item.id===lastUse.id&&item.version.hash===lastUse.version)&&
        previous.card===task.primary&&previous.revisionOfCard<task.revision?
        {runId:previous.id,projectId:project.id,agent:lastUse.id,cardRevision:previous.revisionOfCard}:null;
      if(manual)check(available.some(item=>item.id===manual),'ineligible-agent');
      const receipt=await resolveRole({project,boardId:host.boardId,documents:available.map(item=>item.doc),
        action,permissions,selected:manual,preferred:principal?task.preferences.filter(name=>available.some(row=>row.id===name)):
          available.map(row=>row.id),prior,revision:task.revision,title:task.title});
      if(!receipt.agentId){
        if(manual)throw Error('ineligible-agent');
        missing.push(role??action);
        return;
      }
      const row=available.find(entry=>entry.id===receipt.agentId);
      check(row&&row.doc.hash===receipt.documentHash&&(!manual||manual===row.id),'ineligible-agent');
      roles.add(row.role.toLowerCase());
      members.push({id:row.id,label:row.label,role:row.role,profile:row.version.revision,version:row.version.hash,
        definition:row.doc.hash,instance:row.details.instance,configuration:row.instance.pin,
        position:principal?'principal':'collaborator',order:members.length+1,receipt,
        reason:manual?'Escolha manual autorizada':receipt.strategy==='previous'?'Principal elegível da revisão anterior':principal?'Política do quadro e requisitos do Card':'Capacidade requerida para a revisão'});
    }
    const extra=input.collaborators;
    check(!extra.includes(input.principal)&&extra.length<policy.limit,'agent-conflict-or-budget');
    if(!automatic)check(extra.every(id=>roster.some(item=>item.id===id)),'ineligible-agent');
    await choose(true,null,automatic?null:input.principal);
    if(automatic){
      for(const role of task.reviewers)await choose(false,role,null);
    }else{
      for(const requested of extra)await choose(false,null,requested);
      for(const role of task.reviewers)if(!roles.has(role))missing.push(role);
    }
    if(members.length>policy.limit)missing.push('budget');
    const primary=members.find(row=>row.position==='principal');
    if(!primary)missing.push('principal');
    const proposal={feature:input.feature,scope:key,mode:input.mode,context:task.context,card:task.primary,
      revisionOfCard:task.revision,boardPolicy:policy.revision,previous:previous?.id??null,modelProfile:policy.modelProfile,
      members:sorted(task.members),team:members,gaps:sorted(missing),rule:'ordered-review',budget:policy.limit};
    return {...proposal,summary:digest([proposal,actor]),previousDecision:previous};
  }
  const preview=input=>transact('read',db=>suggest(db,input));
  async function accept(input){
    return transact('confirm',async db=>{
      check(input?.accepted===true&&pin(input.expected),'accept-selection-explicitly');
      const view=await suggest(db,input.selection);
      check(!view.gaps.length&&view.summary===input.expected,'expired-team-proposal');
      const {summary,previousDecision,...rest}=view;
      const same=previousDecision&&equal(previousDecision.team,view.team)&&previousDecision.context===view.context&&
        previousDecision.boardPolicy===view.boardPolicy;
      if(same&&previousDecision.modelProfile===view.modelProfile&&previousDecision.budget===view.budget)return previousDecision;
      check(!previousDecision||previousDecision.card===view.card&&previousDecision.revisionOfCard<view.revisionOfCard,'pinned-principal-requires-new-revision');
      const data={...rest,revision:(previousDecision?.revision??0)+1,approvedBy:digest(actor),proposal:summary};
      const id=digest(data);
      await db.query('INSERT INTO orbit_ucs.team_choice VALUES ($1,$2,$3,$4,$5)',[key,input.selection.feature,data.revision,id,canonical(data)]);
      await audit(db,'accepted',{feature:data.feature,agent:data.team[0].id},{id,order:data.team.map(item=>item.id)});
      return {...data,id};
    });
  }
  async function binding(db,feature){
    requireAccess('read',{feature});
    const chosen=await last(db,feature);
    if(!chosen)return null;
    check(chosen.team.every(row=>authorize({action:'inspect',actor,scope:host,context:{id:row.id}})===true),'agent-forbidden');
    const pick={feature,mode:chosen.mode,principal:chosen.mode==='manual'?chosen.team[0].id:null,
      collaborators:chosen.mode==='manual'?chosen.team.slice(1).map(item=>item.id):[]};
    const fresh=await suggest(db,pick);
    check(fresh.context===chosen.context&&fresh.boardPolicy===chosen.boardPolicy&&fresh.modelProfile===chosen.modelProfile&&
      fresh.budget===chosen.budget&&fresh.revisionOfCard===chosen.revisionOfCard&&
      !fresh.gaps.length&&equal(fresh.members,chosen.members)&&fresh.team.length===chosen.team.length&&
      fresh.team.every((item,i)=>item.id===chosen.team[i].id&&item.version===chosen.team[i].version&&
        item.configuration===chosen.team[i].configuration&&item.receipt.policyHash===chosen.team[i].receipt.policyHash),
      'stale-team');
    return chosen;
  }
  async function observed({feature,execution,receipt}){
    return transact('observe',async db=>{
      const decision=await binding(db,feature);
      const picked=decision?.team[0];
      check(picked&&pin(receipt)&&await route({db,execution,decision,receipt})===true,'missing-continuity-evidence');
      return audit(db,'observed',{agent:picked.id,feature},{id:decision.id,execution,receipt});
    });
  }
  const current=feature=>transact('read',db=>binding(db,feature));
  const scopeFor=async({db,selection,cards},defaults)=>{
    const choice=await binding(db,selection.feature);
    if(choice)check(choice.team.length-1<=defaults.budget&&choice.members.every(id=>cards.some(card=>card.id===id)),
      'insufficient-agent-budget');
    check(choice&&equal(sorted(selection.members),choice.members)&&selection.primary===choice.card,'missing-team');
    const leader=choice.team[0];
    return {...defaults,agent:leader.id,instance:leader.instance,definition:leader.definition,
      policy:leader.receipt.policyHash,configuration:digest([defaults.configuration,choice.id]),
      collaborators:choice.team.slice(1).map(entry=>entry.id)};
  };
  // Intentional advisory actions reuse the reviewer capability. This route cannot dispatch a run.
  async function authorRoute(db,{card,role,revision,title,agent=null}){
    requireAccess('read-card',{card});
    check(['BAA','TSA','QAA','DSA'].includes(role)&&ticket(card)&&Number.isSafeInteger(revision)&&revision>0,
      'invalid-author-request');
    const {catalog,project,policy}=await library(db);
    const permissions=['filesystem.read'];
    check(policy.limit>0&&permissions.every(value=>policy.tools.includes(value)),'insufficient-author-budget');
    const available=[...catalog.values()].filter(row=>row.role===role&&row.online&&policy.allowed.includes(row.id)&&
      row.profile.executor==='codex'&&row.profile.action==='review-code'&&permissions.every(name=>row.profile.permissions.includes(name))&&
      authorize({action:'select-agent',actor,scope:host,context:{id:row.id}})===true);
    check(available.length&&(!agent||available.some(row=>row.id===agent)),'ineligible-author');
    const receipt=await resolveRole({project,boardId:host.boardId,documents:available.map(row=>row.doc),
      action:'review-code',permissions,selected:agent,preferred:available.map(row=>row.id),prior:null,revision,title});
    const match=available.find(row=>row.id===receipt.agentId);
    check(match&&match.doc.hash===receipt.documentHash&&(!agent||agent===match.id),'ineligible-author');
    requireAccess('select-agent',{id:match.id});
    return {id:match.id,role,instance:match.details.instance,version:match.version.revision,document:match.doc.hash,
      configuration:match.instance.pin,profile:policy.modelProfile,policy:policy.revision,rule:receipt.policyHash,
      selection:receipt.strategy,limit:policy.limit};
  }
  async function reviewDesign(feature){
    requireAccess('design',{feature});
    const choice=await current(feature);
    check(choice?.team.some(item=>item.id===consultant),'designer-unavailable');
    const task=await workflow({feature,actor,scope:structuredClone(host),db:pool});
    check(task.context===choice.context,'stale-design');
    const proposal={feature,team:choice.id,revision:task.revision,card:task.primary,by:consultant,
      findings:[{target:'confirmation',reason:'Revisar a organização da confirmação, a ordem de foco e a mensagem de erro.'}],
      preview:[{field:'interaction',before:task.title,after:'Agrupar confirmação e ações. Usar os campos do quadro, erro junto ao campo e foco na primeira pendência.'}],
      references:[choice.context,choice.team.find(item=>item.id===consultant).definition],
      checks:['Concluir pelo teclado','Conferir contraste e indicador de foco','Ler a confirmação com tecnologia assistiva']};
    return {...proposal,hash:digest(proposal)};
  }
  async function acceptDesign({feature,expected}){
    const draft=await reviewDesign(feature);
    requireAccess('accept-design',{feature});
    check(draft.hash===expected,'stale-design');
    return transact('accept-design',async db=>{
      const assignment=await binding(db,feature);
      check(draft.team===assignment?.id,'stale-design');
      return audit(db,'accepted-design',{agent:consultant,feature},{...draft,action:'save-evidence'});
    });
  }
  function activity(feature){
    return transact('audit',async db=>{
      requireAccess('audit',{feature});
      check(ticket(feature),'invalid-feature');
      const {rows}=await db.query('SELECT * FROM orbit_ucs.agent_activity WHERE scope=$1 AND (feature=$2 OR feature IS NULL) ORDER BY seq DESC LIMIT 100',[key,feature]);
      check(rows.every(row=>digest(row.receipt)===row.proof),'broken-agent-history');
      return rows.filter(item=>!item.agent||authorize({action:'inspect',actor,scope:host,context:{id:item.agent}})===true)
        .map(item=>({kind:item.kind,agent:item.agent,proof:item.proof,actor:digest(item.actor),position:item.seq}));
    });
  }
  return Object.freeze({browse,publish,preview,accept,current,scopeFor,observed,reviewDesign,acceptDesign,activity,authorRoute});
}
