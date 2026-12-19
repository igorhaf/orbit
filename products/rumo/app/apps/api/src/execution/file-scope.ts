import {currentWorkspaceWriteLease,assertWorkspaceWriteCoverage} from './workspace-coordinator';
import {chmod,lstat,mkdir,open,readdir,readlink,rm,symlink,writeFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {dirname,isAbsolute,join,relative,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';

type Entry={kind:'file';body:Buffer;mode:number}|{kind:'digest';hash:string;mode:number}|{kind:'link';target:string};
const generated=new Set(['node_modules','.git','dist','build']);
const generatedPart=(part:string)=>generated.has(part)||part.startsWith('.next');
const runtimeRoot='(?:(?:dev|prod|forge|workspace)/app/|products/[a-z0-9][a-z0-9_-]*/app/)?';
const operationalOrbit=new RegExp(`^${runtimeRoot}\\.orbit/(?:cache|local|sessions|validations/artifacts|validations/prompt-questions/browser-cache)(?:/|$)`);
const operationalData=new RegExp(`^(?:${runtimeRoot})?(?:data|backups)(?:/|$)|^(?:(?:dev|prod|forge|workspace)/data|products/[a-z0-9][a-z0-9_-]*/data)(?:/|$)`);
const operationalPath=(path:string)=>operationalOrbit.test(path)||operationalData.test(path);
// Evidence is deliberately smaller than the remote run JSON limit. Redact the
// complete text before budgeting it so a truncated credential cannot leak.
// Bound quadratic work and memory; refusal is safer than an incomplete patch.
function completePatch(before:string,after:string):string|null {
  const lines=(s:string)=>s.match(/[^\n]*\n|[^\n]+$/g)||[];
  const a=lines(before),b=lines(after);let prefix=0,suffix=0;
  while(prefix<a.length&&prefix<b.length&&a[prefix]===b[prefix])prefix++;
  while(suffix<a.length-prefix&&suffix<b.length-prefix&&a[a.length-1-suffix]===b[b.length-1-suffix])suffix++;
  const n=a.length-prefix-suffix,m=b.length-prefix-suffix;
  if((n+1)*(m+1)>4_000_000||a.length+b.length>200_000)return null;
  const width=m+1,table=new Uint32Array((n+1)*width);
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)table[i*width+j]=a[prefix+i]===b[prefix+j]?1+table[(i+1)*width+j+1]:Math.max(table[(i+1)*width+j],table[i*width+j+1]);
  const edits:Array<{tag:string;text:string}>=[];
  for(let i=0;i<prefix;i++)edits.push({tag:' ',text:a[i]});
  let i=0,j=0;
  while(i<n||j<m){
    if(i<n&&j<m&&a[prefix+i]===b[prefix+j]){edits.push({tag:' ',text:a[prefix+i]});i++;j++}
    else if(j<m&&(i===n||table[i*width+j+1]>table[(i+1)*width+j])){edits.push({tag:'+',text:b[prefix+j++]})}
    else edits.push({tag:'-',text:a[prefix+i++]});
  }
  for(let k=a.length-suffix;k<a.length;k++)edits.push({tag:' ',text:a[k]});
  const changed=edits.map((e,k)=>e.tag!==' '?k:-1).filter(k=>k>=0);
  if(!changed.length)return '';
  const ranges:Array<[number,number]>=[];
  for(const k of changed){const start=Math.max(0,k-3),end=Math.min(edits.length,k+4),last=ranges[ranges.length-1];if(last&&start<=last[1])last[1]=Math.max(last[1],end);else ranges.push([start,end])}
  return ranges.map(([start,end])=>{
    const prior=edits.slice(0,start),part=edits.slice(start,end);
    const oldStart=prior.filter(e=>e.tag!=='+').length+1,newStart=prior.filter(e=>e.tag!=='-').length+1;
    const oldCount=part.filter(e=>e.tag!=='+').length,newCount=part.filter(e=>e.tag!=='-').length;
    return `@@ -${oldCount?oldStart:oldStart-1},${oldCount} +${newCount?newStart:newStart-1},${newCount} @@\n`+part.map(e=>e.tag+e.text+(e.text.endsWith('\n')?'':'\n\\ No newline at end of file\n')).join('');
  }).join('');
}
function evidenceText(body:Buffer,marker='[REDACTED]'){
  let text:string;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(body)}catch{return null}
  if([...text].some(char=>{const code=char.charCodeAt(0);return code===127||(code<32&&code!==9&&code!==10&&code!==13)}))return null;
  const sanitized=text
    .replace(/-----BEGIN [^-\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-\r\n]*PRIVATE KEY-----|$)/gi,marker)
    .replace(/\bBearer\s+[^\s"']+/gi,`Bearer ${marker}`)
    .replace(/\b(?:sk-|ghp_|github_pat_|glpat-|xox[baprs]-|AKIA)[A-Za-z0-9_-]{12,}/gi,marker)
    .replace(/((?:[\w.-]*(?:password|secret|token|credential|api[_-]?key|authorization|private[_-]?key))['"]?\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;]+)/gi,`$1${marker}`)
    .replace(/(\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:)[^\s/@]+@/gi,`$1${marker}@`);
  return {text:sanitized,redacted:sanitized!==text};
}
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
    const started=performance.now();
    await lease?.assertActive();
    const files=new Map<string,Entry>();let bytes=0,hashedBytes=0,hashedFiles=0,retainedFiles=0;
    async function walk(directory:string){
      for(const entry of await readdir(directory,{withFileTypes:true})){
        const path=join(directory,entry.name),key=relative(root,path).split('\\').join('/');
        if(entry.isDirectory()&&generatedPart(entry.name)||entry.name.endsWith('.tsbuildinfo')||entry.name==='next-env.d.ts'||operationalPath(key))continue;
        if(entry.isDirectory())await walk(path);
        else if(entry.isSymbolicLink())files.set(key,{kind:'link',target:await readlink(path)});
        else if(entry.isFile()){
          const handle=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
          try{
            const info=await handle.stat();if(!info.isFile())throw new Error('Tipo de arquivo mudou durante a captura de escopo.');
            if(lease&&!scope.has(key)){
              // The coordinated path never restores unattributed writes. A digest
              // detects them without retaining every source body in server memory.
              const hash=createHash('sha256');
              if(info.size<=1024*1024){const body=await handle.readFile();hash.update(body);hashedBytes+=body.length;}
              else for await(const chunk of handle.createReadStream({autoClose:false})){hash.update(chunk);hashedBytes+=chunk.length;}
              hashedFiles++;
              files.set(key,{kind:'digest',hash:hash.digest('hex'),mode:info.mode});
            }else{
              if(bytes+info.size>100*1024*1024)throw new Error('Escopo de arquivos capturados excede 100 MB.');
              const body=await handle.readFile();bytes+=body.length;
              retainedFiles++;
              if(bytes>100*1024*1024)throw new Error('Escopo de arquivos capturados excede 100 MB.');
              files.set(key,{kind:'file',body,mode:info.mode});
            }
            const after=await handle.stat();if(after.size!==info.size||after.ctimeMs!==info.ctimeMs||after.mtimeMs!==info.mtimeMs)throw new Error('Arquivo alterado durante a captura de escopo.');
          }finally{await handle.close();}
        }
      }
    }
    await walk(root);await lease?.assertActive();
    return {files,measurement:{durationMs:Math.round(performance.now()-started),hashedFiles,hashedBytes,retainedFiles,retainedBytes:bytes}};
  }
  const baseline=await snapshot(),before=baseline.files;
  async function changes(){
    const {files:after}=await snapshot();
    const changed=[...new Set([...before.keys(),...after.keys()])].filter(path=>{
      const a=before.get(path),b=after.get(path);
      return !a||!b||a.kind!==b.kind||(a.kind==='file'&&b.kind==='file'?a.mode!==b.mode||!a.body.equals(b.body):a.kind==='digest'&&b.kind==='digest'?a.mode!==b.mode||a.hash!==b.hash:a.kind==='link'&&b.kind==='link'&&a.target!==b.target);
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
      if(previous){await mkdir(dirname(absolute),{recursive:true});if(previous.kind==='file'){await writeFile(absolute,previous.body,{mode:previous.mode});await chmod(absolute,previous.mode&0o7777)}else if(previous.kind==='link')await symlink(previous.target,absolute);else throw new Error('Conteúdo original indisponível para restauração.')}
    }
  }
  const verify=async()=>{
    const changed=await changes(),unexpected=changed.filter(path=>!scope.has(path));
    if(!unexpected.length)return changed;
    await restore(unexpected);
    throw new Error(`Alterações fora do escopo foram revertidas: ${unexpected.join(', ')}. A demanda precisa ser corrigida antes de concluir.`);
  };
  return Object.assign(verify,{evidence:async(maxBytes=32000)=>{
    const captured=await snapshot(),after=captured.files;
    const artifact:{version:number;status:string;observation:string;truncated:boolean;files:unknown[];measurements?:{baseline:typeof baseline.measurement;result:typeof captured.measurement}}={version:2,status:'available',observation:'shared_checkout_coordinated_snapshot_external_writes_not_excluded',truncated:false,files:[],measurements:{baseline:baseline.measurement,result:captured.measurement}};
    if(Buffer.byteLength(JSON.stringify(artifact))>maxBytes/2)delete artifact.measurements;
    const describe=(entry:Entry|undefined)=>entry?.kind==='file'?{sha256:createHash('sha256').update(entry.body).digest('hex'),bytes:entry.body.length,mode:entry.mode&0o7777,binary:evidenceText(entry.body)===null}:entry?{unavailable:true}:null;
    for(const path of [...scope].sort()){
      // Do not expose sensitive filenames or link targets, even as metadata.
      if(/(^|\/)(?:.*\.(?:pem|key|p12|pfx)|[^/]*(?:secret|credential|password|token)[^/]*)(\/|$)/i.test(path)){artifact.truncated=true;continue}
      const blocked=(files:Map<string,Entry>)=>path.split('/').some((_,index,parts)=>files.get(parts.slice(0,index+1).join('/'))?.kind==='link');
      const a=before.get(path),b=after.get(path);
      if(blocked(before)||blocked(after)){
        artifact.files.push({path,status:'unavailable',before:null,after:null});
        if(artifact.files.length>50||Buffer.byteLength(JSON.stringify(artifact))>maxBytes){artifact.files.pop();artifact.truncated=true;break}
        continue;
      }
      if(!a&&!b)continue;
      const status=a?.kind==='link'||b?.kind==='link'?'unavailable':!a?'new':!b?'removed':a.kind==='file'&&b.kind==='file'&&(!a.body.equals(b.body)||a.mode!==b.mode)?'modified':'unchanged';
      if(status==='unchanged')continue;
      const item:{path:string;status:string;before:ReturnType<typeof describe>;after:ReturnType<typeof describe>;content_status:string;content?:{format:'complete_hunks';patch:string;redacted:boolean}}={path,status,before:describe(a),after:describe(b),content_status:'unavailable'};
      artifact.files.push(item);
      if(artifact.files.length>50||Buffer.byteLength(JSON.stringify(artifact))>maxBytes){artifact.files.pop();artifact.truncated=true;break}
      let marker:string;
      do{marker=`__ORBIT_REDACTION_${randomUUID()}__`}while((a?.kind==='file'&&a.body.includes(marker))||(b?.kind==='file'&&b.body.includes(marker)));
      const left=a?.kind==='file'?evidenceText(a.body,marker):null,right=b?.kind==='file'?evidenceText(b.body,marker):null;
      if((a&&!left)||(b&&!right))continue;
      const patch=completePatch(left?.text??'',right?.text??'');
      if(patch===null){item.content_status='truncated';artifact.truncated=true;continue}
      item.content={format:'complete_hunks',patch:patch.split(marker).join('[REDACTED]'),redacted:patch.includes(marker)};
      item.content_status='available';
      if(Buffer.byteLength(JSON.stringify(artifact))>maxBytes){delete item.content;item.content_status='truncated';artifact.truncated=true}
    }
    return artifact;
  },rollback:async()=>{const changed=await changes();await restore(changed);return changed}});
}
