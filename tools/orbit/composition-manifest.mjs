import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const expectedStages = ['dev','hom','prod'];
const safeName = /^[a-z][a-z0-9-]*$/;

export function validateComposition(manifest) {
  if (manifest?.schemaVersion !== 1 || manifest.repository?.id !== 'orbit' ||
      manifest.repository.branch !== 'main' || manifest.repository.remote !== 'origin' ||
      manifest.repository.role !== 'supervisor-and-bios') throw new Error('Contrato do repositório principal inválido');
  if (!Array.isArray(manifest.components) || manifest.components.length !== 5) throw new Error('Inventário de componentes incompleto');
  const bindings = {workspace:'orbit',forge:'orbit-dev',core:'core','gastro-oceanica':'gastro-oceanica',rumo:'rumo'};
  const ids = new Set(),environments = new Set();
  for (const component of manifest.components) {
    if (!safeName.test(component.id) || ids.has(component.id)) throw new Error('Identidade de componente inválida ou duplicada');
    ids.add(component.id);
    if (bindings[component.id] !== component.projectEnvironmentId || typeof component.projectEnvironmentId !== 'string' || !safeName.test(component.projectEnvironmentId) || environments.has(component.projectEnvironmentId))
      throw new Error(`Mapeamento de projeto de ambiente inválido em ${component.id}`);
    environments.add(component.projectEnvironmentId);
    if (component.repository !== component.id || component.checkout !== `products/${component.id}` ||
        component.devCheckout !== `products/dev/${component.id}` || component.homCheckout !== `products/hom/${component.id}` ||
        component.remote !== null || component.state !== 'planned' || !Array.isArray(component.sourceRoots) ||
        !component.sourceRoots.length || component.sourceRoots.some(path => !path || path.startsWith('/') || path.split('/').includes('..')))
      throw new Error(`Contrato de checkout inválido em ${component.id}`);
    const branches = component.branches;
    if (!branches || expectedStages.some(stage => branches[stage] !== (stage === 'prod' ? component.id : `${component.id}-${stage === 'hom' ? 'hom' : 'dev'}`)))
      throw new Error(`Branches incompatíveis em ${component.id}`);
  }
  if (['workspace','forge','core','gastro-oceanica','rumo'].some(id => !ids.has(id))) throw new Error('Componentes exigidos ausentes');
  if (JSON.stringify([...environments].sort()) !== JSON.stringify(['core','gastro-oceanica','orbit','orbit-dev','rumo']))
    throw new Error('Mapeamento de projetos de ambiente divergente');
  if (manifest.dispatch?.surface !== 'workspace' || manifest.dispatch.executor !== 'forge' || manifest.dispatch.targetStage !== 'dev')
    throw new Error('Roteamento de desenvolvimento inválido');
  if (manifest.promotion?.authority !== 'control' || manifest.promotion.approvalRequired !== true ||
      JSON.stringify(manifest.promotion.path) !== JSON.stringify(expectedStages)) throw new Error('Promoção exige autorização do Control');
  return manifest;
}

export function loadComposition(root = process.cwd()) {
  return validateComposition(JSON.parse(readFileSync(resolve(root, 'orbit.composition.json'), 'utf8')));
}
