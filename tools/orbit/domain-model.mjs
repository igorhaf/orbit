import {stable} from './host-sources.mjs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {lstatSync,readFileSync,readdirSync} from 'node:fs';
import {resolve,relative,sep} from 'node:path';
import {safePath} from './shared.mjs';

const identifier=/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const field=/^[a-z][a-z0-9_]{0,79}$/;
const blocked=new Set(['constructor','prototype','__proto__']);
const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const exact=(value,keys)=>object(value)&&Object.keys(value).every(key=>keys.includes(key));
const name=value=>typeof value==='string'&&value.length<=80&&identifier.test(value)&&!blocked.has(value);
const string=(value,max)=>typeof value==='string'&&!!value.trim()&&value.length<=max;
const list=(value,allowed)=>Array.isArray(value)&&new Set(value).size===value.length&&value.every(item=>allowed.includes(item));
const invalid=message=>{throw new Error('Modelo de domínio inválido: '+message);};
const json=value=>JSON.stringify(value,null,2)+'\n';
const sha=value=>createHash('sha256').update(value).digest('hex');

/** A portable subset of the existing record contribution contract. The source
 * contains declarative data only; no executable predicates or remote schemas. */
export function readDomainModel(root,path,absolute,pluginId){
  if(!path.endsWith('.json')||!lstatSync(absolute).isFile()||lstatSync(absolute).size>65536)invalid('arquivo JSON de até 64 KB esperado.');
  const raw=readFileSync(absolute);let model;
  try{model=JSON.parse(raw.toString('utf8'));}catch{invalid('JSON ilegível.');}
  if(!exact(model,['schemaVersion','pluginId','version','name','records'])||model.schemaVersion!==1||model.pluginId!==pluginId||typeof model.version!=='string'||!/^\d+\.\d+\.\d+$/.test(model.version)||!string(model.name,150)||!object(model.records)||!Object.keys(model.records).length||Object.keys(model.records).length>16)invalid('identidade ou conjunto de registros.');
  const require=createRequire(resolve(root,stable.forge,'package.json'));
  const Ajv=require('ajv');const validator=new Ajv({strict:true,allErrors:false});
  for(const [kind,record] of Object.entries(model.records)){
    if(!name(kind)||!exact(record,['label','schema','initial','transitions','example','immutable','uniqueFields','searchableFields','stateLabels','sensitiveFields'])||!string(record.label,150)||!name(record.initial)||!object(record.transitions)||!Object.hasOwn(record.transitions,record.initial)||Object.keys(record.transitions).length>32)invalid('registro '+kind+'.');
    const states=Object.keys(record.transitions);
    for(const [state,targets] of Object.entries(record.transitions))if(!name(state)||!list(targets,states))invalid('transição '+kind+'/'+state+'.');
    if(record.immutable!==undefined&&!list(record.immutable,states))invalid('estados imutáveis de '+kind+'.');
    if(record.stateLabels!==undefined&&(!object(record.stateLabels)||Object.entries(record.stateLabels).some(([state,label])=>!states.includes(state)||!string(label,150))))invalid('rótulos de estado de '+kind+'.');
    const schema=record.schema;
    if(!exact(schema,['type','properties','required','additionalProperties'])||schema.type!=='object'||schema.additionalProperties!==false||!object(schema.properties)||!Object.keys(schema.properties).length||Object.keys(schema.properties).length>64)invalid('schema de '+kind+'.');
    const fields=Object.keys(schema.properties);
    if(!list(schema.required,fields))invalid('campos obrigatórios de '+kind+'.');
    for(const [id,property] of Object.entries(schema.properties)){
      if(!field.test(id)||blocked.has(id)||!exact(property,['type','enum','minLength','maxLength','minimum','maximum','description'])||!['string','number','integer','boolean'].includes(property.type))invalid('campo '+kind+'/'+id+'.');
      if(property.description!==undefined&&!string(property.description,500))invalid('descrição de '+id+'.');
      if(property.type==='string'&&(!Number.isSafeInteger(property.maxLength)||property.maxLength<1||property.maxLength>10000))invalid('limite de texto de '+id+'.');
      if(property.enum!==undefined&&(!Array.isArray(property.enum)||!property.enum.length||property.enum.length>100||property.enum.some(value=>value===null||typeof value==='object')))invalid('enumeração de '+id+'.');
    }
    for(const key of ['uniqueFields','searchableFields','sensitiveFields'])if(record[key]!==undefined&&!list(record[key],fields))invalid(key+' de '+kind+'.');
    if((record.searchableFields??[]).some(id=>schema.properties[id].type!=='string'||record.sensitiveFields?.includes(id))||(record.uniqueFields??[]).some(id=>record.sensitiveFields?.includes(id)))invalid('índices de campos sensíveis de '+kind+'.');
    if(!object(record.example))invalid('exemplo de '+kind+'.');
    let valid=false;try{valid=validator.compile(schema)(record.example);}catch{invalid('contrato JSON Schema de '+kind+'.');}
    if(!valid)invalid('exemplo incompatível de '+kind+'.');
  }
  return {model,source:{path,sha256:sha(raw),version:model.version,recordKinds:Object.keys(model.records).sort()}};
}

export function modeledPluginFiles(id,dependencies,parent,core,knowledge,domain){
  const {model,source}=domain,variable=id.replace(/[^a-z0-9]/g,'_')+'Plugin';
  const compatibility={minVersion:core.version,maxExclusive:`${Number(core.version.split('.')[0])+1}.0.0`,pluginApiVersion:core.pluginApiVersion};
  const definition={id,name:model.name,version:model.version,scope:'workspace',coreCompatibility:compatibility,...(parent?{parentPlugin:parent}:{}),dependencies,contributions:{recordKinds:model.records}};
  const manifest={schemaVersion:1,id,version:model.version,parentPlugin:parent??null,dependencies,coreCompatibility:compatibility,registration:{export:variable,module:'./definition',automatic:false},model:source,templateKnowledge:knowledge};
  const files=new Map([
    ['definition.ts',`import { definePlugin } from '../sdk';\n\nexport const ${variable} = definePlugin(${JSON.stringify(definition,null,2)});\n`],
    ['domain.model.json',json(model)],
    ['contract.fixture.json',json(Object.fromEntries(Object.entries(model.records).map(([kind,record])=>[kind,{input:record.example,initial:record.initial,transitions:record.transitions}])))],
    ['plugin.manifest.json',json(manifest)],
    ['README.md',`# ${model.name}\n\nGerado do modelo de domínio ${source.path}, versão ${source.version}. O SDK e o armazenamento de registros do produto aplicam schemas, estados, transições e controles de acesso declarados. Registre ${variable} no bootstrap do runtime e conceda as permissões de registros do plugin para os perfis autorizados.\n\nO manifesto preserva a origem e o hash do modelo. Evoluções exigem revisão das regras e compatibilidade dos registros existentes, seguida de validação.\n`],
  ]);
  files.set('generation.manifest.json',json({schemaVersion:1,generator:'orbit.generate.domain-plugin',source,coreCompatibility:compatibility,files:[...files].map(([path,value])=>({path,sha256:sha(value)}))}));
  return files;
}

const generatedFiles=['definition.ts','domain.model.json','contract.fixture.json','plugin.manifest.json','README.md'];
const validHash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

/** Inspect declared generator provenance without executing or regenerating plugins. */
export function inspectDomainModelImpact(root,config,files){
  const selected=new Set(files),findings=[];
  function read(path,limit){
    const absolute=safePath(root,path),stat=lstatSync(absolute);
    if(!stat.isFile()||stat.size>limit)throw new Error('Unavailable model evidence');
    return readFileSync(absolute);
  }
  function observe(path,expected,limit){
    try{return {path,status:sha(read(path,limit))===expected?'current':'changed'};}
    catch(error){return {path,status:error.code==='ENOENT'?'missing':'unavailable'};}
  }
  for(const runtime of config.runtimes){
    const pluginRoot=`${runtime.app}/apps/api/src/plugins`;
    let entries;
    try{entries=readdirSync(safePath(root,pluginRoot),{withFileTypes:true});}catch{continue;}
    for(const entry of entries.filter(entry=>entry.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))){
      const directory=`${pluginRoot}/${entry.name}`,manifest=`${directory}/generation.manifest.json`;
      let data;
      try{data=JSON.parse(read(manifest,65536));}catch{continue;}
      if(!object(data)||data.generator!=='orbit.generate.domain-plugin')continue;
      const source=data.source;
      if(data.schemaVersion!==1||!source||typeof source.path!=='string'||!source.path.endsWith('.json')||!validHash(source.sha256)||!Array.isArray(data.files)||data.files.length!==generatedFiles.length||new Set(data.files.map(file=>file?.path)).size!==generatedFiles.length||data.files.some(file=>!generatedFiles.includes(file?.path)||!validHash(file.sha256)))continue;
      let sourcePath;
      try{sourcePath=relative(root,safePath(root,source.path)).split(sep).join('/');}catch{continue;}
      const paths=[sourcePath,manifest,...generatedFiles.map(file=>`${directory}/${file}`)],causes=paths.filter(path=>selected.has(path));
      if(!causes.length)continue;
      const observations=[observe(sourcePath,source.sha256,65536),...data.files.map(file=>observe(`${directory}/${file.path}`,file.sha256,1024*1024))];
      findings.push({runtime:runtime.id,plugin:entry.name,manifest,causes,paths,observations,status:observations.every(file=>file.status==='current')?'current':'review_required'});
    }
  }
  return findings;
}
