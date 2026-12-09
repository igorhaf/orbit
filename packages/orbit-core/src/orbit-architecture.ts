// Runtime identity is supplied by the host in production. The package copy is
// only used by host-neutral tests and fails closed when no test runtime exists.
export const orbitContextRuntime = process.env.ORBIT_TEST_RUNTIME || 'unknown';
export const orbitProductName = 'Orbita';

class OrbitArchitectureInputError extends Error {
  readonly status = 400;
  getStatus() { return this.status; }
}

// This is the public mutation contract, not the database row shape.
export const orbitArchitecture = {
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
  boardCreate: ['title', 'background', 'workspace_id', 'project_environment_id', 'project_environment_name'],
  listCreate: ['title', 'position', 'parent_list_id'],
  checklistCreate: ['title', 'source_id'],
  checklistItemCreate: ['text'],
  checklistConvert: ['list_id'],
  contexts: ['ids'],
  executionContext: ['knowledge','rules','cards','files','instructions','include_agents_md','write_scope'],
} as const;

export function assertOrbitFields(input: unknown, allowed: readonly string[]) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new OrbitArchitectureInputError('Informe um objeto válido.');
  const unknown = Object.keys(input).filter(key => !allowed.includes(key));
  if (unknown.length) throw new OrbitArchitectureInputError(`Campos fora da arquitetura do Orbit: ${unknown.join(', ')}. Campos aceitos: ${allowed.join(', ')}.`);
}

export { orbitArchitecturePrompt } from './orbit-architecture-prompt';
