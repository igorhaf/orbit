// A única mutação do kit é anexar um evento ao histórico versionado.
import { createHash } from 'node:crypto';
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { cardIndex, projectHistory, proposeEvent } from './validator-blocks.mjs';

const root = resolve(import.meta.dirname, '../..');
const {parse} = createRequire(resolve(root, 'forge/app/apps/api/package.json'))('yaml');
const files = new Map();
function read(path) {
  if (!files.has(path)) files.set(path, readFileSync(resolve(root, path), 'utf8'));
  return files.get(path);
}
const sha = data => createHash('sha256').update(data).digest('hex');
function requireValue(ok, reason) {
  if (!ok) throw new Error(reason);
}

function prepare() {
  const kit = JSON.parse(read('data/cards/orbita/AUD-000/current.json'));
  requireValue(kit.schema === 'orbita.validator/1' && kit.id === 'AUD-000' &&
    kit.project === 'orbita' && kit.authority === 'git' && kit.trigger === 'manual' &&
    kit.executor === 'forge' && kit.onInconsistency === 'notify-and-block-affected',
    'Contrato de origem, identidade ou execução divergente.');
  requireValue(kit.knowledgeSource === 'data/knowledge/orbita/AUD-000.md', 'Fonte de conhecimento divergente.');
  read(kit.knowledgeSource);
  read('docs/product-experience.md');
  read('AGENTS.md');
  read('apresentacao_pp.md');
  read('tools/orbit/validator-kit.mjs');
  read('tools/orbit/validator-blocks.mjs');
  const project = parse(read('.orbit/orbit.yaml'));
  function resource(kind, id) {
    requireValue(/^[a-z0-9-]+$/.test(id), 'Recurso inválido.');
    const path = `.orbit/${kind}/${id}.md`;
    const source = read(path);
    const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
    const meta = header ? parse(header[1]) : {};
    requireValue(!meta.id || meta.id === id, 'ID divergente em ' + path);
    return meta;
  }
  const profiles = new Map();
  for (const [name, profile] of Object.entries(kit.profiles)) {
    if (name === 'script') {
      requireValue(profile.model === null && profile.agent === null && profile.commands.length, 'Automação inválida.');
      profiles.set(name, profile);
      continue;
    }
    requireValue(project.agents.includes(profile.agent) && profile.model && profile.effort, 'Perfil incompleto ' + name);
    const agent = resource('agents', profile.agent);
    const permissions = agent.permissions;
    const context = {};
    const skills = [];
    for (const [kind, required] of [['skills', kit.skill], ['rules', kit.rule], ['knowledge', kit.knowledge]]) {
      const defaults = kind === 'rules' ? kit.resourcePolicy.commonRules : kit.resourcePolicy[kind];
      const refs = new Set([...(agent[kind] || []), ...defaults, required]);
      if (kind === 'skills' && profile.skill) refs.add(profile.skill);
      for (const id of refs) {
        const meta = resource(kind, id);
        for (const p of meta.permissions || []) requireValue(permissions.includes(p), 'Perfil incompatível com ' + id);
      }
      if (kind === 'skills') skills.push(...refs);
      else context[kind] = [...refs];
    }
    requireValue(permissions.every(p => project.permissions.includes(p)), 'Permissão fora do projeto em ' + name);
    profiles.set(name, {...profile, executor:agent.executor, action:agent.action, skills, context, permissions});
  }
  const actions = new Map();
  function add(id, value) {
    requireValue(/^AUD-\d{3}(-C\d{2})?$/.test(id) && !actions.has(id), 'Identidade inválida ou duplicada ' + id);
    actions.set(id, value);
  }
  for (const goal of kit.goals) {
    requireValue(goal.cards.length, 'Jornada vazia ' + goal.id);
    for (const card of goal.cards) {
      requireValue(card.id.startsWith(goal.id+'-C') && card.title && card.prompt && card.accept &&
        profiles.has(card.profile), 'Card inválido ' + card.id);
      if (card.automation) requireValue(profiles.get(card.automation)?.commands?.length, 'Automação ausente ' + card.id);
      add(card.id, {...card, goalId:goal.id, dependsOn:[...new Set([...goal.dependsOn, ...(card.dependsOn || [])])]});
    }
    add(goal.id, {id:goal.id, title:goal.title, dependsOn:goal.cards.map(c=>c.id)});
  }
  requireValue(profiles.has(kit.coordinator) && kit.prompt && actions.has(kit.featureTemplate.goalId), 'Coordenação inválida.');
  add(kit.id, {id:kit.id, title:kit.title, prompt:kit.prompt, profile:kit.coordinator, dependsOn:[]});
  const order = new Set(), visiting = new Set();
  function visit(id) {
    if (order.has(id)) return;
    requireValue(actions.has(id), 'Dependência ausente ' + id);
    requireValue(!visiting.has(id), 'Ciclo em ' + id);
    visiting.add(id);
    for (const dep of actions.get(id).dependsOn) visit(dep);
    visiting.delete(id);
    order.add(id);
  }
  for (const goal of kit.goals) visit(goal.id);
  for (const product of ['workspace','rumo','gastro-oceanica']) {
    const policy = kit.accessByProduct?.[product];
    requireValue(actions.get(policy?.gate)?.goalId === kit.featureTemplate.goalId,
      'Critério de acesso ausente para ' + product);
  }
  requireValue(order.size === actions.size-1, 'Existem entradas fora do programa.');
  const sources = Object.fromEntries([...files].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([file,content])=>[file,sha(content)]));
  return {kit, actions, profiles, order, sources, hash:sha(JSON.stringify(sources))};
}

function recordEvent(kit, actions, history, event, base, sources) {
  const path = resolve(root,kit.historySource);
  const pending = path+'.pending';
  // Exclusão entre escritores do kit. Uma operação abandonada exige conciliação.
  const fd = openSync(pending,'wx',0o600);
  let published = false;
  try {
    requireValue(sha(readFileSync(path)) === base.historySha256, 'Histórico alterado. Releia a revisão física.');
    for (const [file, digest] of Object.entries(sources)) {
      requireValue(sha(readFileSync(resolve(root,file))) === digest, 'Fonte alterada durante a operação: '+file);
    }
    const updated = proposeEvent(kit, actions, history, event);
    const records = projectHistory(kit,actions,updated);
    const receipt = updated.events.find(e=>e.id===event.id);
    const raw = JSON.stringify(updated,null,2)+'\n';
    if (updated !== history) {
      writeFileSync(fd,raw);
      fsyncSync(fd);
      renameSync(pending,path);
      published = true;
    }
    const opening = updated.events.find(e=>e.blockId===receipt.blockId && e.type==='bloqueio');
    return {...base, mode:'kit', recorded:true, changed:updated!==history,
      historySha256:published ? sha(raw) : base.historySha256, receipt,
      blockedCards:[...records].filter(([,r])=>r.blockers.length).map(([id])=>id),
      cards:opening.cards.map(id=>({id, ...records.get(id)}))};
  } finally {
    closeSync(fd);
    if (!published) unlinkSync(pending);
  }
}

function preview() {
  const {values} = parseArgs({options:{card:{type:'string'}, manifest:{type:'boolean'}, expected:{type:'string'},
    history:{type:'boolean'}, 'propose-event':{type:'string'}, 'record-event':{type:'string'},
    step:{type:'string'}}});
  const operation = values['record-event'] ?? values['propose-event'];
  requireValue([values.manifest, values.history, values['record-event'], values['propose-event'], values.step]
    .filter(v=>v!==undefined).length <= 1 && (values.card === undefined || (operation===undefined && !values.manifest)),
    'Selecione uma operação por chamada.');
  requireValue(values.step === undefined || values.card, 'Informe --card ID para preparar a etapa.');
  const {kit, actions, profiles, order, sources, hash} = prepare();
  requireValue(kit.historySource === 'data/cards/orbita/AUD-000/history.json', 'Origem de histórico divergente.');
  // O histórico muda em cada tentativa e tem identidade separada da definição.
  const raw = readFileSync(resolve(root,kit.historySource),'utf8');
  const history = JSON.parse(raw);
  const records = projectHistory(kit, actions, history);
  const projection = id => {
    const record = records.get(id);
    if (!record) return {};
    const {blockState, blockers, events} = record;
    return {blockState, blockers, eventIds:events.map(e=>e.id)};
  };
  const blockedCards = [...records].filter(([,r])=>r.blockers.length).map(([id])=>id);
  const base = {id:kit.id, version:kit.version, sha256:hash, mode:'preview', executor:kit.executor,
    historySource:kit.historySource, historySha256:sha(raw), blockedCards};
  if (values.expected !== undefined && values.expected !== hash) {
    const origin = values.card || kit.id;
    requireValue(actions.has(origin), 'ID desconhecido ' + origin);
    process.exitCode=1;
    return {...base, origin, blockState:'bloqueado', cause:'inconsistencia',
      expected:values.expected, observed:hash, recorded:false,
      reason:'Inconsistência na revisão do kit. Prévia interrompida.',
      nextAction:'Avise o responsável, registre o impedimento pela Orbita e revise a diferença com a fonte física.'};
  }
  if (operation !== undefined) {
    requireValue(operation === base.historySha256, 'Histórico divergente. Releia a revisão física.');
    requireValue(values.expected === hash, 'Forneça --expected com a revisão aceita do kit.');
    const event = JSON.parse(readFileSync(0,'utf8'));
    if (values['record-event'] !== undefined) return recordEvent(kit,actions,history,event,base,sources);
    const proposed = proposeEvent(kit, actions, history, event);
    return {...base, changed:proposed!==history, proposed};
  }
  if (values.history) {
    requireValue(!values.manifest, 'Escolha histórico ou manifesto.');
    if (!values.card) return {...base, ...history, cards:cardIndex(records)};
    requireValue(records.has(values.card), 'Card desconhecido ' + values.card);
    return {...base, id:values.card, ...records.get(values.card)};
  }
  const availableForReview = [...order].filter(id=>records.has(id) && !records.get(id).blockers.length);
  if (values.manifest) return {...kit, ...base, availableForReview, sources, profiles:Object.fromEntries(profiles),
    goals:kit.goals.map(g=>({...g,cards:g.cards.map(c=>({...c,...projection(c.id)}))})),
    order:[...order], entry:kit.id};
  if (!values.card) return {...base, availableForReview, order:[...order].map(id=>{
    const {title,dependsOn,profile}=actions.get(id);
    return {id,title,dependsOn,profile,...projection(id)};
  })};
  const item=actions.get(values.card);
  requireValue(item, 'ID desconhecido ' + values.card);
  const profile=profiles.get(item.profile || kit.coordinator);
  const parts=[item.prompt, item.accept && 'Aceite\n'+item.accept, 'Aplicar as regras da Orbita e registrar o recibo no Workspace.'];
  const state = projection(item.id);
  if (values.step !== undefined) {
    requireValue(values.expected === hash && values.step === base.historySha256, 'Revalide o kit e o histórico antes da etapa.');
    requireValue(item.goalId, 'Selecione o ID de um Card para preparar a etapa.');
    if (state.blockers.length) {
      process.exitCode=2;
      return {...base, id:item.id, goal:item.goalId, ...state, dispatchBlocked:true};
    }
  }
  if (state.blockers?.length) {
    parts.length=0;
    parts.unshift(...state.blockers.map(({opening:b,resolution})=>[
      (resolution ? 'AGUARDANDO RETOMADA' : 'BLOQUEADO')+' · '+b.blockId+' · '+b.origin+' · '+b.causes.join(', '),
      b.reason, b.impact, 'Responsável · '+b.owner, b.question,
      'Próxima ação · '+b.nextAction, 'Retomar quando · '+b.resumeWhen,
      'Último passo seguro · '+b.checkpoint, resolution && 'Aguardando retomada · '+resolution.outcome
    ].filter(Boolean).join('\n')));
  }
  if (item.id === kit.id) {
    parts.push('Programa físico em data/cards/orbita/AUD-000/current.json. Use os Cards e critérios dessa versão. Comece por AUD-070-C01 e acompanhe os pré-requisitos pelo grafo da Orbita.');
    parts.push(...kit.goals.map(g=>g.id+' · '+g.title));
  }
  else if (!item.goalId) parts.push(...item.dependsOn.map(id=>id+' · '+actions.get(id).title));
  if (!state.blockers?.length && item.automation) parts.push(...profiles.get(item.automation).commands);
  const gate = Object.entries(kit.accessByProduct).find(([,policy])=>policy.gate===item.id);
  const applies = [kit.id, 'AUD-010-C01', 'AUD-050', 'AUD-090-C01'].includes(item.id) ||
    item.goalId === kit.featureTemplate.goalId;
  const accessByProduct = gate ? Object.fromEntries([gate]) : kit.accessByProduct;
  if (applies && !state.blockers?.length) {
    parts.push('A conta ROOT indicada pelo operador é comum aos ambientes autorizados. Autentique no ambiente alvo, confira o papel efetivo e isole a sessão. Use referências de segredo no host. Preserve a validação própria de cada papel.');
    for (const policy of Object.values(accessByProduct)) {
      const criterion=actions.get(policy.gate);
      if (criterion.id !== item.id) parts.push(criterion.id+' · '+criterion.title+'\n'+criterion.accept);
    }
  }
  const useTemplate = item.goalId === kit.featureTemplate.goalId && !gate && !state.blockers?.length;
  if (useTemplate) parts.push(kit.featureTemplate.test.prompt);
  parts.push('Prévia do kit ' + hash + '. Confira o vínculo ao projeto, revisão, permissões e escopo no Workspace antes do despacho.');
  return {...base, id:item.id, program:kit.id, goal:item.goalId || item.id,
    ...(item.goalId ? {dispatchBlocked:state.blockers.length>0} : {}),
    ...state,
    definition:'data/cards/orbita/AUD-000/current.json',
    sourcePolicy:{authority:kit.authority, onInconsistency:kit.onInconsistency},
    ...(applies ? {accessByProduct, operatorAuth:kit.operatorAuth} : {}),
    ...(useTemplate ? {featureTemplate:kit.featureTemplate} : {}),
    dependsOn:kit.goals.find(g=>g.id===item.id)?.dependsOn ?? item.dependsOn,
    title:item.id+' · '+item.title, description:parts.filter(Boolean).join('\n\n'),
    requestedProfile:state.blockers?.length ? null : profile, contextSource:kit.knowledgeSource,
    children:item.id===kit.id ? kit.goals.map(g=>g.id) : item.goalId ? [] : item.dependsOn};
}

try {
  console.log(JSON.stringify(preview(),null,2));
} catch (error) {
  console.error('AUD-000 · prévia interrompida · '+error.message);
  process.exitCode=1;
}
