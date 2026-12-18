// This is the public mutation contract, not the database row shape.
export function createOrbitArchitecture<T extends readonly string[]>(boardCreate:T) {
  return {
  version: 1,
  reference: 'Orbit',
  checklistPerCard: 1,
  cardInterface: {
    execution: 'prompt-runs',
    promptRunFields: ['instruction', 'multiple_agents'],
    contexts: 'card-contexts',
    contextHierarchy: 'primary-parent-tree-with-independent-contexts',
    obsoletePanels: ['Execução opcional', 'Contexto', 'Limites de alteração', 'Integrações'],
    executionConfiguration: 'backend',
  },
  cardAiModes: { bypass: 'Permissivo', planning: 'Planejamento', question: 'Questionar' },
  promptRunAnswer: ['answer'],
  promptRunExecute: ['instruction', 'multiple_agents', 'workspace_mode', 'request_key'],
  promptWaitingStatus: 'waiting_answer',
  cardPlugins: {endpoint:'/cards/:id/plugins',selection:['plugins'],fieldsEndpoint:'/cards/:id/plugins/:pluginId/fields',default:'basic',contribution:'cardLayouts',dependencies:true},
  cardCreate: ['title', 'position', 'card_type_id'],
  cardUpdate: ['expected_card_revision', 'title', 'description', 'list_id', 'position', 'kind', 'target_board_id', 'link_url', 'mirror_expanded', 'start_date', 'due_date', 'reminder_minutes', 'recurrence', 'schedule', 'schedule_start_at', 'schedule_end_at', 'schedule_all_day', 'schedule_time_zone'],
  boardCreate,
  listCreate: ['title', 'position', 'parent_list_id'],
  checklistCreate: ['title', 'source_id'],
  checklistItemCreate: ['text'],
  checklistConvert: ['list_id'],
  contexts: ['ids'],
  executionContext: ['knowledge','rules','cards','files','instructions','include_agents_md','write_scope'],
  } as const;
}


export function orbitFieldError(input:unknown,allowed:readonly string[]){
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {message:'Informe um objeto válido.',plain:true};
  const unknown = Object.keys(input).filter(key => !allowed.includes(key));
  return unknown.length ? {message:`Campos fora da arquitetura do Orbit: ${unknown.join(', ')}. Campos aceitos: ${allowed.join(', ')}.`,plain:false} : null;
}
