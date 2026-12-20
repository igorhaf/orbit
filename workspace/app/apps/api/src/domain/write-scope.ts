import {isAbsolute} from 'node:path';

const generated=new Set(['node_modules','.git','dist','build']);
export const generatedPart=(part:string)=>generated.has(part)||part.startsWith('.next');
const runtimeRoot='(?:(?:dev|prod|forge|workspace)/app/|products/[a-z0-9][a-z0-9_-]*/app/)?';
const operationalOrbit=new RegExp(`^${runtimeRoot}\\.orbit/(?:cache|local|sessions|validations/artifacts|validations/prompt-questions/browser-cache)(?:/|$)`);
const operationalData=new RegExp(`^(?:${runtimeRoot})?(?:data|backups)(?:/|$)|^(?:(?:dev|prod|forge|workspace)/data|products/[a-z0-9][a-z0-9_-]*/data)(?:/|$)`);
export const operationalPath=(path:string)=>operationalOrbit.test(path)||operationalData.test(path);
export function validateWriteScope(value:unknown):string[]{
  if(!Array.isArray(value)||value.length>100||value.some(path=>typeof path!=='string'||!path||path.length>1000||isAbsolute(path)||path.includes('\\')||operationalPath(path)||path.split('/').some(part=>!part||part==='.'||part==='..'||generatedPart(part))||/(^|\/)(\.env(?:\..*)?|\.ssh|\.codex|credentials(?:\..*)?|auth\.json)(\/|$)/i.test(path)))throw new Error('Escopo de escrita inválido. Informe arquivos relativos e não reservados.');
  return [...new Set(value)] as string[];
}

