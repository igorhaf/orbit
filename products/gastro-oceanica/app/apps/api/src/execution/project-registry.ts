import {HttpException,Inject,Injectable,Optional} from '@nestjs/common';
import {mkdir,readdir,realpath,stat,writeFile,rename,unlink} from 'node:fs/promises';
import {isAbsolute,join,relative,resolve,sep,parse as parsePath} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {parseDocument,stringify} from 'yaml';
import {DATABASE_PORT,type DatabasePort} from '../database-port';
import {AgentProfile,DocumentResource,Resource,ResourceKind,permissions} from './types';
import {identifier} from '../domain/identifiers';
import {EXECUTION_RESOURCE_SECURITY,type ExecutionResourceSecurity} from '../ports/execution-resource-security';
import {stringList,noSecrets} from '../domain/execution-input-validation';
import {ContextSource,hashContextText,hashContextValue} from './context-manifest';
import {orbitContextRuntime} from '../runtime-identity';
import {orbitArchitecturePrompt} from '../orbit-architecture-prompt';
import {canExposeProjectResourceKind} from '../domain/runtime-capabilities';
import {KNOWLEDGE_RECORD_ACCESS,type KnowledgeRecordAccess} from '../ports/knowledge-record-access';
import {agentResolutionPolicy} from './agent-resolution-policy';
import {projectRecoveryPolicy} from './execution-recovery';
import type {KnowledgeRelation} from './knowledge-graph';

export function parseYaml(text:string):Record<string,unknown>{
  if(text.length>64000)throw new Error('Configuração excede 64 KB.');
  const doc=parseDocument(text,{uniqueKeys:true});
  if(doc.errors.length)throw new Error('YAML inválido: '+doc.errors[0].message.split('\n')[0]);
  const result=doc.toJS({maxAliasCount:20}) as unknown;
  if(!result||typeof result!=='object'||Array.isArray(result))throw new Error('Esperado um objeto YAML.');
  return result as Record<string,unknown>;
}
export function parseMarkdown(text:string){
  const match=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if(/^---\r?\n/.test(text)&&!match)throw new Error('Frontmatter incompleto.');
  return {metadata:match?parseYaml(match[1]):{},body:match?text.slice(match[0].length):text};
}
export {stringList} from '../domain/execution-input-validation';
const projectReferenceKinds=['technology','business_rules','architecture_decisions','documentation','dependencies','features','contracts','versions'] as const;
export type ProjectReferenceKind=typeof projectReferenceKinds[number];
/** Explicit, bounded catalogue of project-owned paths. Bodies are retrieved by the Context Engine. */
export function projectReferenceDeclarations(config:Record<string,unknown>,records:KnowledgeRecordAccess){
  const raw=config.project_context;
  if(raw===undefined)return [] as {path:string;categories:ProjectReferenceKind[]}[];
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(key=>!projectReferenceKinds.includes(key as ProjectReferenceKind)))throw new Error('Referências de contexto do projeto inválidas.');
  const byPath=new Map<string,ProjectReferenceKind[]>();
  for(const kind of projectReferenceKinds)for(const path of stringList((raw as Record<string,unknown>)[kind],`project_context.${kind}`)){
    if(!records.isKnowledgeReferencePath(path))throw new Error('Referência de contexto reservada ou inválida.');
    records.assertFunctionalCatalogScope(path,orbitContextRuntime);
    const categories=byPath.get(path)??[];categories.push(kind);byPath.set(path,categories);
  }
  if(byPath.size>30)throw new Error('Catálogo de referências do projeto excede 30 arquivos.');
  return [...byPath].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([path,categories])=>({path,categories}));
}
const packageMetadataPolicy='package-manifest-metadata/1';
/** The project references identify package metadata, while the CLI inventories the
 * full physical projection separately. Bind the original source even when its
 * mechanically generated projection list is not useful for lexical retrieval. */
function declaredPackageReference(project:Project,path:string,records:KnowledgeRecordAccess){
  return /(?:^|\/)package\.json$/.test(path)&&projectReferenceDeclarations(project.config,records).some(ref=>ref.path===path&&ref.categories.some(kind=>['technology','dependencies','versions'].includes(kind)));
}
function packageMetadataMaterial(raw:string){
  const manifest=JSON.parse(raw) as Record<string,unknown>;
  if(!manifest||typeof manifest!=='object'||Array.isArray(manifest))throw new Error('Manifesto de pacote inválido.');
  const orbit=manifest.orbit;
  if(!orbit||typeof orbit!=='object'||Array.isArray(orbit)||!Array.isArray((orbit as Record<string,unknown>).files)){
    if(Buffer.byteLength(raw)>64_000)throw new Error('Recurso excede 64 KB.');
    return {text:raw,compacted:false};
  }
  const {files,...metadata}=orbit as {files:unknown[];[key:string]:unknown};
  const text=JSON.stringify({...manifest,orbit:{...metadata,projectedFileCount:files.length,projectionInventoryOmitted:true}},null,2);
  if(Buffer.byteLength(text)>64_000)throw new Error('Metadados do pacote excedem 64 KB.');
  return {text,compacted:true};
}
type ResourceObservation={resource:Resource;rawHash:string;logicalPath:string;permissions:string[];dependencies:string[]};
export type Project={id:string;name:string;root:string;resourcesRoot:string;config:Record<string,unknown>;resources:Resource[];resourceObservations?:ResourceObservation[];resourceObservationOwner?:string;warnings:string[];contextWarnings?:string[];authorizationRoot?:string;configObservation?:{logicalPath:string;hash:string|null}};
export type ContextSelectionScope={workspaceId?:string|null};
export const PROJECT_KNOWLEDGE_PROVIDER='ORBIT_PROJECT_KNOWLEDGE_PROVIDER';
export type DemandKnowledgeIdentity={cardId:string;cardRevision:number};
export type ProjectKnowledgeCapture={
  sources:{source:Omit<ContextSource,'schemaVersion'|'scope'|'ownerId'|'observedAt'|'origin'|'provenance'>;text:string;provenance?:ContextSource['provenance']}[];
  relations:KnowledgeRelation[];
};
/** The product owns domain access and source material. Core binds the returned
 * observations to the authorized project and execution demand. */
export type ProjectKnowledgeProvider={
  id:string;
  capture(input:DemandKnowledgeIdentity&{projectId:string;actorId:string;workspaceId:string|null;limit:number}):Promise<ProjectKnowledgeCapture>;
};


@Injectable()
export class ProjectRegistry {
  constructor(@Inject(DATABASE_PORT) private db:DatabasePort,@Optional() @Inject(PROJECT_KNOWLEDGE_PROVIDER) private knowledgeProvider:ProjectKnowledgeProvider|undefined,@Inject(KNOWLEDGE_RECORD_ACCESS) readonly knowledgeRecords:KnowledgeRecordAccess,@Inject(EXECUTION_RESOURCE_SECURITY) private resourceSecurity:ExecutionResourceSecurity){}
  async list(user:string){return this.db.query('SELECT id,name,local_path FROM ai_projects WHERE owner_id=$1 ORDER BY name',[user])}
  async get(id:string,user:string):Promise<Project>{
    const row=await this.db.one('SELECT id,name,local_path FROM ai_projects WHERE id=$1 AND owner_id=$2',[id,user]);
    if(!row)throw new Error('Projeto não encontrado ou sem acesso.');
    const root=await realpath(row.local_path);
    if(root===parsePath(root).root||!(await stat(root)).isDirectory())throw new Error('Pasta de projeto inválida.');
    let resourcesRoot=root;
    try{resourcesRoot=await this.resourceSecurity.safePath(root,'.orbit','directory')}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
    let config:Record<string,unknown>={},warnings:string[]=[];
    const configObservation:{logicalPath:string;hash:string|null}={logicalPath:relative(root,join(resourcesRoot,'orbit.yaml')).replaceAll('\\','/'),hash:null};
    try{const raw=await this.resourceSecurity.readResource(resourcesRoot,'orbit.yaml');configObservation.hash=hashContextText(raw);config=parseYaml(raw)}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')warnings=[(error as Error).message]}
    try{
      for(const key of ['agents','skills','rules','knowledge','plugins','permissions'])stringList(config[key],key);
      if(config.default_executor!==undefined&&!identifier(config.default_executor))throw new Error('Executor padrão inválido.');
      agentResolutionPolicy(config);
      projectRecoveryPolicy(config);
      projectReferenceDeclarations(config,this.knowledgeRecords);
      if(config.permissions&&stringList(config.permissions,'permissions').some(x=>!permissions.includes(x as typeof permissions[number])))throw new Error('Permissão de projeto desconhecida.');
    }catch(error){warnings.push((error as Error).message);config={}}
    const contextWarnings=[...warnings];
    const resources:Resource[]=[];
    for(const kind of ['agents','skills','rules','knowledge','plugins'] as ResourceKind[]){
      if(!canExposeProjectResourceKind(orbitContextRuntime,kind))continue;
      try{
        const directory=await this.resourceSecurity.safePath(resourcesRoot,kind,'directory');
        const entries=await readdir(directory,{withFileTypes:true});
        if(entries.length>100)warnings.push(`${kind}: limite de 100 recursos excedido.`);
        entries.sort((left,right)=>left.name<right.name?-1:left.name>right.name?1:0);
        for(const entry of entries.slice(0,100)){
          const id=entry.name.replace(/\.(md|ya?ml)$/,'');
          if(entry.isFile()&&identifier(id)&&/\.(md|ya?ml)$/.test(entry.name))resources.push({id,name:id,kind,file:entry.name});
        }
      }catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')warnings.push(`${kind}: ${(error as Error).message}`)}
    }
    const project:Project={id:row.id,name:row.name,root,resourcesRoot,config,resources,warnings,contextWarnings,configObservation};
    const observations:ResourceObservation[]=[];
    for(const resource of resources){
      try{
        const document=await this.document(project,resource.kind,resource.id);
        resource.name=document.name;
        if(document.agentProfile)resource.agentProfile=document.agentProfile;
        const dependencies=(['skills','rules','knowledge'] as const).flatMap(kind=>stringList(document.metadata[kind],kind).map(id=>`document:${kind}/${id}`));
        const logicalPath=relative(root,join(resourcesRoot,resource.kind,resource.file!)).replaceAll('\\','/');
        observations.push({resource,rawHash:document.hash,logicalPath,permissions:stringList(document.metadata.permissions,'permissions'),dependencies});
      }catch(error){warnings.push(`${resource.kind}/${resource.id}: ${(error as Error).message}`)}
    }
    const identities=new Set(resources.map(resource=>`document:${resource.kind}/${resource.id}`));
    const exists=(kind:ResourceKind,id:string)=>identities.has(`document:${kind}/${id}`);
    for(const kind of ['agents','skills','rules','knowledge'] as ResourceKind[])for(const id of stringList(config[kind],kind))if(!exists(kind,id))warnings.push(`${kind}: recurso ${id} não encontrado.`);
    for(const {resource,dependencies} of observations.filter(item=>item.resource.kind==='agents')){
      for(const dependency of dependencies)if(!identities.has(dependency))warnings.push(`agents/${resource.id}: ${dependency.slice('document:'.length)} não encontrado.`);
    }
    project.resourceObservations=observations;
    project.resourceObservationOwner=user;
    return project;
  }
  /** Describe metadata from the same bounded discovery pass. Selected material
   * is still read and revalidated by the execution path. */
  contextCatalog(project:Project,user:string,granted:readonly string[],scope:ContextSelectionScope={},git?:import('./context-manifest').ContextObject|null){
    if(project.resourceObservationOwner!==user)throw new Error('Catálogo de contexto fora do escopo autorizado.');
    const allowed=new Set(granted);
    const visible=allowed.has('filesystem.read')?(project.resourceObservations??[]).filter(item=>item.resource.kind==='agents'||item.permissions.every(permission=>allowed.has(permission))):[];
    const ids=new Set(visible.map(({resource})=>`document:${resource.kind}/${resource.id}`));
    const resources=visible.map(({resource,rawHash,logicalPath,permissions,dependencies})=>({resource,reference:{id:`document:${resource.kind}/${resource.id}`,origin:'project_document',logicalPath,version:'sha256:'+rawHash,rawHash,scope:{runtimeId:orbitContextRuntime,projectId:project.id,actorId:user,workspaceId:scope.workspaceId??null},dependencies:dependencies.filter(id=>ids.has(id))},permissions}));
    const readable=allowed.has('filesystem.read');
    const configurationVersion=readable?project.configObservation?.hash??null:null;
    const references=readable?projectReferenceDeclarations(project.config,this.knowledgeRecords):[];
    const referenceScope={runtimeId:orbitContextRuntime,projectId:project.id,actorId:user,workspaceId:scope.workspaceId??null};
    const projectIdentity=project.config.project as {type?:unknown}|undefined;
    const context=readable&&references.length?{identity:{id:project.id,name:project.name,type:typeof projectIdentity?.type==='string'?projectIdentity.type:null,scope:referenceScope},references:references.map(({path,categories})=>({id:`file:${path}`,logicalPath:path,categories,availability:'declared' as const,configurationVersion,scope:referenceScope}))}:{};
    const gitReference=readable&&git!==undefined?{git}:{};
    const catalogHash=hashContextValue({projectId:project.id,actorId:user,workspaceId:scope.workspaceId??null,configurationVersion,resources,...context,...gitReference});
    return {schemaVersion:1,projectId:project.id,resources,configurationVersion,...context,...gitReference,catalogHash};
  }
  async document(project:Project,kind:ResourceKind,id:string):Promise<DocumentResource>{
    if(!identifier(id)||!project.resources.some(x=>x.id===id&&x.kind===kind))throw new Error(`${kind}: recurso ${id} não encontrado.`);
    const matches=project.resources.filter(item=>item.id===id&&item.kind===kind);
    if(matches.length!==1)throw new Error(`${kind}/${id}: identidade de recurso ambígua.`);
    const resource=matches[0];
    const text=await this.knowledgeRecords.readScopedKnowledgeResource(project.resourcesRoot,`${kind}/${resource.file||id+(kind==='plugins'?'.yaml':'.md')}`,orbitContextRuntime);
    const parsed=/\.ya?ml$/.test(resource.file||'')||kind==='plugins'?{metadata:parseYaml(text),body:''}:parseMarkdown(text);
    if(parsed.metadata.id!==undefined&&parsed.metadata.id!==id)throw new Error(`${kind}/${id}: ID não corresponde ao arquivo.`);
    for(const field of ['skills','rules','knowledge','permissions'])stringList(parsed.metadata[field],field);
    if(parsed.metadata.executor!==undefined&&!identifier(parsed.metadata.executor))throw new Error('Executor do agente inválido.');
    if(parsed.metadata.action!==undefined&&!identifier(parsed.metadata.action))throw new Error('Action do agente inválida.');
    if(parsed.metadata.name!==undefined&&(typeof parsed.metadata.name!=='string'||parsed.metadata.name.length>200))throw new Error('Nome do recurso inválido.');
    if(stringList(parsed.metadata.permissions,'permissions').some(value=>!permissions.includes(value as typeof permissions[number])))throw new Error('Permissão do recurso desconhecida.');
    let agentProfile:AgentProfile|undefined;
    if(kind==='agents'){
      const {responsibility,executor,action}=parsed.metadata;
      if(responsibility!==undefined&&(typeof responsibility!=='string'||!responsibility.trim()||responsibility.length>1000))throw new Error('Responsabilidade do agente inválida.');
      const profileList=(field:string)=>stringList(parsed.metadata[field],field).map(this.resourceSecurity.redact);
      agentProfile={responsibility:typeof responsibility==='string'?this.resourceSecurity.redact(responsibility):null,
        competencies:profileList('competencies'),capabilities:profileList('capabilities'),validationCriteria:profileList('validation_criteria'),
        executor:typeof executor==='string'?executor:null,action:typeof action==='string'?action:null,permissions:stringList(parsed.metadata.permissions,'permissions')};
    }
    return {id,kind,name:typeof parsed.metadata.name==='string'?parsed.metadata.name:id,...parsed,...(agentProfile?{agentProfile}:{}),hash:createHash('sha256').update(text).digest('hex')};
  }
  contextSource(project:Project,user:string,scope:ContextSelectionScope,source:Omit<ContextSource,'schemaVersion'|'scope'|'ownerId'|'observedAt'>):ContextSource{
    return {schemaVersion:1,...source,ownerId:user,scope:{runtimeId:orbitContextRuntime,projectId:project.id,workspaceId:scope.workspaceId??null,actorId:user},observedAt:new Date().toISOString()};
  }
  documentSource(project:Project,document:DocumentResource,user:string,scope:ContextSelectionScope={},selectionReason='explicit_selection'):ContextSource{
    const resource=project.resources.find(item=>item.kind===document.kind&&item.id===document.id);
    const logicalPath=relative(project.root,join(project.resourcesRoot,document.kind,resource?.file||document.id+(document.kind==='plugins'?'.yaml':'.md'))).replaceAll('\\','/');
    return this.contextSource(project,user,scope,{id:`document:${document.kind}/${document.id}`,type:document.kind,origin:'project_document',logicalPath,resourceId:`${document.kind}/${document.id}`,version:null,contentHash:hashContextText(this.resourceSecurity.redact(document.body)),availability:'available',required:true,selectionReason,dependencies:[],trust:'documental',provenance:{rawHash:document.hash}});
  }
  async fileSource(project:Project,path:string,user:string,scope:ContextSelectionScope={},options:{required?:boolean;selectionReason?:string;type?:string;reviewedRecord?:{path:string;rawHash:string}}={}):Promise<{source:ContextSource;text:string|null}>{
    const logicalPath=relative(project.root,resolve(project.root,path));
    if(logicalPath==='..'||logicalPath.startsWith('..'+sep)||isAbsolute(logicalPath))throw new Error('Caminho de contexto fora do projeto.');
    path=logicalPath.replaceAll('\\','/');
    let text:string|null=null,rawHash:string|null=null,compacted=false;
    const reviewed=options.type==='knowledge_record'?options.reviewedRecord:undefined;
    if(reviewed&&(reviewed.path!==path||!/^[a-f0-9]{64}$/.test(reviewed.rawHash)))throw new Error('Referência de registro inválida.');
    const packageReference=options.type==='reference'&&options.selectionReason==='knowledge_retrieval_candidate'&&declaredPackageReference(project,path,this.knowledgeRecords);
    try{
      const raw=await this.knowledgeRecords.readScopedKnowledgeResource(project.root,path,orbitContextRuntime,(packageReference||reviewed)?1_000_000:64_000);
      rawHash=hashContextText(raw);
      if(reviewed&&rawHash!==reviewed.rawHash)throw new Error('O registro de conhecimento mudou durante a leitura.');
      if(packageReference){const material=packageMetadataMaterial(raw);text=material.text;compacted=material.compacted;}
      else text=raw;
    }catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
    return {text,source:this.contextSource(project,user,scope,{id:`file:${path}`,type:options.type||'file',origin:'project_file',logicalPath:path,resourceId:path,version:null,contentHash:text===null?null:hashContextText(this.resourceSecurity.redact(text)),availability:text===null?'missing':'available',required:options.required!==false,selectionReason:options.selectionReason||'explicit_selection',dependencies:[],trust:'documental',provenance:{rawHash,...(compacted?{materialPolicy:packageMetadataPolicy}:{})}})};
  }
  async configurationSource(project:Project,user:string,scope:ContextSelectionScope={}):Promise<ContextSource>{
    const path=relative(project.root,join(project.resourcesRoot,'orbit.yaml')).replaceAll('\\','/');
    const observed=await this.fileSource(project,path,user,scope,{required:false,type:'configuration',selectionReason:'project_configuration'});
    if(project.configObservation&&(project.configObservation.logicalPath!==path||project.configObservation.hash!==(observed.source.provenance?.rawHash??null)))throw new Error('A configuração do projeto mudou durante a composição do contexto.');
    return {...observed.source,id:'project:configuration',contentHash:observed.text===null?null:hashContextValue(project.config),provenance:{...observed.source.provenance,effectiveHash:hashContextValue(project.config)}};
  }
  async contributedKnowledge(project:Project,user:string,scope:ContextSelectionScope,demand:DemandKnowledgeIdentity,limit:number){
    const provider=this.knowledgeProvider;
    if(!provider||limit===0)return {sources:[],relations:[]} as {sources:{source:ContextSource;text:string}[];relations:KnowledgeRelation[]};
    if(!Number.isSafeInteger(demand.cardRevision)||demand.cardRevision<1||!Number.isSafeInteger(limit)||limit<0||limit>60)throw new Error('Limite ou identidade de conhecimento inválida.');
    const capture=await provider.capture({...demand,projectId:project.id,actorId:user,workspaceId:scope.workspaceId??null,limit});
    if(capture.sources.length>limit||new Set(capture.sources.map(item=>item.source.id)).size!==capture.sources.length||capture.sources.some(item=>item.source.availability!=='available'||item.source.contentHash!==hashContextText(item.text)||!item.source.version))throw new Error('Contribuição de conhecimento inválida.');
    const sources=capture.sources.map(item=>({text:item.text,source:this.contextSource(project,user,scope,{...item.source,origin:'product_knowledge',provenance:{...item.provenance,knowledgeProvider:provider.id,demandCardId:demand.cardId,demandCardRevision:demand.cardRevision,demandSourceLimit:limit}})}));
    return {sources,relations:capture.relations};
  }
  private async contributedSelection(project:Project,user:string,scope:ContextSelectionScope,source:ContextSource){
    const captured=source.provenance;
    if(!this.knowledgeProvider||captured?.knowledgeProvider!==this.knowledgeProvider.id||typeof captured.demandCardId!=='string'||typeof captured.demandCardRevision!=='number'||typeof captured.demandSourceLimit!=='number')throw new Error('Provedor de conhecimento indisponível.');
    return this.contributedKnowledge(project,user,scope,{cardId:captured.demandCardId,cardRevision:captured.demandCardRevision},captured.demandSourceLimit);
  }
  async readContributedKnowledge(project:Project,user:string,scope:ContextSelectionScope,source:ContextSource){
    await this.revalidateSelection(project,user,[],scope);
    const capture=await this.contributedSelection(project,user,scope,source);
    const found=capture.sources.find(item=>item.source.id===source.id);
    if(!found)throw new Error('Fonte de conhecimento indisponível.');
    return {...found,source:{...found.source,required:source.required,selectionReason:source.selectionReason}};
  }
  // Re-resolve only the selected resources. Historical hashes never grant access.
  async revalidateSelection(project:Project,user:string,sources:ContextSource[],scope:ContextSelectionScope={}):Promise<ContextSource[]>{
    const row=await this.db.one('SELECT id,name,local_path FROM ai_projects WHERE id=$1 AND owner_id=$2',[project.id,user]);
    if(!row||await realpath(row.local_path)!==await realpath(project.authorizationRoot||project.root))throw new Error('Projeto não encontrado ou sem acesso ao contexto.');
    const observed=await this.observeSelection(project,user,sources,scope);
    const cardIds=[...new Set(observed.filter(source=>source.origin==='card'||source.origin==='linked_card').map(source=>source.resourceId))];
    const cards=cardIds.length?await this.db.query<{id:string;title:string;description:string;card_revision:number;workspace_id:string}>(`SELECT c.id,c.title,c.description,c.card_revision,b.workspace_id FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id JOIN authorized_board_members m ON m.board_id=b.id WHERE c.id=ANY($1::uuid[]) AND m.user_id=$2 AND b.closed_at IS NULL AND c.archived_at IS NULL AND l.archived_at IS NULL AND NOT EXISTS(SELECT 1 FROM vault_items v WHERE v.card_id=c.id)`,[cardIds,user]):[];
    const cardById=new Map(cards.map(card=>[card.id,card]));
    for(let index=0;index<observed.length;index++){
      const source=observed[index];
      if(source.origin==='card'||source.origin==='linked_card'){
        const card=cardById.get(source.resourceId);
        observed[index]=!card||card.workspace_id!==(scope.workspaceId??null)?{...source,availability:'unavailable',contentHash:null}:{...source,availability:Number.isSafeInteger(card.card_revision)?'available':'unverified',version:Number.isSafeInteger(card.card_revision)?String(card.card_revision):null,contentHash:hashContextValue({title:this.resourceSecurity.redact(card.title),description:this.resourceSecurity.redact(card.description)})};
      }else if(source.origin==='host_architecture')observed[index]={...source,contentHash:hashContextText(orbitArchitecturePrompt)};
      else if(source.origin!=='project_file'&&source.origin!=='project_document'&&source.origin!=='product_knowledge')observed[index]={...source,availability:'unverified'};
    }
    return observed;
  }
  async observeSelection(project:Project,user:string,sources:ContextSource[],scope:ContextSelectionScope={}):Promise<ContextSource[]>{
    const observed:ContextSource[]=[],contributed=new Map<string,Awaited<ReturnType<ProjectRegistry['contributedSelection']>>>();
    for(const source of sources){
      if(source.scope.runtimeId!==orbitContextRuntime||source.scope.projectId!==project.id||source.scope.actorId!==user||source.ownerId!==user||source.scope.workspaceId!==(scope.workspaceId??null))throw new Error('Escopo de fonte de contexto incompatível.');
      if(source.origin==='product_knowledge'){
        const key=JSON.stringify([source.provenance?.knowledgeProvider,source.provenance?.demandCardId,source.provenance?.demandCardRevision,source.provenance?.demandSourceLimit]);
        let capture=contributed.get(key);
        if(!capture){capture=await this.contributedSelection(project,user,scope,source);contributed.set(key,capture);}
        const current=capture.sources.find(item=>item.source.id===source.id);
        observed.push(current?{...current.source,required:source.required,selectionReason:source.selectionReason}:{...source,availability:'unavailable',contentHash:null});
        continue;
      }
      if(source.origin!=='project_file'&&source.origin!=='project_document'){observed.push(source);continue}
      if(!source.logicalPath)throw new Error('Fonte de contexto sem caminho lógico.');
      try{
        if(source.type==='knowledge_record'||source.type==='functional_catalog')await this.knowledgeRecords.assertCurrentKnowledgeRecordSource(project.root,source);
        const packageReference=source.provenance?.materialPolicy===packageMetadataPolicy;
        if(packageReference&&(source.origin!=='project_file'||source.type!=='reference'||!declaredPackageReference(project,source.logicalPath,this.knowledgeRecords)))throw new Error('Referência de metadados do pacote não está autorizada.');
        const raw=await this.knowledgeRecords.readScopedKnowledgeResource(project.root,source.logicalPath,orbitContextRuntime,(packageReference||source.type==='knowledge_record')?1_000_000:64_000);
        const body=packageReference?packageMetadataMaterial(raw).text:source.origin==='project_document'?(/\.ya?ml$/.test(source.logicalPath)?'':parseMarkdown(raw).body):raw;
        observed.push({...source,contentHash:source.id==='project:configuration'?hashContextValue(parseYaml(raw)):source.provenance?.selectionOnly?hashContextValue({skills:stringList(parseMarkdown(raw).metadata.skills,'skills')}):hashContextText(this.resourceSecurity.redact(body)),availability:'available',provenance:{...source.provenance,rawHash:hashContextText(raw)},observedAt:new Date().toISOString()});
      }catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;observed.push({...source,availability:'missing',contentHash:null,provenance:{...source.provenance,rawHash:null},observedAt:new Date().toISOString()})}
    }
    return observed;
  }
  async assertSelectionUnchanged(project:Project,user:string,sources:ContextSource[],scope:ContextSelectionScope={}){
    const observed=await this.observeSelection(project,user,sources,scope);
    for(let index=0;index<sources.length;index++){
      const before=sources[index],after=observed[index];
      if(before.availability!==after.availability||before.contentHash!==after.contentHash||(before.provenance?.rawHash??null)!==(after.provenance?.rawHash??null))throw new Error('Uma fonte selecionada mudou durante a composição do contexto.');
    }
  }
  async skillPrompt(id:string,user:string,additionalSkills:string[]=[],additionalAgent?:string|null,scope:ContextSelectionScope={},checkoutProject?:Project,principalAgentId?:string){
    const project=checkoutProject||await this.get(id,user);
    if(project.id!==id)throw new Error('Identidade do projeto de contexto incompatível.');
    const fatalWarnings=project.contextWarnings??project.warnings;
    if(fatalWarnings.length)throw new Error('Corrija a configuração do projeto: '+fatalWarnings.join('; '));
    const sources:ContextSource[]=[await this.configurationSource(project,user,scope)];
    const execution=project.config.execution&&typeof project.config.execution==='object'&&!Array.isArray(project.config.execution)?project.config.execution as Record<string,unknown>:{};
    const skills=[...stringList(project.config.skills,'skills'),...stringList(execution.skills,'execution.skills'),...additionalSkills];
    const agentIds=principalAgentId?[principalAgentId]:[...new Set([execution.agent,additionalAgent].filter((agent):agent is string=>agent!==undefined&&agent!==null&&agent!==''))];
    let principalText='';
    for(const agentId of agentIds){
      if(!identifier(agentId))throw new Error('Agente configurado inválido.');
      const agent=await new AgentRegistry(this).resolve(project,agentId);
      if(principalAgentId){
        sources.push(this.documentSource(project,agent,user,scope,'principal_agent'));
        principalText=`## Agente principal do projeto: ${agent.id}\n${this.resourceSecurity.redact(agent.body)}`;
      }else sources.push({...this.documentSource(project,agent,user,scope,'skill_selection_agent'),contentHash:hashContextValue({skills:stringList(agent.metadata.skills,`agent/${agentId}.skills`)}),provenance:{rawHash:agent.hash,selectionOnly:true}});
      skills.push(...stringList(agent.metadata.skills,`agent/${agentId}.skills`));
    }
    const unique=[...new Set(skills)];
    const documents=await Promise.all(unique.map(skillId=>new SkillRegistry(this).resolve(project,skillId)));
    for(const document of documents)sources.push(this.documentSource(project,document,user,scope,'selected_skill'));
    const text=[principalText,...documents.map(skill=>`## Skill do projeto: ${skill.id}\n${this.resourceSecurity.redact(skill.body)}`)].filter(Boolean).join('\n\n');
    if(text.length>60000)throw new Error('As skills do projeto excedem o limite de contexto de 60 KB.');
    await this.assertSelectionUnchanged(project,user,sources,scope);
    return {skills:unique,text,sources,assemblyPolicy:'orbit-skill-prompt/1',configuration:{projectConfigurationHash:hashContextValue(project.config),skills:unique,agents:agentIds}};
  }
  async saveExecutionDefaults(project:Project,user:string,defaults:Record<string,unknown>){
    const next={...project.config,execution:defaults};
    const target=project.resourcesRoot===project.root?join(project.root,'orbit.yaml'):join(project.resourcesRoot,'orbit.yaml');
    await mkdir(project.resourcesRoot,{recursive:true});
    await writeFile(target,stringify(next),'utf8');
    return this.get(project.id,user);
  }
  async saveWorkspaceSettings(id:string,user:string,patch:Record<string,unknown>,expectedHash:string|null){
    const project=await this.get(id,user);
    if(project.contextWarnings?.length)throw new HttpException('Corrija a configuração atual do projeto antes de alterá-la.',409);
    if(project.configObservation?.hash!==expectedHash)throw new HttpException('As configurações mudaram desde a proposta. Gere uma nova proposta antes de aplicar.',409);
    const next={...project.config,...patch};
    if(patch.execution&&typeof patch.execution==='object'&&!Array.isArray(patch.execution)){
      const before=project.config.execution&&typeof project.config.execution==='object'&&!Array.isArray(project.config.execution)?project.config.execution as Record<string,unknown>:{};
      const incoming=patch.execution as Record<string,unknown>;
      const execution={...before,...incoming};
      if(incoming.context&&typeof incoming.context==='object'&&!Array.isArray(incoming.context)){
        const context=before.context&&typeof before.context==='object'&&!Array.isArray(before.context)?before.context as Record<string,unknown>:{};
        execution.context={...context,...incoming.context};
      }
      next.execution=execution;
    }
    noSecrets(next);
    const contents=stringify(next);if(Buffer.byteLength(contents)>64000)throw new HttpException('A configuração excede 64 KB.',400);
    await mkdir(project.resourcesRoot,{recursive:true});
    const target=join(project.resourcesRoot,'orbit.yaml');let previous:string|null=null;
    try{previous=await this.resourceSecurity.readResource(project.resourcesRoot,'orbit.yaml')}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
    if((previous===null?null:hashContextText(previous))!==expectedHash)throw new HttpException('As configurações foram alteradas por outro processo. Gere uma nova proposta.',409);
    const destination=previous===null?target:await this.resourceSecurity.safePath(project.resourcesRoot,'orbit.yaml');
    const temporary=`${destination}.${randomUUID()}.tmp`;
    await writeFile(temporary,contents,{flag:'wx',mode:0o600});
    try{
      let latest:string|null=null;try{latest=await this.resourceSecurity.readResource(project.resourcesRoot,'orbit.yaml')}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
      if((latest===null?null:hashContextText(latest))!==expectedHash)throw new HttpException('As configurações foram alteradas por outro processo. Gere uma nova proposta.',409);
      await rename(temporary,destination);
    }catch(error){await unlink(temporary).catch(()=>undefined);throw error}
    return this.get(id,user);
  }
}
export class AgentRegistry {constructor(private projects:ProjectRegistry){}resolve(project:Project,id:string){return this.projects.document(project,'agents',id)}}
export class SkillRegistry {constructor(private projects:ProjectRegistry){}resolve(project:Project,id:string){return this.projects.document(project,'skills',id)}}
