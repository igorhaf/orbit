import { PluginActionContext, PluginDefinition } from '../plugins/contract';
import { defineAction, defineCapability, definePlugin } from '../plugins/sdk';

import type { Input } from '../ports/planner';
import type { PlannerPlugin } from '../adapters/planner';
export { PlannerPlugin } from '../adapters/planner';
export { PlannerController } from '../api/planner.controller';
const object = (required: string[], properties: Record<string, unknown>) => ({
  type: 'object',
  required,
  properties,
  additionalProperties: false,
});
const string = { type: 'string', minLength: 1 };
export const plannerPluginDefinition = (planner: PlannerPlugin): PluginDefinition =>
  definePlugin({
    id: 'planner',
    name: 'Planner',
    version: '1.0.0',
    scope: 'account',
    capabilities: [
      defineCapability({ id: 'plan.read', name: 'Consultar planejamento', permissions: ['plan.read'] }),
      defineCapability({ id: 'plan.write', name: 'Reservar tempo', permissions: ['plan.write'] }),
      ...(planner.aiEnabled
        ? [defineCapability({ id: 'plan.suggest', name: 'Sugerir horários', permissions: ['plan.suggest'] })]
        : []),
    ],
    actions: [
      defineAction({
        id: 'list_blocks',
        name: 'Listar blocos',
        requiredCapabilities: ['plan.read'],
        inputSchema: object([], { boardId: string }),
        execute: async (input: Input, context: PluginActionContext) => {
          if (!context.userId) throw new Error('Usuário obrigatório.');
          return {
            type: 'planner',
            label: 'Planejamento',
            value: await planner.workspace(
              context.userId,
              typeof input.boardId === 'string' ? input.boardId : undefined,
            ),
          };
        },
      }),
      defineAction({
        id: 'create_block',
        name: 'Criar bloco de foco',
        requiredCapabilities: ['plan.write'],
        inputSchema: object(['title', 'starts_at', 'ends_at'], {
          title: string,
          starts_at: string,
          ends_at: string,
          card_id: string,
        }),
        execute: async (input: Input, context: PluginActionContext) => {
          if (!context.userId) throw new Error('Usuário obrigatório.');
          return { type: 'planner', label: 'Bloco de foco', value: await planner.createFocus(context.userId, input) };
        },
      }),
      ...(planner.aiEnabled
        ? [
            defineAction({
              id: 'suggest_schedule',
              name: 'Sugerir planejamento',
              requiredCapabilities: ['plan.suggest'],
              inputSchema: object(['mode'], {
                mode: { type: 'string', enum: ['smart_schedule', 'plan_my_day', 'daily_schedule'] },
              }),
              execute: async (input: Input, context: PluginActionContext) => {
                if (!context.userId) throw new Error('Usuário obrigatório.');
                return { type: 'planner', label: 'Sugestões', value: await planner.aiSchedule(context.userId, input) };
              },
            }),
          ]
        : []),
    ],
    contributions: { notifications: [{ id: 'due', label: 'Alertas de prazo e agenda' }] },
  });
