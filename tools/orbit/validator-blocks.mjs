// A fonte física guarda o impacto no momento do bloqueio, mesmo que o grafo mude depois.
function check(condition, message) {
  if (!condition) throw new Error('Histórico AUD · ' + message);
}

export function affectedCards(actions, origin) {
  check(actions.has(origin), 'Origem desconhecida ' + origin);
  const affected = new Set([origin]);
  for (const action of actions.values()) {
    if (action.goalId === origin || (origin === 'AUD-000' && action.goalId)) affected.add(action.id);
  }
  // Um Goal com aceite impedido afeta quem exige o Goal inteiro.
  // Cards irmãos só entram por dependência ou interrupção explícita do Goal.
  let grew;
  do {
    grew = false;
    for (const action of actions.values()) {
      if (!affected.has(action.id) && action.dependsOn.some(id => affected.has(id))) {
        affected.add(action.id);
        grew = true;
      }
    }
  } while (grew);
  return [...actions.values()].filter(a => a.goalId && affected.has(a.id)).map(a => a.id).sort();
}

const required = {
  bloqueio: ['reason', 'impact', 'owner', 'nextAction', 'resumeWhen', 'checkpoint'],
  resolucao: ['outcome', 'evidenceRef'],
  retomada: ['authorizationRef', 'validationRef', 'resumeFrom']
};

export function projectHistory(kit, actions, history) {
  check(history.schema === 'orbita.validator.history/1' && history.project === kit.project &&
    history.program === kit.id && Array.isArray(history.events), 'Identidade ou formato divergente.');
  const seen = new Set(), issues = new Map(), records = new Map();
  for (const card of actions.values()) {
    if (card.goalId) records.set(card.id, {events:[], blockers:[]});
  }
  for (const event of history.events) {
    const {id, type, blockId, at} = event;
    check(Object.hasOwn(required, type), 'Transição desconhecida.');
    for (const field of ['id','blockId','actorRef','runId','revision', ...required[type]]) {
      check(typeof event[field] === 'string' && event[field].trim(), 'Falta ' + field + ' em ' + id);
    }
    check(!seen.has(id), 'Evento repetido ' + id);
    seen.add(id);
    const timestamp = Date.parse(at);
    check(typeof at === 'string' && Number.isFinite(timestamp) &&
      [at, at.replace(/(T[0-9:]+)Z$/, '$1.000Z')].includes(new Date(timestamp).toISOString()),
      'Data UTC inválida em ' + id);
    let issue = issues.get(blockId);
    if (type === 'bloqueio') {
      check(!issue && actions.has(event.origin), 'Origem ou bloqueio inválido ' + blockId);
      check(Array.isArray(event.causes) && event.causes.length &&
        event.causes.every(c => kit.blockPolicy.causes.includes(c)), 'Causa inválida em ' + id);
      if (event.causes.includes('decisao-pendente')) check(event.question?.trim(), 'Informe a decisão solicitada.');
      if (event.causes.includes('goal-interrompido')) check(!actions.get(event.origin).goalId, 'Identifique o Goal interrompido.');
      check(Array.isArray(event.cards) && event.cards.length && new Set(event.cards).size === event.cards.length &&
        event.cards.every(c => records.has(c)) && (!actions.get(event.origin).goalId || event.cards.includes(event.origin)),
        'Impacto inválido em ' + id);
      issue = {opening:event};
      issues.set(blockId, issue);
    } else {
      check(issue && !issue.resume, 'Impedimento ausente ou já retomado ' + blockId);
      check(Date.parse(at) >= Date.parse((issue.resolution || issue.opening).at), 'Evento fora de ordem ' + id);
      if (type === 'resolucao') {
        check(!issue.resolution, 'Resolução duplicada ' + blockId);
        issue.resolution = event;
      } else {
        check(issue.resolution, 'Retomada exige resolução ' + blockId);
        issue.resume = event;
      }
    }
    for (const card of issue.opening.cards) records.get(card).events.push(event);
  }
  for (const {opening, resolution, resume} of issues.values()) {
    if (resume) continue;
    const current = new Set([...opening.cards, ...affectedCards(actions, opening.origin)]);
    for (const card of current) {
      const record = records.get(card);
      if (!opening.cards.includes(card)) record.events.push(opening, ...(resolution ? [resolution] : []));
      record.blockers.push({origin:opening.origin, inherited:opening.origin !== card, opening, resolution});
    }
  }
  for (const record of records.values()) {
    const {blockers} = record;
    record.blockState = !blockers.length ? 'sem-impedimento-registrado' :
      blockers.some(b => !b.resolution) ? 'bloqueado' : 'aguardando-retomada';
  }
  return records;
}

// Índice derivado para consulta direta no histórico físico. Os eventos preservam a trilha completa.
export function cardIndex(records) {
  const cards = {};
  for (const [id, record] of records) {
    if (!record.events.length) continue;
    cards[id] = {
      blockState: record.blockState,
      active: record.blockers.map(({opening, inherited, resolution})=>({
        blockId: opening.blockId, origin: opening.origin, inherited, causes: opening.causes,
        reason: opening.reason, owner: opening.owner, nextAction: opening.nextAction,
        state: resolution ? 'aguardando-retomada' : 'bloqueado'
      })),
      eventIds: record.events.map(e=>e.id)
    };
  }
  return cards;
}

// O host publica a proposta depois de validar o ator e a revisão esperada.
export function proposeEvent(kit, actions, history, event) {
  check(event && Object.hasOwn(required,event.type), 'Evento inválido.');
  const fields = new Set(['id','type','blockId','at','actorRef','runId','revision', ...required[event.type]]);
  if (event.type === 'bloqueio') {
    for (const key of ['origin','causes','question','evidenceRef','correctionCardId']) fields.add(key);
  }
  check(Object.keys(event).every(key=>fields.has(key)), 'Campo fora do contrato do evento.');
  const previous = history.events.find(e => e.id === event.id);
  if (previous) {
    const same = Object.keys(event).every(k => JSON.stringify(event[k]) === JSON.stringify(previous[k]));
    check(same && Object.keys(previous).every(k => k === 'cards' || Object.hasOwn(event,k)), 'ID reutilizado com conteúdo diferente.');
    return history;
  }
  const next = event.type === 'bloqueio' ? {...event, cards:affectedCards(actions,event.origin)} : event;
  const updated = {...history, events:[...history.events, next]};
  updated.cards = cardIndex(projectHistory(kit, actions, updated));
  return updated;
}
