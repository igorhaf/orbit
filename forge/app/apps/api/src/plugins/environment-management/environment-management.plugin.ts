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
  configuration: [
    { key: 'ORBIT_ENVIRONMENT_CATALOG', label: 'Catálogo local de ambientes', secret: false },
    { key: 'ORBIT_ENVIRONMENT_STATE_DIR', label: 'Diretório local de operações', secret: false },
    { key: 'ORBIT_SPIDER_FORGE_API_URL', label: 'API operacional do Forge', secret: false },
    { key: 'ORBIT_SPIDER_FORGE_API_TOKEN', label: 'Token de serviço para rastreios no Forge', secret: true },
  ],
  capabilities: [
    { id: 'environments.read', name: 'Consultar ambientes e compatibilidade', permissions: ['environments.read'] },
    { id: 'environments.manage', name: 'Preparar, validar e publicar atualizações de ambientes', permissions: ['environments.manage'] },
  ],
};
