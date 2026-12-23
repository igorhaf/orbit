import { definePlugin } from '../../sdk';
import { inheritedCoreCompatibility } from '../../core-compatibility';
import type { PluginDefinition } from '../../contract';

export {
  ICLINIC_COMPONENTS,
  ICLINIC_EVIDENCE_CLASSES,
  ICLINIC_REFERENCE,
  validateIclinicDemand,
} from '../../../domain/iclinic-demand';
export const iclinicProjectSpiderPlugin: PluginDefinition = definePlugin({
  id: 'iclinic-project-spider',
  parentPlugin: 'external-project-spider',
  dependencies: ['external-project-spider', 'ai'],
  name: 'Rastreio de referência iClinic',
  version: '1.0.0',
  coreCompatibility: inheritedCoreCompatibility,
  scope: 'workspace',
  description:
    'Subplugin de domínio iClinic; agrupa demandas pelos componentes documentados no projeto Gastro e conserva a classificação de evidência.',
  contributions: {
    navigation: [
      {
        id: 'iclinic-project-spider',
        label: 'Rastreio externo',
        href: '/external-project-spider',
        permission: 'plugin.external-project-spider.read',
        order: 80,
      },
    ],
  },
  capabilities: [
    {
      id: 'iclinic.map',
      name: 'Mapear referência iClinic',
      permissions: ['plugin.iclinic-project-spider.read', 'plugin.iclinic-project-spider.write'],
    },
  ],
});
