import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {libraryDDL,engineeringLibrary} from './agent-library.mjs';
import {registeredAgents,PostgresAgentStore,roleIndex} from './agent-library-host.mjs';
import {digest} from './ucs-contract.mjs';
import {check,equal} from './feature-plan.mjs';

const migrations=new URL('../../packages/orbit-prompts/sql/migrations/',import.meta.url);
const source=name=>readFileSync(new URL(name+'.sql',migrations),'utf8');
const capabilities=['filesystem.read','filesystem.write','process.execute'];
export async function mountLibrary(lab,{seed=true}={}){
  const {pool,scope,actor,selection,state}=lab;
  const owner=/^[a-f0-9-]{36}$/.test(actor)?actor:randomUUID();
  await pool.query('INSERT INTO users VALUES ($1)',[owner]);
  for(const ddl of [source('320_operational_agents'),source('322_operational_agent_domain_events'),libraryDDL])await pool.query(ddl);
  const core=await registeredAgents(scope);
  const access={blocked:new Set(),hidden:new Set(),disabled:new Set(),unauthorized:new Set(),owner,locked:false,
    preferences:['developer'],reviewers:['dsa','qaa'],limit:4,tools:capabilities,enabled:true};
  const credentials=new Map();
  const storeFor=db=>new PostgresAgentStore({pool,query:async(...args)=>(await db.query(...args)).rows});
  const register=storeFor(pool);
  // Exercise the PostgreSQL port with opaque, short-lived fixture envelopes.
  for(const [id,doc] of core.documents){
    const instance={key:id,kind:'engineering',enabled:true,triggers:['operation'],id,document:doc.hash};
    const sealed=digest(instance);
    credentials.set(sealed,{...instance,pin:sealed});
    check(await register.save(owner,'engineering',instance.key,instance,sealed),'instance-unavailable');
  }
  async function instances({db,namespace,key,id,owner:account}){
    check(owner===account&&namespace==='engineering','instance-scope');
    const list=await storeFor(db).list(account,namespace);
    const row=list.find(row=>row.agent_key===(key??id));
    const item=row&&credentials.get(row.configuration);
    if(!item||item.key!==row.agent_key||access.disabled.has(item.key))return null;
    return {...item};
  }
  const authorize=({action,context})=>access.enabled&&state.allow&&!access.blocked.has(action)&&
    (action!=='read-card'||!state.deny.has(context.card))&&
    (action!=='inspect'||!access.hidden.has(context.id))&&
    (action!=='select-agent'||!access.unauthorized.has(context.id))&&
    (state.writable||['read','inspect','read-card','select-agent','audit'].includes(action));
  const entry=()=>({allowed:[...core.documents.keys()],tools:access.tools,limit:access.limit,modelProfile:'contract-test',
    revision:digest([scope.acl,scope.boardId,access.preferences,access.reviewers,access.limit,access.tools])});
  async function workflow({db,feature}){
    check(feature===selection.feature,'inaccessible-linked-card');
    const {rows}=await db.query(`SELECT id,card_revision,title,list_id,ai_project_id,description FROM cards
      WHERE id=ANY($1::uuid[]) AND archived_at IS NULL ORDER BY id FOR SHARE`,[selection.members]);
    check(rows.length===selection.members.length&&rows.every(card=>card.ai_project_id===scope.projectId&&
      authorize({action:'read-card',context:{card:card.id}})),'inaccessible-linked-card');
    check(rows.every(card=>state.lists.includes(card.list_id)),'inaccessible-linked-card');
    const primary=rows.find(card=>card.id===selection.primary);
    return {title:primary.title,context:digest([scope,rows]),revision:primary.card_revision,primary:primary.id,
      preferences:access.preferences,action:'implement-feature',permissions:capabilities,
      reviewers:access.reviewers,members:rows.map(row=>row.id)};
  }
  async function route({db,execution,decision,receipt}){
    const {rows:[entry]}=await db.query('SELECT receipt,fingerprint FROM orbit_ucs.agent_attempt WHERE fingerprint=$1',[receipt]);
    check(entry&&digest(entry.receipt)===receipt,'no-agent-receipt');
    const source=entry.receipt;
    const checkpoint=await lab.runner.read(execution);
    return source.executionId===execution&&checkpoint.phase==='completed'&&source.principal===decision.team[0].id&&
      source.definition===decision.team[0].definition&&source.instance===decision.team[0].instance&&
      source.policy===decision.team[0].receipt.policyHash&&source.scope.actorId===actor&&source.scope.projectId===scope.projectId&&
      decision.members.includes(source.cardId);
  }
  const library=engineeringLibrary({pool,scope,owner,actor,authorize,entry,workflow,roster:async()=>core,instances,route});
  const publish=async(id,alias=id)=>{
    const row=(await library.browse()).find(item=>item.id===id);
    return library.publish({id,label:alias,enabled:true,expected:row.revision,document:row.document,
      tags:[],note:'Validado no catálogo DEV'});
  };
  if(seed){
    const roles=await library.browse();
    for(const row of roles)await publish(row.id,row.label);
  }
  async function team(){
    const decision=await library.current(selection.feature);
    check(decision,'missing-team');
    return decision.team;
  }
  const agents={
    instanceKey:null,
    async scope(request,defaults){
      check(equal(request.selection,selection)||equal(request.selection,{...selection,members:selection.members.slice().sort()}),
        'selection-project-mismatch');
      const result=await library.scopeFor(request,defaults);
      return result;
    },
    async verifyDecision({identity,agent}){
      const [leader]=await team();
      check(agent.principal===leader.id&&agent.definition===leader.definition&&agent.cardId===identity.cardId&&
        agent.policy===leader.receipt.policyHash&&agent.instance===leader.instance,'principal-mismatch');
    },
    async principal(identity){
      const [leader]=await team();
      check(leader.id===identity.agent&&leader.receipt.policyHash===identity.policy&&identity.cardId&&
        selection.members.includes(identity.cardId),'principal-mismatch');
      return leader.receipt;
    },
    async instance(key){
      const [leader]=await team();
      const record=await instances({db:pool,owner,namespace:'engineering',key});
      check(leader.instance===key&&leader.configuration===record?.pin,'changed-instance');
      return record;
    },
    async serialReviews({run,packet,manifest}){
      const [principal,...others]=await team();
      const receipts=[];
      for(const collaborator of others){
        check(collaborator.order===receipts.length+2&&run.principal.executor===principal.id&&
          await instances({db:pool,owner,namespace:'engineering',key:collaborator.instance}),'invalid-review-order');
        const receipt={card:run.card,execution:run.executionId,revision:run.revision,principal:principal.id,
          agent:collaborator.id,definition:collaborator.definition,position:collaborator.order,context:digest(packet),
          receipt:manifest.contract,previous:receipts.at(-1)?.proof??null,mode:'deterministic'};
        receipts.push({...receipt,proof:digest(receipt)});
      }
      return receipts;
    }
  };
  state.agents=agents;
  const initial={feature:selection.feature,mode:'auto',principal:null,collaborators:[]};
  const suggest=async input=>library.preview(input??initial);
  const bind=async(input=initial,expected=null)=>{
    const proposal=expected??(await suggest(input)).summary;
    const decision=await library.accept({selection:input,expected:proposal,accepted:true});
    agents.instanceKey=decision.team[0].instance;
    return decision;
  };
  return {library,core,access,publish,initial,suggest,bind,instances,agents,owner,credentials};
}
