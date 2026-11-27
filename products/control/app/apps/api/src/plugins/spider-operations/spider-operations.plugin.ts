import type { PluginDefinition } from '../contract';

/** Control-only read surface for spider jobs owned and executed by Forge. */
export const spiderOperationsPlugin: PluginDefinition = {
  id: 'spider-operations',
  name: 'Rastreios externos',
  version: '0.1.0',
  parentPlugin: 'control-console',
  dependencies: ['control-console'],
  scope: 'account',
  configurable: false,
  description: 'Acompanha jobs de spider do Forge e solicita ações operacionais autorizadas.',
  coreCompatibility: { minVersion: '1.0.0', maxExclusive: '2.0.0', pluginApiVersion: 1 },
  capabilities: [
    { id: 'spider-operations.read', name: 'Consultar rastreios externos', permissions: ['environments.read'] },
    { id: 'spider-operations.manage', name: 'Solicitar intervenção de rastreio', permissions: ['environments.manage'] },
  ],
  handlesRoute: path => /^\/spider-operations(?:\/|$)/.test(path),
  routePermission: (_path, method) => ['GET', 'HEAD'].includes(method) ? 'environments.read' : 'environments.manage',
};
