import type {PluginDefinition} from './contract';

export const webhooksPlugin: PluginDefinition = {
  id: "webhooks", name: "Webhooks", version: "1.0.0", scope: "workspace", configurable: true,
  description: "Assinaturas HTTPS para eventos genéricos da Orbita e eventos de domínio declarados por plugins.",
  capabilities: [{ id: "webhooks.manage", name: "Administrar webhooks", permissions: ["webhooks.manage"] }],
  handlesRoute: (path) => /^\/workspaces\/[^/]+\/webhooks(?:\/|$)/.test(path),
  routePermission: (path) => /^\/workspaces\/[^/]+\/webhooks/.test(path) ? "webhooks.manage" : null,
};
