import { definePlugin } from '../sdk';
import { inheritedCoreCompatibility } from '../core-compatibility';
import type { PluginDefinition } from '../contract';

import {EXTERNAL_PROJECT_SPIDER_ID,externalProjectSpiderCapabilities} from './spider-contract';
export {EXTERNAL_PROJECT_SPIDER_ID} from './spider-contract';
export const externalProjectSpiderPlugin: PluginDefinition = definePlugin({
  id: EXTERNAL_PROJECT_SPIDER_ID,
  name: 'Rastreio de projetos externos',
  version: '1.0.0',
  coreCompatibility: inheritedCoreCompatibility,
  scope: 'workspace',
  description: 'Rastreia somente páginas públicas autorizadas, preserva evidências limitadas e mantém demandas em revisão humana.',
  handlesRoute: path => path === '/external-project-spider' || path.startsWith('/external-project-spider/'),
  routePermission: (_path, method) => `plugin.${EXTERNAL_PROJECT_SPIDER_ID}.${['GET', 'HEAD'].includes(method) ? 'read' : 'write'}`,
  capabilities: externalProjectSpiderCapabilities,
});
