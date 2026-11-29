import type { PluginDefinition } from '../contract';
import { inheritedCoreCompatibility } from '../core-compatibility';

export const environmentManagementPlugin: PluginDefinition = {
  id: 'environment-management',
  name: 'Gestão de ambientes',
  version: '1.0.0',
  dependencies: ['delivery'],
  coreCompatibility: inheritedCoreCompatibility,
  capabilities: [
    { id: 'environments.read', name: 'Consultar ambientes e compatibilidade', permissions: ['environments.read'] },
    { id: 'environments.manage', name: 'Preparar, validar e publicar atualizações de ambientes', permissions: ['environments.manage'] },
  ],
};
