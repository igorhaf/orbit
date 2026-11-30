import { definePlugin } from '../../sdk';
import { inheritedCoreCompatibility } from '../../core-compatibility';
import type { PluginDefinition } from '../../contract';

/** Component labels are copied from the existing Gastro project README; they are work groupings, not claims of verified SaaS behavior. */
export const ICLINIC_COMPONENTS = [
  'prontuário', 'agenda e consultas', 'pacientes e cadastros', 'unidades e grupos',
  'profissionais e equipe', 'perfis e permissões', 'modelos e documentos',
  'comunicação', 'gestão financeira', 'estoque', 'relatórios',
] as const;

export const ICLINIC_EVIDENCE_CLASSES = ['observed', 'inferred', 'gap'] as const;

export const ICLINIC_REFERENCE = {
  readme: 'workspace/app/docs/projects/products/gastro-oceanica/README.md',
  featureDocs: 'products/gastro-oceanica/app/docs/features/',
  catalog: '91_REGRAS_NEGOCIO/catalogo.md (mapeamento local iClinic citado no README; conteúdo não embutido no runtime)',
  rule: 'Classificações observadas, inferidas e lacunas permanecem distintas. Não atribuir certeza à UI nem criar regra clínica, financeira ou legal sem evidência.',
} as const;

export const iclinicProjectSpiderPlugin: PluginDefinition = definePlugin({
  id: 'iclinic-project-spider',
  parentPlugin: 'external-project-spider',
  dependencies: ['external-project-spider', 'ai'],
  name: 'Rastreio de referência iClinic',
  version: '1.0.0',
  coreCompatibility: inheritedCoreCompatibility,
  scope: 'workspace',
  description: 'Subplugin de domínio iClinic; agrupa demandas pelos componentes documentados no projeto Gastro e conserva a classificação de evidência.',
  contributions: {
    navigation: [{
      id: 'iclinic-project-spider',
      label: 'Rastreio externo',
      href: '/external-project-spider',
      permission: 'plugin.external-project-spider.read',
      order: 80,
    }],
  },
  capabilities: [{ id: 'iclinic.map', name: 'Mapear referência iClinic', permissions: ['plugin.iclinic-project-spider.read', 'plugin.iclinic-project-spider.write'] }],
});

export function validateIclinicDemand(value: Record<string, unknown>, allowedEvidenceIds: ReadonlySet<string>) {
  if (Object.keys(value).some(key => !['category', 'classification', 'title', 'description', 'evidence_note', 'source_evidence_ids'].includes(key))) return false;
  const category = value.category;
  const classification = value.classification;
  const sourceIds = value.source_evidence_ids;
  if (typeof value.title !== 'string' || !value.title.trim() || value.title.length > 180) return false;
  if (typeof value.description !== 'string' || !value.description.trim() || value.description.length > 5000) return false;
  if (typeof category !== 'string' || !(ICLINIC_COMPONENTS as readonly string[]).includes(category)) return false;
  if (typeof classification !== 'string' || !(ICLINIC_EVIDENCE_CLASSES as readonly string[]).includes(classification)) return false;
  if (!Array.isArray(sourceIds) || sourceIds.length > 10 || sourceIds.some(id => typeof id !== 'string' || !allowedEvidenceIds.has(id))) return false;
  if (classification === 'observed' && sourceIds.length === 0) return false;
  if (typeof value.evidence_note !== 'string' || value.evidence_note.length > 1000) return false;
  return true;
}
