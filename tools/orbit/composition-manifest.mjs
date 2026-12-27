import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';

const expectedStages = ['dev','hom','prod'];
export const nativeComponents=Object.freeze(['core','forge','workspace']);
const safeName = /^[a-z][a-z0-9-]*$/;

export function githubRemote(owner,id,protocol='ssh'){
  if(!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(owner)||!safeName.test(id)||!['ssh','https'].includes(protocol))
    throw Error('Identidade GitHub inválida');
  return (protocol==='ssh'?'git@github.com:':'https://github.com/')+owner+'/'+id+'.git';
}
function validRemote(url,id){
  if(url===null)return true;
  const match=typeof url==='string'&&url.match(/^(git@github\.com:|https:\/\/github\.com\/)([a-zA-Z0-9-]+)\//);
  if(!match)return false;
  return url===githubRemote(match[2],id,match[1].startsWith('git@')?'ssh':'https');
}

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
        !validRemote(component.remote,component.id) || component.state !== 'planned' || !Array.isArray(component.sourceRoots) ||
        !component.sourceRoots.length || component.sourceRoots.some(path => !path || path.startsWith('/') || path.split('/').includes('..')))
      throw new Error(`Contrato de checkout inválido em ${component.id}`);
    const branches = component.branches;
    if (!branches || expectedStages.some(stage => branches[stage] !== (stage === 'prod' ? component.id : `${component.id}-${stage === 'hom' ? 'hom' : 'dev'}`)))
      throw new Error(`Branches incompatíveis em ${component.id}`);
  }
  if (['workspace','forge','core','gastro-oceanica','rumo'].some(id => !ids.has(id))) throw new Error('Componentes exigidos ausentes');
  if (JSON.stringify([...environments].sort()) !== JSON.stringify(['core','gastro-oceanica','orbit','orbit-dev','rumo']))
    throw new Error('Mapeamento de projetos de ambiente divergente');
  const dispatch=manifest.dispatch;
  if (dispatch?.surface !== 'workspace' || dispatch.executor !== 'forge' || dispatch.hostStage !== 'prod' ||
      dispatch.targetStage !== 'dev' || dispatch.homologation !== 'validation-only' ||
      !isDeepStrictEqual(dispatch.nativeComponents,nativeComponents) ||
      !isDeepStrictEqual(dispatch.goal,{writeScope:'goal-branch',baseStages:['dev','hom'],integrationStage:'dev'}))
    throw new Error('Roteamento de desenvolvimento inválido');
  if (manifest.promotion?.authority !== 'control' || manifest.promotion.approvalRequired !== true ||
      JSON.stringify(manifest.promotion.path) !== JSON.stringify(expectedStages)) throw new Error('Promoção exige autorização do Control');
  return manifest;
}

export function loadComposition(root = process.cwd()) {
  return validateComposition(JSON.parse(readFileSync(resolve(root, 'orbit.composition.json'), 'utf8')));
}
