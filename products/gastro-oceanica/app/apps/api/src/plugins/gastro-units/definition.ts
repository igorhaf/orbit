import type { PluginDefinition } from '../contract';

export const gastroUnitsPlugin: PluginDefinition = {
  id: 'gastro-units', name: 'Unidades', version: '1.0.0', scope: 'workspace', configurable: true,
  description: 'Unidades e filiais da Gastro Oceânica, apoiadas nos escopos internos de workspace.',
  parentPlugin: 'workspaces', dependencies: ['workspaces'],
  handlesRoute: path => path === '/units' || path.startsWith('/units/'),
  routePermission: () => null,
  coreCompatibility: { minVersion: '1.0.0', maxExclusive: '2.0.0', pluginApiVersion: 1 },
  capabilities: [{ id: 'gastro-units.read', name: 'Visualizar unidades', permissions: ['gastro-units.read'] }],
};
