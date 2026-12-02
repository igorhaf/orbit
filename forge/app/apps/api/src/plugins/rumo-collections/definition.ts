import type { PluginDefinition } from '../contract';

/** Rumo-specific composition of the shared Collections capability. */
export const rumoCollectionsPlugin: PluginDefinition = {
  id: 'rumo-collections',
  name: 'Coleções do Rumo',
  version: '1.0.0',
  parentPlugin: 'collections',
  dependencies: ['collections'],
  description: 'Experiência de Coleções própria do Rumo, desacoplada do shell compartilhado.',
  contributions: {
    navigation: [{
      id: 'rumo-collections',
      label: 'Coleções',
      href: '/rumo/collections',
      permission: 'plugin.collections.read',
    }],
  },
};
