/** Runtime-selected module paths are explicit contracts shared by the loader
 * and the dependency inventory. Candidate edges are not eager runtime imports. */
export const runtimeModuleDependencies=Object.freeze([
  ...['knowledge-lexical','knowledge-record-contract'].map(key=>Object.freeze({source:'tools/orbit/core-knowledge.mjs',
    key,relativeTo:'core',target:'src/execution/'+key+'.js'})),
  Object.freeze({source:'tools/orbit/runtime-health.mjs',key:'migration-equivalence',relativeTo:'runtime',target:'apps/api/src/migration-equivalence.ts'}),
  Object.freeze({source:'tools/orbit/runtime-health.mjs',key:'workspace-registry',relativeTo:'workspace',target:'apps/api/src/plugins/environment-management/runtime/model.ts'}),
]);

export function runtimeModulePath(key,runtime){
  const declaration=runtimeModuleDependencies.find(item=>item.key===key);
  if(!declaration)throw new Error('Unknown declared runtime module.');
  if(declaration.relativeTo==='workspace'&&
     (runtime?.id!=='prod'||!['workspace/app','products/workspace'].includes(runtime.app)))throw Error('Invalid Workspace module host.');
  if(declaration.relativeTo==='core'){
    if(!['packages/orbit-core','products/core'].includes(runtime?.path)||runtime.id!=='@orbit/core-source')throw Error('Invalid Core source.');
    return runtime.path+'/'+declaration.target;
  }
  if(!runtime||typeof runtime.app!=='string')throw new Error('A runtime is required for this declared module.');
  return `${runtime.app}/${declaration.target}`;
}

export function runtimeModuleCandidates(source,key,config){
  const declaration=runtimeModuleDependencies.find(item=>item.source===source&&item.key===key);
  if(!declaration)return null;
  const hosts=declaration.relativeTo==='core'?(config.sharedPackages??[]).filter(p=>p.id==='@orbit/core-source'):
    declaration.relativeTo==='workspace'?config.runtimes.filter(r=>r.id==='prod'):config.runtimes;
  return hosts.map(runtime=>runtimeModulePath(key,runtime));
}
