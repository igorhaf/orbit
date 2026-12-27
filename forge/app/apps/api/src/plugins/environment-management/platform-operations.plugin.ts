import type { PluginDefinition } from '../contract';

/** Workspace-only administration UI catalogued by Forge as the source of truth. */
export const platformOperationsPlugin: PluginDefinition = {
  id: 'platform-operations',
  name: 'Operações da plataforma',
  version: '1.2.0',
  parentPlugin: 'environment-management',
  dependencies: ['environment-management'],
  description: 'Painéis administrativos nativos do Workspace para saúde, ambientes, RAG, economia de IA e publicação.',
  contributions: {
    navigation: [
      { id: 'platform-overview', label: 'Visão da plataforma', href: '/overview', permission: 'environments.read', group: { id: 'platform', label: 'Plataforma', order: 89 } },
      { id: 'environments', label: 'Ambientes', href: '/environments', permission: 'environments.read', group: { id: 'platform', label: 'Plataforma', order: 90 } },
      { id: 'environment-provisioning', label: 'Provisionamento', href: '/provisioning', permission: 'environments.manage', group: { id: 'platform', label: 'Plataforma', order: 91 } },
      { id: 'rag-monitoring', label: 'Monitoramento RAG', href: '/rag-monitoring', permission: 'environments.read', group: { id: 'platform', label: 'Plataforma', order: 92 } },
      { id: 'production-pipeline', label: 'Pipeline Forge → Workspace', href: '/release-pipeline', permission: 'environments.manage', group: { id: 'platform', label: 'Plataforma', order: 93 } },
      { id: 'product-repositories', label: 'Repositórios de produtos', href: '/repositories', permission: 'environments.read', group: { id: 'platform', label: 'Plataforma', order: 94 } },
      { id: 'ai-economy', label: 'Economia de IA', href: '/ai-economy', permission: 'environments.read', group: { id: 'platform', label: 'Plataforma', order: 95 } },
      { id: 'spider-operations', label: 'Rastreios externos', href: '/spider-operations', permission: 'environments.read', group: { id: 'platform', label: 'Plataforma', order: 96 } },
      { id: 'architecture', label: 'Arquitetura em tempo real', href: '/architecture', permission: 'environments.read', group: { id: 'platform', label: 'Plataforma', order: 97 } },
    ],
  },
};
