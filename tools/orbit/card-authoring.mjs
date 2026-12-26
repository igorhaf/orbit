import {randomUUID} from 'node:crypto';
import {digest,canonical,envelope,defaultContextCompilerPolicy} from './ucs-contract.mjs';
import {compileUniversalContext,projectContext} from './ucs-context.mjs';
import {check} from './feature-plan.mjs';

const business=['title','description','objective','expected_result','rules','acceptance_criteria','limits'];
const small=['title','description'];
const technical=['specification','components','interfaces','dependencies','tests','risks'];
const actions={
  structure:{role:'BAA',family:'management',sources:small,label:'Estruturar a demanda'},
  refine:{role:'BAA',family:'base',sources:small,label:'Revisar o contexto'},
  criteria:{role:'BAA',family:'management',sources:business,label:'Sugerir critérios de aceite'},
  summarize:{role:'BAA',family:'management',sources:business,label:'Resumir a demanda'},
  specification:{role:'TSA',family:'development',sources:business,label:'Propor especificação técnica'},
  scenarios:{role:'QAA',family:'development',sources:['acceptance_criteria','specification','tests'],label:'Sugerir cenários de teste'},
  gaps:{role:'QAA',family:'development',sources:['objective','acceptance_criteria',...technical],label:'Verificar lacunas e consistência'},
  design:{role:'DSA',family:'development',sources:['objective','acceptance_criteria','specification'],label:'Revisar interação e acessibilidade'}
};
export const authorActions=Object.freeze(Object.entries(actions).map(([id,{role,label,family}])=>({id,role,label,family})));
const nonempty=value=>typeof value==='string'&&value.trim().length>0;
const normalized=value=>value.trim().replace(/\s+/g,' ');

const cleanFields=(content,keys)=>Object.fromEntries(keys.filter(k=>nonempty(content[k])).map(key=>[key,content[key]]));
const demands=['objective','expected_result','acceptance_criteria'];
export const businessKey=card=>digest([card.base.id,card.base.card_revision,cleanFields(card.management.content,business)]);
const approved=card=>demands.every(key=>nonempty(card.management.content[key]))&&
  card.management.content.wcx_business===businessKey(card);
const instruction='Preservar a demanda de origem. Sugerir apenas campos autorizados. Sinalizar lacunas e exigir decisão humana.';
function demandFields(card,action){
  const rule=actions[action];
  const {base,management,development}=card;
  const current=rule.family==='base'?base:card[rule.family].content;
  const source={...cleanFields(management.content,rule.sources),...cleanFields(base,rule.sources)};
  if(rule.family==='development'){
    check(approved(card),'business-acceptance-required');
    for(const key of rule.sources.filter(name=>technical.includes(name))){
      if(nonempty(development.content[key]))source[key]=development.content[key];
    }
  }
  return {current,source};
}

// Only copy explicit statements. Unspecified behaviour stays a question.
function analyze(source){
  const aliases={problema:'functional_guidance',objetivo:'objective','resultado esperado':'expected_result',
    resultado:'expected_result',regra:'rules',escopo:'limits','critério':'acceptance_criteria','aceite':'acceptance_criteria'};
  const facts={},questions=[];
  for(const line of source.description.split('\n')){
    const pos=line.indexOf(':');
    const label=pos>0?line.slice(0,pos).trim().toLowerCase():'';
    if(!Object.hasOwn(aliases,label)||!nonempty(line.slice(pos+1)))continue;
    const key=aliases[label],value=line.slice(pos+1).trim();
    if(value.endsWith('?'))questions.push(value);
    else facts[key]=facts[key]?facts[key]+'\n'+value:value;
  }
  if(!facts.functional_guidance)facts.functional_guidance=source.description.trim();
  if(!facts.objective)questions.push('Qual é o objetivo e quem precisa deste resultado?');
  if(!facts.expected_result)questions.push('Qual resultado pode ser observado para confirmar a entrega?');
  if(!facts.limits)questions.push('O que fica fora do escopo desta alteração?');
  return {facts,questions};
}
function quality(input,missing){
  const criteria=input.acceptance_criteria.split('\n').filter(nonempty);
  const gaps=[...missing];
  if(!nonempty(input.specification))gaps.push('Especificação técnica pendente.');
  if(criteria.some(line=>!/(então|deve|retorna|exibe|permanece|ao |quando|→)/i.test(line)))
    gaps.push('Falta ligar uma condição a um resultado observável.');
  if(new Set(criteria.map(normalized)).size!==criteria.length)gaps.push('Há critérios repetidos.');
  const cases=criteria.slice(0,12).map((line,i)=>'Positivo '+(i+1)+' · Verificar '+line);
  if(criteria.length>12)gaps.push('Revisar também os critérios a partir do 13º.');
  cases.push('Negativo · Tentar a operação sem autorização. Conferir a recusa e a preservação dos dados.',
    'Regressão · Repetir o fluxo anterior com os mesmos dados permitidos e comparar o resultado.',
    'Evidência · Registrar entrada, ambiente, versão e saída de cada cenário.');
  if(nonempty(input.expected_result)&&!normalized(input.acceptance_criteria).toLowerCase().includes(normalized(input.expected_result).toLowerCase()))
    gaps.push('Conferir a ligação entre o resultado de negócio e os critérios de aceite.');
  if(!nonempty(input.components))gaps.push('Componentes afetados ainda sem confirmação.');
  if(!nonempty(input.tests))gaps.push('Plano de testes pendente.');
  return {gaps,tests:cases.join('\n')};
}

function generate(action,source,technicalScope,blocked){
  const questions=[],changes={};
  switch(action){
    case 'structure':{
      const {facts,questions:pending}=analyze(source);
      Object.assign(changes,facts);
      questions.push(...pending);
      break;
    }
    case 'refine':
      changes.title=normalized(source.title);
      changes.description=source.description.split('\n').map(normalized).filter(Boolean).join('\n');
      if(!source.description.includes('?'))questions.push('Quais dúvidas ainda precisam de confirmação?');
      break;
    case 'criteria':{
      const {facts}=analyze(source);
      const result=source.expected_result??facts.expected_result;
      const context=source.objective??facts.objective;
      if(facts.acceptance_criteria)changes.acceptance_criteria=facts.acceptance_criteria;
      else if(context&&result)changes.acceptance_criteria='Ao verificar “'+context+'”, então observar “'+result+'”.';
      else questions.push('Preencha objetivo e resultado observável antes de formular o aceite.');
      if(result&&facts.expected_result&&normalized(result)!==normalized(facts.expected_result))
        questions.push('O resultado da descrição diverge do resultado registrado. Qual deve prevalecer?');
      break;
    }
    case 'summarize':
      changes.objective=(source.objective??source.title).split('\n')[0];
      changes.functional_guidance=[source.objective??source.title,source.expected_result].filter(Boolean).join(' · ');
      break;
    case 'specification':{
      const {paths,links,criteria,area}=technicalScope;
      Object.assign(changes,{objective:source.objective,expected_result:source.expected_result,acceptance_criteria:source.acceptance_criteria,
        functional_summary:source.objective,components:paths.join('\n'),scope_impact:'Revisar impacto em '+area+'. Limitar o trabalho aos caminhos aprovados.',
        specification:'Objetivo · '+source.objective+'\nComportamento · '+source.expected_result+
          '\nValidação · '+source.acceptance_criteria,
        interfaces:criteria.map(row=>row.key+' · '+row.ref).join('\n'),
        strategy:'Inspecionar o contrato vigente de '+area+' e relacionar os pontos de entrada aos critérios.',
        tasks:'1. Conferir dependências.\n2. Implementar o comportamento aceito dentro do escopo.\n3. Executar os testes e guardar o diff.',
        risks:'Conferir compatibilidade dos consumidores antes de alterar interfaces.',
        tests:'Verificar o resultado observado contra os critérios de aceite. Registrar a evidência por versão.'});
      if(links.length)changes.dependencies=links.map(link=>link.kind+' · '+link.title+' · v'+link.revision).join('\n');
      if(!paths.length)questions.push('Quais componentes têm escopo de escrita aprovado?');
      if(!links.length)questions.push('Há dependências técnicas adicionais?');
      break;
    }
    case 'scenarios':case 'gaps':{
      const review=quality(source,[]);
      if(action==='scenarios')changes.tests=review.tests;
      else changes.risks=[...review.gaps,'Prontidão para execução depende de aceite e comprovação dos testes.'].join('\n');
      questions.push(...review.gaps);
      break;
    }
    case 'design':{
      const {components}=technicalScope;
      check(components.length>0,'design-evidence-required');
      changes.tasks=components.map(item=>'Revisar '+item.name+' · '+item.reason+' '+item.next).join('\n');
      changes.tests='Navegar por teclado, conferir o foco após erro e verificar rótulos e contraste em largura estreita.';
      questions.push('A ordem proposta mantém os controles frequentes acessíveis por teclado?');
      break;
    }
  }
  if(blocked)questions.push('Revisar os vínculos obrigatórios e sua versão antes de preparar a execução.');
  return {changes,questions};
}

// Private DEV adapter. Only accepted work enters the Card and its permanent history.
export async function installAuthoring({lab,route,transaction,current,permit,apply,redact,policy}){
  const {pool,scope,actor,state}=lab;
  const drafts=new Map();
  const budget={maxBytes:14000,maxOutput:18000,maxRequests:24,...policy};
  check(Number.isSafeInteger(budget.maxRequests)&&budget.maxRequests>=0&&budget.maxRequests<=24&&
    Number.isSafeInteger(budget.maxBytes)&&budget.maxBytes>0&&budget.maxBytes<=14000&&
    Number.isSafeInteger(budget.maxOutput)&&budget.maxOutput>0&&budget.maxOutput<=18000,'invalid-author-budget');
  const owner=digest([scope,actor]);
  const engine='wcx-authors/1';
  const clock=()=>Date.now();
  const inputSafe=value=>typeof value==='string'&&!value.includes('\0')&&redact(value)===value;
  const permitted=(card,operation)=>check(permit(card)&&permit(card,operation),'author-forbidden');
  await pool.query(`CREATE TABLE orbit_ucs.card_authorship (
    card uuid NOT NULL REFERENCES cards(id), scope text NOT NULL, proof text NOT NULL,
    decision jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(scope,card,proof));
    CREATE TRIGGER permanent_card_authorship BEFORE UPDATE OR DELETE ON orbit_ucs.card_authorship
      FOR EACH ROW EXECUTE FUNCTION orbit_protect_card_facet_revision()`);
  async function log(db,id){
    const {rows}=await db.query('SELECT decision,proof,created_at FROM orbit_ucs.card_authorship WHERE scope=$1 AND card=$2 ORDER BY created_at,proof',[owner,id]);
    return rows.map(({decision,proof,created_at})=>{
      check(digest(decision)===proof&&decision.card===id&&decision.scope===owner,'damaged-author-history');
      return {...decision,proof,at:created_at.toISOString()};
    });
  }
  const summary={requests:0,generated:0,reused:0,externalCalls:0,inputBytes:0,outputBytes:0};
  async function designContext(db,id){
    const {rows}=await db.query(`SELECT l.kind, c.id,c.title,c.card_revision AS revision
      FROM card_dependencies l JOIN cards c ON c.id=l.depends_on_card_id
      WHERE l.card_id=$1 AND c.ai_project_id=$2 AND c.list_id=ANY($3::uuid[]) AND c.archived_at IS NULL
      ORDER BY c.id`,[id,scope.projectId,state.lists]);
    return rows.filter(row=>permit(row.id));
  }
  async function draft(db,card,action,agent=null){
    const {id,card_revision:revision}=card.base;
    check(digest([scope,lab.actor])===owner,'author-scope-drift');
    check(Object.hasOwn(actions,action),'unsupported-author-action');
    const definition=actions[action];
    permitted(id,'preview-author');
    check(inputSafe(card.base.title),'restricted-author-context');
    const {source,current:prior}=demandFields(card,action);
    for(const field of Object.values(source))check(inputSafe(field),'restricted-author-context');
    check(permit(id,'read-card'),'author-forbidden');
    const assignment=await route(db,{card:id,role:definition.role,revision,title:card.base.title,agent});
    check(assignment.role===definition.role&&assignment.profile==='contract-test','unauthorized-author-profile');
    const technicalScope={};
    if(action==='specification'){
      check(!card.blocked||card.visible.every(link=>permit(link.id)),'author-forbidden');
      const pin=await lab.host.loadCard({db,card:{id}});
      check(Array.isArray(pin.paths)&&pin.paths.length>0&&pin.paths.every(path=>typeof path==='string'&&
        /^[a-zA-Z0-9./_-]{1,300}$/.test(path)&&!path.split('/').some(part=>['.','..','','.git'].includes(part))),
        'author-scope-drift');
      check(Array.isArray(pin.criteria)&&pin.criteria.length>0&&pin.criteria.every(item=>typeof item.key==='string'&&
        /^[a-f0-9]{64}$/.test(item.ref)),'author-scope-drift');
      check(pin.board===scope.boardId&&pin.project===scope.projectId&&pin.repository===scope.repositoryId&&pin.acl===scope.acl,
        'author-scope-drift');
      technicalScope.area=pin.area;
      technicalScope.paths=pin.paths;
      technicalScope.criteria=pin.criteria;
      technicalScope.links=await designContext(db,id);
      check(technicalScope.links.length===card.visible.length,'author-forbidden');
      check(technicalScope.links.every(link=>inputSafe(link.title)),'restricted-author-context');
    }
    if(action==='design'){
      const where=Object.entries({...card.management.content,...card.development.content})
        .filter(([key,value])=>typeof value==='string'&&['specification','acceptance_criteria','risks','functional_guidance'].includes(key))
        .map(([,value])=>value).join('\n');
      technicalScope.components=Object.entries({
        foco:{pattern:/foco|teclado/i,name:'Foco do formulário',reason:'O fluxo cita foco ou teclado.',next:'Manter a primeira pendência alcançável e os comandos em ordem de leitura.'},
        campo:{pattern:/formulário|campo|cadastro|validação/i,name:'Campos do Card',reason:'Há uma entrada a validar.',next:'Agrupar os campos relacionados e colocar o erro junto ao campo.'},
        estreita:{pattern:/celular|móvel|estreit/i,name:'Quadro em tela estreita',reason:'Há referência a tela pequena.',next:'Reorganizar os controles sem ocultar a ação principal.'}
      }).filter(([,item])=>item.pattern.test(where)).map(([,item])=>({name:item.name,reason:item.reason,next:item.next}));
    }
    const facts={...source,...technicalScope};
    check(Buffer.byteLength(canonical(facts))<=budget.maxBytes,'author-input-budget');
    for(const item of Object.values(facts))check(redact(JSON.stringify(item))===JSON.stringify(item),'restricted-author-context');
    const bytes=Math.min(budget.maxBytes,state.manifestBudget);
    check(Number.isSafeInteger(bytes)&&bytes>3000,'author-input-budget');
    const context=digest([engine,owner,id,revision,action,facts,assignment,bytes,scope.acl,card.stamp]);
    return {definition,source,prior,assignment,technicalScope,bytes,context,revision};
  }
  function compile(card,input){
    const {boardId,acl,...binding}=scope;
    const {source,technicalScope,context,revision,assignment,bytes}=input;
    const session=randomUUID();
    const host={actorId:actor,product:scope.runtimeId,consumer:'CC',at:new Date(clock()).toISOString(),
      scope:binding,aclVersion:acl,maxBytes:bytes,authorize:()=>permit(card.base.id),retrievalSource:'authorized-host-input'};
    const scaffold={version:revision,scope:binding,origin:{producer:scope.runtimeId,source:'wcx'},
      authority:[{id:'approved-policy',version:1,hash:assignment.policy}],dependencies:[],approval:'approved',
      observedAt:host.at,expiresAt:new Date(clock()+15*60000).toISOString(),
      visibility:{actors:[actor],products:[scope.runtimeId],consumers:['CC','CE','OKE']}};
    const rule=envelope({...scaffold,id:'authoring-policy'},'rule',{statement:instruction,mandatory:true});
    const item=envelope({...scaffold,id:card.base.id},'card',{title:input.definition.role,description:canonical({...source,...technicalScope})});
    const items=[rule,item];
    const {manifest:selection}=projectContext(items,{...host,consumer:'CE',required:[item.id],maxBytes:bytes});
    const compiled=compileUniversalContext(items,{...host,required:items.map(item=>item.id)},{
      actorId:actor,runtimeId:scope.runtimeId,projectId:binding.projectId,workspaceId:binding.workspaceId,
      queue:'card_runs',runId:session,cardId:card.base.id,cardRevision:revision,executor:assignment.id,executionType:'engineering'
    },defaultContextCompilerPolicy({maxEstimatedTokens:bytes,reservedResponseTokens:2000,reservedOperationTokens:1000,reservedExternalTokens:0}));
    check(compiled.result.status==='ready'&&!compiled.manifest.deferred.length,'incomplete-author-context');
    const refs=compiled.projection.entries.map(({id,hash,version})=>({id,hash,version}));
    const sourceEntry=compiled.projection.entries.find(row=>row.id===item.id);
    const body=compiled.projection.bodies.find(candidate=>candidate.hash===sourceEntry?.payloadHash);
    check(body&&body.payload.description===item.payload.description,'author-projection-drift');
    return {context,selection:digest(selection),manifest:compiled.manifestHash,refs,bytes:compiled.manifest.accounting.deliveredBytes,
      strategy:'template-local',template:engine,model:assignment.profile,charge:0,providerRequests:0,
      budget:{bytes,maxOutput:budget.maxOutput,invocations:budget.maxRequests},
      metrics:{compiler:compiled.manifest.compiler.status,estimated:compiled.manifest.accounting.estimated,
        estimate:compiled.manifest.accounting.tokens,providerTokens:null}};
  }

  function prune(){
    for(const [key,value] of drafts)if(value.expires<=clock())drafts.delete(key);
  }
  const vector=card=>({base:card.base.card_revision,management:card.management.revision,development:card.development.revision});
  function assertScope(card,input){
    const {id}=card.base;
    check(digest([scope,lab.actor])===owner,'author-scope-drift');
    permitted(id,'preview-author');
    check(input.technicalScope.links?.every(link=>permit(link.id))??true,'author-forbidden');
    check(card.stamp===input.stamp,'stale-card');
  }
  async function preview(id,{kind,expected,agent=null,explicit}){
    check(explicit===true&&Object.hasOwn(actions,kind)&&(!agent||typeof agent==='string'),'intent-required');
    return transaction(id,false,async db=>{
      const card=await current(db,id);
      check(card.stamp===expected,'stale-card');
      const input=await draft(db,card,kind,agent);
      input.stamp=expected;
      prune();
      const key=digest([id,kind,expected,input.context,agent]);
      const prior=drafts.get(key);
      assertScope(card,input);
      summary.requests++;
      if(prior){
        summary.reused++;
        return structuredClone(prior);
      }
      check(drafts.size<budget.maxRequests,'author-limit');
      check(summary.generated<budget.maxRequests,'author-limit');
      const receipt=compile(card,input);
      const {changes,questions}=generate(kind,input.source,input.technicalScope,card.blocked);
      if(input.definition.family==='development'&&Object.keys(input.prior).length){
        for(const [field,change] of Object.entries(changes)){
          if(nonempty(input.prior[field])&&input.prior[field]!==change)
            questions.push('O campo '+field+' já possui conteúdo. Compare com a versão vigente antes de substituir.');
        }
      }
      const {family,label,role}=input.definition;
      const patch=Object.entries(changes).map(([field,after])=>{
        const before=input.prior[field]??'';
        check(typeof before==='string'&&redact(before)===before&&nonempty(after)&&after.length<=12000&&
          redact(after)===after,'invalid-author-output');
        return {field,before,after};
      }).filter(change=>change.before!==change.after);
      if(!patch.length)questions.push('Não há diferença aplicável. Revise os dados de origem.');
      const outputBytes=Buffer.byteLength(canonical({patch,questions}));
      check(outputBytes<=budget.maxOutput,'author-output-budget');
      const revision=vector(card);
      const entry={scope:owner,id,kind,label,role,family,agent,author:input.assignment,receipt,
        current:card.stamp,revision,patch,questions,outputBytes,expires:clock()+15*60000,
        rationale:'Proposta por regras locais. Verificar as diferenças e responder às perguntas antes de aceitar.'};
      entry.proof=digest([key,entry]);
      assertScope(card,input);
      summary.generated++;
      summary.inputBytes+=receipt.bytes;
      summary.outputBytes+=outputBytes;
      drafts.set(key,entry);
      return structuredClone(entry);
    });
  }
  async function decide(id,{proof,choice,values={},confirmed=false}){
    check(['accept','reject'].includes(choice)&&confirmed===true,'explicit-acceptance-required');
    prune();
    const found=[...drafts].find(([,row])=>row.proof===proof&&row.id===id&&row.scope===owner);
    check(found,'missing-author-draft');
    const [key,entry]=found;
    const result=await transaction(id,true,async db=>{
      permitted(id,'accept-author');
      if(choice==='reject')return {decision:'rejected'};
      check(values&&Object.getPrototypeOf(values)===Object.prototype,'invalid-author-fields');
      const card=await current(db,id,true);
      check(entry.current===card.stamp,'stale-card');
      check(entry.expires>clock(),'missing-author-draft');
      const input=await draft(db,card,entry.kind,entry.agent);
      input.stamp=entry.current;
      check(entry.receipt.context===input.context&&digest(entry.revision)===digest(vector(card)),'stale-author-policy');
      assertScope(card,input);
      const approved=Object.keys(values);
      check(approved.length>0&&approved.every(k=>entry.patch.some(item=>item.field===k)),'invalid-author-fields');
      const patch={};
      const changes=[];
      for(const field of approved.sort()){
        const proposal=entry.patch.find(row=>row.field===field);
        const value=values[field];
        check(nonempty(value)&&value!==proposal.before&&inputSafe(value),'invalid-author-patch');
        patch[field]=value;
        changes.push({field,from:digest(proposal.before),proposed:digest(proposal.after),accepted:digest(value),
          edited:value!==proposal.after});
      }
      check(Buffer.byteLength(canonical(patch))<=budget.maxOutput,'author-output-budget');
      await apply(db,card,entry.family,patch);
      const after=await current(db,id);
      check(after.stamp!==card.stamp,'empty-author-decision');
      assertScope(card,input);
      const record={scope:owner,card:id,actor:digest(actor),action:entry.kind,role:entry.role,author:entry.author,facet:entry.family,
        before:entry.revision,after:vector(after),changes,proposal:proof,context:entry.receipt,outputBytes:entry.outputBytes};
      const receipt=digest(record);
      await db.query('INSERT INTO orbit_ucs.card_authorship(card,scope,proof,decision) VALUES($1,$2,$3,$4)',
        [id,owner,receipt,record]);
      permitted(id,'accept-author');
      return {decision:'accepted',receipt,stamp:after.stamp};
    });
    drafts.delete(key);
    return result;
  }
  async function signBusiness(id,stamp){
    return transaction(id,true,async db=>{
      const card=await current(db,id,true);
      check(card.stamp===stamp,'stale-card');
      permitted(id,'approve-business');
      check(!approved(card)&&demands.every(key=>nonempty(card.management.content[key])),'incomplete-business');
      for(const field of Object.values(cleanFields(card.management.content,business))){
        check(redact(field)===field,'restricted-author-context');
      }
      await apply(db,card,'management',{wcx_business:businessKey(card)},{review:true});
      return (await current(db,id)).stamp;
    });
  }
  async function history(db,id){
    permitted(id,'read-card');
    const rows=await log(db,id);
    permitted(id,'read-card');
    return rows;
  }
  // The execution host resolves the exact reviewed delta referenced by the feature manifest.
  lab.state.reviewedContract=async(id,expected)=>{
    return transaction(id,false,async db=>{
      const card=await current(db,id);
      const pin=digest([card.management.content_hash??null,card.development.content_hash??null]);
      if(!card.management.content.wcx_business)return null;
      check(approved(card)&&card.refinement.ready&&card.management.content.wcx_review===card.binding,'unapproved-author-contract');
      permitted(id,'read-card');
      check(expected===pin,'stale-author-contract');
      const contract={business:cleanFields(card.management.content,['objective','expected_result','acceptance_criteria','rules','limits']),
        engineering:cleanFields(card.development.content,['specification','interfaces','components','dependencies','tests','risks'])};
      const body=canonical(contract);
      check(redact(body)===body&&Buffer.byteLength(body)<=state.manifestBudget,'incomplete-author-contract');
      return {pin,body};
    });
  };
  return Object.freeze({preview,decide,history,signBusiness,approved,summary:()=>({...summary})});
}
