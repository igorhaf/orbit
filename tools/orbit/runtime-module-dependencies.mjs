/** Runtime-selected module paths are explicit contracts shared by the loader
 * and the dependency inventory. Candidate edges are not eager runtime imports. */
export const runtimeModuleDependencies=Object.freeze([
  Object.freeze({source:'tools/orbit/runtime-health.mjs',key:'migration-equivalence',relativeTo:'runtime',target:'apps/api/src/migration-equivalence.ts'}),
  Object.freeze({source:'tools/orbit/runtime-health.mjs',key:'workspace-registry',relativeTo:'root',target:'workspace/app/apps/api/src/plugins/environment-management/runtime/model.ts'}),
]);

export function runtimeModulePath(key,runtime){
  const declaration=runtimeModuleDependencies.find(item=>item.key===key);
  if(!declaration)throw new Error('Unknown declared runtime module.');
  if(declaration.relativeTo==='root')return declaration.target;
  if(!runtime||typeof runtime.app!=='string')throw new Error('A runtime is required for this declared module.');
  return `${runtime.app}/${declaration.target}`;
}

export function runtimeModuleCandidates(source,key,config){
  const declaration=runtimeModuleDependencies.find(item=>item.source===source&&item.key===key);
  if(!declaration)return null;
  return declaration.relativeTo==='root'?[runtimeModulePath(key)]:config.runtimes.map(runtime=>runtimeModulePath(key,runtime));
}
