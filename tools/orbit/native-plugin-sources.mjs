// The host paths are physical projections. Look up the canonical source
// using both the runtime and the path, including host-specific variants.
import {readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {loadNativeDevConfig} from './workspace-config.mjs';
import {safePath} from './shared.mjs';

const hosts = {dev:'forge',prod:'workspace'};
const directories = ['apps/api/src/plugins','apps/web/plugins'];
const isPlugin = target => directories.some(base=>target.startsWith(base+'/'));

export function pluginSources(root,config) {
  const native = config.sharedPackages.find(pkg=>pkg.id==='@orbit/native-source');
  if(!native) return [];
  const rows=[];
  for(const runtime of config.runtimes.filter(r=>Object.hasOwn(hosts,r.id))){
    const owners=new Map();
    const host=hosts[runtime.id];
    for(const pkg of config.sharedPackages){
      for(const {source,target,runtimes} of pkg.files){
        if(!isPlugin(target)||runtimes&&!runtimes.includes(runtime.id))continue;
        if(owners.has(target))throw Error('Mais de uma origem para '+host+'/'+target);
        if(pkg===native){
          const [base,feature,layer,variant,...tail]=source.split('/');
          const expected=target.startsWith('apps/web/')?'web':'api';
          const scope=runtimes?.length===2?'shared':host;
          if(base!=='plugins'||!feature||layer!==expected||variant!==scope||!tail.length)
            throw Error('Organização inválida do plugin nativo em '+source);
        }
        owners.set(target,{host,target,owner:pkg.id,source:join(pkg.path,source)});
      }
    }
    for(const base of directories){
      const path=safePath(root,join(runtime.app,base));
      for(const entry of readdirSync(path,{recursive:true,withFileTypes:true})){
        if(entry.isDirectory())continue;
        const target=join(base,entry.parentPath.slice(path.length),entry.name);
        if(!entry.isFile()||!owners.has(target))throw Error('Arquivo de plugin sem origem versionada em '+host+'/'+target);
        rows.push(owners.get(target));
        owners.delete(target);
      }
    }
    if(owners.size)throw Error('Projeção ausente em '+host+'/'+owners.keys().next().value);
  }
  return rows;
}

if(process.argv[1]===import.meta.filename){
  const root=resolve(import.meta.dirname,'../..');
  const rows=pluginSources(root,loadNativeDevConfig(root));
  const filter=process.argv[2];
  console.log(JSON.stringify(filter ? rows.filter(row=>row.source.includes('/'+filter+'/')) : rows,null,2));
}
