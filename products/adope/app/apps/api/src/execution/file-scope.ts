import {currentWorkspaceWriteLease,assertWorkspaceWriteCoverage} from './workspace-coordinator';
import {chmod,lstat,mkdir,readFile,readdir,readlink,rm,stat,symlink,writeFile} from 'node:fs/promises';
import {dirname,isAbsolute,join,relative,resolve} from 'node:path';

type Entry={kind:'file';body:Buffer;mode:number}|{kind:'link';target:string};
const generated=new Set(['node_modules','.git','dist','build']);
const generatedPart=(part:string)=>generated.has(part)||part.startsWith('.next');
const runtimeRoot='(?:(?:dev|prod|forge|workspace|safdoulas|suinda|rumo|gastro-oceanica)/app/|products/[a-z0-9][a-z0-9_-]*/app/)?';
const operationalOrbit=new RegExp(`^${runtimeRoot}\\.orbit/(?:cache|local|sessions|validations/artifacts)(?:/|$)`);
const operationalData=/^(?:(?:dev|prod|forge|workspace|safdoulas|suinda|rumo|gastro-oceanica)\/data|products\/[a-z0-9][a-z0-9_-]*\/data|control\/(?:state|backups|snapshots))(?:\/|$)/;
const operationalPath=(path:string)=>operationalOrbit.test(path)||operationalData.test(path);
export function validateWriteScope(value:unknown):string[]{
  if(!Array.isArray(value)||value.length>100||value.some(path=>typeof path!=='string'||!path||path.length>1000||isAbsolute(path)||path.includes('\\')||operationalPath(path)||path.split('/').some(part=>!part||part==='.'||part==='..'||generatedPart(part))||/(^|\/)(\.env(?:\..*)?|\.ssh|\.codex|credentials(?:\..*)?|auth\.json)(\/|$)/i.test(path)))throw new Error('Escopo de escrita inválido. Informe arquivos relativos e não reservados.');
  return [...new Set(value)] as string[];
}

// Compare the working tree, not just CLI events: shell writes must be checked too.
export async function captureFileScope(root:string,allowed:string[]){
  const lease=currentWorkspaceWriteLease();
  if(lease)await assertWorkspaceWriteCoverage(root);
  const scope=new Set(validateWriteScope(allowed));
  for(const path of scope){
    const parts=path.split('/');
    for(let index=0;index<parts.length;index++){
      let entry;
      try{entry=await lstat(join(root,...parts.slice(0,index+1)))}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')break;throw error}
      if(entry.isSymbolicLink()||(index===parts.length-1&&entry.isDirectory()))throw new Error(`Escopo de escrita inválido: informe arquivos sem links simbólicos: ${path}.`);
    }
  }
  async function snapshot(){
    await lease?.assertActive();
    const files=new Map<string,Entry>();let bytes=0;
    async function walk(directory:string){
      for(const entry of await readdir(directory,{withFileTypes:true})){
        const path=join(directory,entry.name),key=relative(root,path).split('\\').join('/');
        if(entry.isDirectory()&&generatedPart(entry.name)||entry.name.endsWith('.tsbuildinfo')||entry.name==='next-env.d.ts'||operationalPath(key))continue;
        if(entry.isDirectory())await walk(path);
        else if(entry.isSymbolicLink())files.set(key,{kind:'link',target:await readlink(path)});
        else if(entry.isFile()){const body=await readFile(path);bytes+=body.length;if(bytes>100*1024*1024)throw new Error('Projeto excede 100 MB para verificação de escopo; exclua apenas diretórios de build ou dependências.');files.set(key,{kind:'file',body,mode:(await stat(path)).mode})}
      }
    }
    await walk(root);await lease?.assertActive();return files;
  }
  const before=await snapshot();
  async function changes(){
    const after=await snapshot();
    const changed=[...new Set([...before.keys(),...after.keys()])].filter(path=>{
      const a=before.get(path),b=after.get(path);
      return !a||!b||a.kind!==b.kind||(a.kind==='file'&&b.kind==='file'?a.mode!==b.mode||!a.body.equals(b.body):a.kind==='link'&&b.kind==='link'&&a.target!==b.target);
    });
    return changed;
  }
  async function restore(paths:string[]){
    if(!paths.length)return;
    if(lease){
      await lease.assertActive();
      lease.poison('Conflito de autoria na restauração do workspace.');
      throw new Error(`Conflito de autoria: restauração automática recusada sob coordenação para preservar alterações não atribuídas: ${paths.join(', ')}. Revise o workspace; nenhum arquivo foi restaurado ou apagado.`);
    }
    // Remove replaced parent links before restoring children; never follow them.
    for(const path of [...paths].sort((a,b)=>a.split('/').length-b.split('/').length)){
      const absolute=resolve(root,path),previous=before.get(path);
      await rm(absolute,{force:true,recursive:true});
      if(previous){await mkdir(dirname(absolute),{recursive:true});if(previous.kind==='file'){await writeFile(absolute,previous.body,{mode:previous.mode});await chmod(absolute,previous.mode&0o7777)}else await symlink(previous.target,absolute)}
    }
  }
  const verify=async()=>{
    const changed=await changes(),unexpected=changed.filter(path=>!scope.has(path));
    if(!unexpected.length)return changed;
    await restore(unexpected);
    throw new Error(`Alterações fora do escopo foram revertidas: ${unexpected.join(', ')}. A demanda precisa ser corrigida antes de concluir.`);
  };
  return Object.assign(verify,{rollback:async()=>{const changed=await changes();await restore(changed);return changed}});
}
