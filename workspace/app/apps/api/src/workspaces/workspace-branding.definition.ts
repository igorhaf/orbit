import type {PluginDefinition} from '../plugins/contract';

export const workspaceBrandingPlugin: PluginDefinition = {
  id: 'workspace-branding', name: 'Identidade visual de workspace', version: '1.0.0', scope: 'workspace',
  handlesRoute: path => path === '/public/workspace-branding/host',
  routePermission: (_path, method) => method === 'GET' ? null : 'root.only',
};

