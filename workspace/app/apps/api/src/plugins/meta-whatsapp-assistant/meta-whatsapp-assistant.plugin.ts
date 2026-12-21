import { PluginDefinition } from '../contract';
import { PLUGIN_ID, WEBHOOK } from '../../domain/whatsapp';
export { META_WHATSAPP_OPERATIONS, type MetaWhatsAppOperations } from '../../ports/whatsapp';
export { MetaWhatsAppAssistantService } from '../../adapters/whatsapp';
export { MetaWhatsAppAssistantController } from '../../api/whatsapp.controller';
export const metaWhatsAppAssistantPlugin: PluginDefinition = {
  id: PLUGIN_ID,
  parentPlugin: 'ai',
  dependencies: ['ai'],
  name: 'WhatsApp · Assistente do Rumo',
  version: '1.0.0',
  scope: 'account',
  configurable: true,
  description: 'Conversa assistiva e ações organizacionais do Rumo por WhatsApp Cloud API.',
  handlesRoute: (path) => path === WEBHOOK || path.startsWith('/plugins/meta-whatsapp-assistant/'),
  routePermission: (path, method) => (path === WEBHOOK ? null : method === 'GET' ? 'plugins.read' : 'plugins.manage'),
  capabilities: [
    { id: 'whatsapp.assistance', name: 'Assistência do Rumo por WhatsApp', permissions: ['ai.write', 'boards.write'] },
  ],
  contributions: {
    settings: [
      { id: PLUGIN_ID, label: 'WhatsApp · Assistente do Rumo', href: '/plugins?configure=meta-whatsapp-assistant' },
    ],
  },
};
