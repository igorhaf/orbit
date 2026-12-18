import {environmentManagementConfiguration} from './environment-management-config';
import type { PluginDefinition } from '../contract';
import { inheritedCoreCompatibility } from '../core-compatibility';

export const environmentManagementPlugin: PluginDefinition = {
  id: 'environment-management',
  name: 'Operações da plataforma',
  version: '1.1.0',
  description: 'Inventário, monitoramento, provisionamento e pipeline no runtime Workspace.',
  coreCompatibility: inheritedCoreCompatibility,
  handlesRoute: path => /^\/(?:environment-management|spider-operations)(?:\/|$)/.test(path),
  routePermission: (_path, method) => ['GET', 'HEAD'].includes(method) ? 'environments.read' : 'environments.manage',
  configuration: environmentManagementConfiguration,
  capabilities: [
    { id: 'environments.read', name: 'Consultar ambientes e compatibilidade', permissions: ['environments.read'] },
    { id: 'environments.manage', name: 'Preparar, validar e publicar atualizações de ambientes', permissions: ['environments.manage'] },
  ],
};
