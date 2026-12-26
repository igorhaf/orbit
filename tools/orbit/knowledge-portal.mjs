import {canonical,digest} from './ucs-contract.mjs';
import {check,pin} from './feature-plan.mjs';

const schema='orbita-knowledge-portal/1';
const clean=value=>[...new Set(value.filter(Boolean))].sort();
const literal=value=>typeof value==='string'?value:canonical(value);
const text=values=>values?.map(literal).join(' · ')||'';
const groups={
  component:'Módulos',module:'Módulos',contract:'Contratos e APIs',delivery:'Operação',environment:'Operação',
  branch:'Histórico',candidate:'Histórico',repository:'Histórico',card:'Cards',feature:'Cards',execution:'Execuções',
  evidence:'Testes e evidências',reference:'Decisões e documentos'
};
const human=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const hashPart=value=>digest([schema,value]);
const fields=(pairs)=>pairs.filter(([,value])=>value!==undefined&&value!==null&&value!=='')
  .map(([title,value])=>({title,body:literal(value)}));

function atlasSections(node,edges){
  return fields([
    ['Responsabilidade',node.responsibility],['Descrição',node.description!==node.label?node.description:null],
    ['Capacidades',text(node.capabilities)],['Regras',text(node.rules)],
    ['Entrada',text(node.inputs)],['Saída',text(node.outputs)],['Contrato',node.contract],
    ['Caminhos de origem',text(node.paths?.map(item=>item.path))],['Arquivos alterados',text(node.files)],
    ['Critérios de aceite',node.card?text(node.outputs):null],['Histórico do Card',node.changes],
    ['Testes e cobertura',node.proof],['Verificações',node.proofs],['Decisão da composição',node.fitness],
    ['Agente',node.agent],['Política aplicada',node.policy],['Referência da execução',node.reference],
    ['Branch',node.branch],['Diferenças Git',node.deltas],['Tag',node.observed.tag],
    ['Commit do componente',node.observed.commit],['Versão',node.observed.version],
    ['Versão desejada',node.kind==='delivery'?node.expected:null],
    ['Versão instalada',node.kind==='delivery'?node.installed.commit??'desconhecida':null],
    ['Disponibilidade',node.runtime],['Dependências',text(edges.map(edge=>edge.kind+' → '+edge.to))],
    ['Evidências',text(node.evidence)]
  ]);
}
const approvedLayer=layer=>({validado:'aprovado',planejado:'proposto',parcial:'incompleto',bloqueado:'incompleto',
  'legado/inativo':'desatualizado',desconhecido:'incompleto'})[layer]??'observado';
function folderOf(node){
  if(/agent|catalog_dev|runner|policy|model|tool/.test(node.id))return 'Agentes e políticas';
  return groups[node.kind]??'Arquitetura';
}
const sources=new Map([
  ['checkout',['Permissões da jornada','Contratos e APIs','Valor mínimo']],
  ['guard',['Validador de permissões','Fluxos','Aplicação da regra']],
  ['map',['Mapa do contrato','Arquitetura','Valor representado']],
  ['guide',['Guia de confirmação','Negócio','Condição de aceite']],
  ['cost',['Estoque de componentes','Negócio','Quantidade']],
  ['note',['Decisão da revisão','Decisões e documentos','Decisão']]
]);
const noteDDL=`
CREATE TABLE IF NOT EXISTS orbit_ucs.okp_annotation(
  audience text NOT NULL, document text NOT NULL, revision integer NOT NULL CHECK(revision>0),
  body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 1200), author text NOT NULL,
  base text NOT NULL, created timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(audience,document,revision)
)`;

// Annotations have independent revisions and authority. Only the immutable source
// pin ties an editorial revision to a generated section.
export async function portalAnnotations(pool){
  await pool.query(noteDDL);
  const read=async(audience,id)=>(await pool.query(
    'SELECT revision,body,author,base,created FROM orbit_ucs.okp_annotation WHERE audience=$1 AND document=$2 ORDER BY revision',
    [audience,id])).rows.map(row=>({...row,created:row.created.toISOString()}));
  async function append(audience,id,expected,base,author,body){
    check(typeof body==='string'&&body.trim()&&body.length<=1200&&!/[\0-\x08\x0b-\x1f]/.test(body)&&
      Number.isSafeInteger(expected)&&expected>=0,'invalid-annotation');
    const inserted=await pool.query(`INSERT INTO orbit_ucs.okp_annotation(audience,document,revision,body,author,base)
      SELECT $1,$2,$3::integer+1,$4,$5,$6 WHERE $3=(SELECT COALESCE(max(revision),0) FROM orbit_ucs.okp_annotation
        WHERE audience=$1 AND document=$2) ON CONFLICT DO NOTHING`,[audience,id,expected,body.trim(),author,base]);
    check(inserted.rowCount===1,'stale-annotation');
  }
  return {read,append};
}

function digestMatch(cause,item,info){
  return item.cause===cause.digest&&info.pins.some(ref=>ref.id===cause.id&&ref.hash===cause.hash&&ref.version===cause.version);
}
export function knowledgePortal({engine,host,atlas,annotations,allow,library=null,manuals=()=>[]}){
  check(engine&&host?.actorId&&host.scope&&annotations&&typeof allow==='function','invalid-portal');
  const scope=Object.freeze(structuredClone(host.scope));
  const actor=host.actorId;
  const scopeKey=digest(scope);
  const session=host.aclVersion,product=host.product;
  const audience=digest(['portal',scope,host.product,host.aclVersion]);
  function grant(action,document){
    check(host.actorId===actor&&host.product===product&&host.aclVersion===session&&digest(host.scope)===scopeKey&&host.authorize(null,'OKP')===true&&
      allow({action,document,actor,scope:structuredClone(scope)})===true,'portal-forbidden');
  }
  const editions=new Map();
  const sections=new Map();
  const pages=new Map();
  const generated=new Map();
  function publish(input,build){
    const key=hashPart(input);
    if(pages.has(key))return pages.get(key);
    const metadata=build();
    const blocks=metadata.sections.map(row=>{
      const id=hashPart(row);
      if(!sections.has(id))sections.set(id,Object.freeze({...row,id}));
      return sections.get(id);
    });
    const document={...metadata,sections:blocks};
    const value=Object.freeze({...document,signature:hashPart(document)});
    Object.freeze(value.links);
    Object.freeze(value.sections);
    Object.freeze(value.tags);
    pages.set(key,value);
    return value;
  }
  async function capture({targets=[],snapshot=null,cause=null}){
    grant('capture',snapshot);
    const view=snapshot?atlas.get(snapshot):null;
    const batch=targets.length?await engine.slice(targets,host,{purpose:'planning',maxBytes:65536}):null;
    check(batch||view,'empty-portal');
    if(cause)check(batch?.items.some(row=>row.cause===digest(cause))&&cause.id&&pin(cause.hash),'unrelated-card');
    const stored=new Map();
    if(batch){
      for(const row of batch.items){
        const checked=await engine.inspect(row.subject);
        check(checked.version===row.revision&&!checked.stale&&row.hash===checked.hash,'source-advanced');
        stored.set(row.subject,{approval:checked.approval,source:checked.origin.commit??null,
          pins:checked.origin.pins.map(item=>({id:item.id,version:item.version,hash:item.hash}))});
      }
    }
    if(cause)check(batch.items.some(item=>digestMatch({digest:digest(cause),...cause},item,stored.get(item.subject))),'card-pin-missing');
    const profiles=view&&library?await library.browse():[];
    const version={catalog:profiles.map(row=>[row.id,row.revision,row.document]),audience,snapshot,targets:[...targets],manifest:batch?.manifest??null,
      stamp:view?.recorded??new Date().toISOString(),stage:view?.stage??scope.environment,
      cause:cause?{digest:digest(cause),id:cause.id,hash:cause.hash,version:cause.version,tree:cause.tree,quality:cause.quality,execution:cause.executionId,cardId:cause.card.id,revision:cause.card.version}:null};
    const {stamp,...selection}=version;
    const id=digest(selection);
    if(editions.has(id))return id;
    grant('capture',snapshot);
    editions.set(id,{...version,id,stored,profiles});
    return id;
  }
  async function authorize(id,operation){
    const edition=editions.get(id);
    check(edition,'unknown-edition');
    grant(operation,id);
    const view=edition.snapshot?atlas.get(edition.snapshot):null;
    const result=edition.manifest?await engine.slice(edition.targets,host,{purpose:operation==='export'?'export':'planning',
      historical:edition.manifest,maxBytes:65536}):null;
    check(!result||result.manifest===edition.manifest,'foreign-manifest');
    grant(operation,id);
    return {edition,view,items:result?.items??[]};
  }
  async function build(id,operation='read'){
    const {edition,view,items}=await authorize(id,operation);
    const docs=new Map(),adjacent=new Map();
    const add=item=>{check(!docs.has(item.id),'duplicate-document');docs.set(item.id,item);};
    const start=pages.size,initial=sections.size;
    if(view&&generated.has(view.id)){
      for(const row of generated.get(view.id))add(row);
    }else if(view){
      for(const link of view.edges){
        if(!adjacent.has(link.from))adjacent.set(link.from,[]);
        adjacent.get(link.from).push(link);
      }
      for(const node of view.nodes){
        const edges=adjacent.get(node.id)??[];
        add(publish(['atlas',node.signature,edges],()=>({
          id:node.id,title:node.label,project:node.project,domain:folderOf(node),layer:node.kind,
          status:node.divergence==='divergente'?'conflitante':approvedLayer(node.layer),
          tags:clean([node.acronym,node.branch,node.observed.tag,node.owner,node.layer,node.runtime,node.repository]),
          source:{system:'OPA',node:node.id,signature:node.signature,paths:node.paths??[],proof:node.reference??null},
          versions:node.observed,links:clean([node.parent,...node.children,...edges.map(row=>row.to)]),
          sections:atlasSections(node,edges)
        })));
      }
    }
    if(view&&!generated.has(view.id))generated.set(view.id,[...docs.values()]);
    if(view){
      for(const manual of manuals(view.source.commit)){
        add(publish(['manual',manual.source],()=>manual));
      }
    }
    if(edition.profiles.length){
      const visible=new Set((await library.browse()).map(row=>row.id));
      for(const row of edition.profiles){
        if(!visible.has(row.id))continue;
        add(publish(['profile',row.id,row.revision,row.document,row.status,row.authorized],()=>({
          id:'agent-'+row.id,title:row.label,domain:'Agentes e políticas',layer:row.area,project:'workspace',
          status:row.revision?'aprovado':'observado',tags:clean([...row.tags,row.role,row.id]),
          versions:{revision:row.revision},source:{system:'G26',path:row.source,artifact:row.document},links:[],
          sections:fields([['Papel',row.role],['Responsabilidade',row.details],['Capacidades',text(row.capabilities)],
            ['Ferramentas autorizadas',text(row.authorized)],['Insumos',text(row.inputs)],['Critérios',text(row.outputs)],
            ['Skills',text(row.skills)],['Disponibilidade',row.status]])
        })));
      }
    }
    const names=new Map(items.map(row=>[row.hash,'oke-'+row.subject]));
    for(const item of items){
      const info=edition.stored.get(item.subject);
      const cause=edition.cause&&digestMatch(edition.cause,item,info)?edition.cause:null;
      const status='aprovado';
      const [title,domain,field]=sources.get(item.subject)??[item.subject,'Conhecimento','Declaração'];
      const links=item.dependencies.map(hash=>names.get(hash));
      check(links.every(Boolean),'missing-portal-parent');
      add(publish(['oke',item.hash,info,cause,status],()=>({
        id:'oke-'+item.subject,title,domain,layer:item.authority,project:scope.projectId,status,
        tags:[item.subject,item.authority],links,versions:{commit:info.source,revision:item.revision},
        source:{system:'OKE',subject:item.subject,revision:item.revision,approval:info.approval,origin:item.origin,
          artifact:item.hash,commit:item.commit,cause:item.cause,pins:info.pins},
        sections:fields([...item.statements.map(statement=>[field,statement]),['Card causal',cause],['Fontes fixadas',info.pins.length?info.pins:null]])
      })));
    }
    if(edition.manifest){
      for(const item of items){
        if((await engine.inspect(item.subject,item.revision)).stale){
          const doc=docs.get('oke-'+item.subject);
          docs.set(doc.id,{...doc,status:'desatualizado'});
        }
      }
    }
    grant(operation,id);
    if(view)atlas.get(view.id);
    return {id,docs,source:{id,stage:edition.stage,recorded:edition.stamp,manifest:edition.manifest,snapshot:edition.snapshot,git:view?.source.commit??null,labels:view?.source.labels??[]},
      built:pages.size-start,updatedSections:sections.size-initial};
  }
  async function book(id,operation='read'){
    const {docs,source,built,updatedSections}=await build(id,operation);
    const records=new Map();
    for(const row of docs.values()){
      check(allow({action:operation,document:row.id,actor,scope})===true,'portal-forbidden');
      const links=row.links.filter(link=>docs.has(link));
      // Sources containing a private dependency cannot be published in isolation.
      check(links.length===row.links.length,'private-link');
      records.set(row.id,row);
    }
    grant(operation,id);
    const menu=[...records.values()].map(({id,title,domain,layer,project,status,tags,signature,versions})=>
      ({id,title,domain,layer,project,status,tags,signature,versions}));
    function search({q='',domain='',layer='',project='',status='',tag='',release=''}={}){
      check(typeof q==='string'&&q.length<=140,'invalid-search');
      grant(operation,id);
      const terms=human(q.trim()).split(/\s+/u);
      return menu.filter(row=>{
        if(domain&&row.domain!==domain||layer&&row.layer!==layer||project&&row.project!==project||
          status&&row.status!==status||tag&&!row.tags.includes(tag)||release&&
          ![row.versions.commit,row.versions.tag,row.versions.release,row.versions.version].includes(release))return false;
        const doc=records.get(row.id);
        const corpus=human([row.id,row.title,row.domain,row.layer,row.project,...row.tags,...doc.sections.map(item=>item.body)].join(' '));
        return terms.every(term=>corpus.includes(term));
      }).map(row=>structuredClone(row));
    }
    return {records:structuredClone(records),menu:structuredClone(menu),search,source,built,updatedSections};
  }
  async function read(version,id,action='read'){
    const collection=await book(version,action);
    const page=collection.records.get(id);
    check(page,'missing-document');
    grant(action,id);
    const notes=await annotations.read(digest([audience,collection.source.stage,page.project]),id);
    grant(action,id);
    const previous=notes.at(-1);
    const status=page.status==='desatualizado'?page.status:previous&&previous.base!==page.signature?'conflitante':page.status;
    return structuredClone({schema,document:{...page,status},source:collection.source,notes,
      references:page.links.map(key=>collection.records.get(key)).filter(Boolean).map(({id,title,signature})=>({id,title,signature}))});
  }
  async function annotate({version,id,base,expected,body}){
    const {document,source}=await read(version,id,'annotate');
    check(document.signature===base&&version===[...editions.keys()].at(-1),'outdated-document');
    grant('annotate',id);
    await annotations.append(digest([audience,source.stage,document.project]),id,expected,base,actor,body);
    return read(version,id);
  }
  async function compare(before,after,id){
    const a=await book(before,'compare'),b=await book(after,'compare');
    const delta=[];
    for(const key of clean([...a.records.keys(),...b.records.keys()])){
      const left=a.records.get(key),right=b.records.get(key);
      if(left?.signature!==right?.signature)delta.push({id:key,before:left?.signature??null,after:right?.signature??null,
        title:(left??right).title});
    }
    const left=a.records.get(id),right=b.records.get(id);
    check(left||right,'missing-document');
    const byTitle=row=>new Map((row?.sections??[]).map(section=>[section.title,section]));
    const old=byTitle(left),current=byTitle(right);
    const comparisons=clean([...old.keys(),...current.keys()]).map(title=>({
      title,before:old.get(title)?.body??null,after:current.get(title)?.body??null,
      changed:old.get(title)?.id!==current.get(title)?.id
    }));
    grant('compare',id);
    return {delta,comparisons};
  }
  async function exportPage(version,id,format){
    check(['json','md'].includes(format),'unsupported-format');
    const result=await read(version,id,'export');
    const {document,notes,references,source}=result;
    const safe=value=>String(value).replace(/[\\<>\[\]*_`#!|~]/g,ch=>'&#'+ch.charCodeAt(0)+';')
      .replace(/^([ \t]*[-+>]|[ \t]*[0-9]+\.)/gm,'\\$1');
    const data={...result,checksum:digest(result)};
    const lines=['# '+safe(document.title),'',safe(document.status)+' · '+safe(source.stage)+' · '+source.recorded,
      '','## Referência',safe(canonical(document.source)),'',...document.sections.flatMap(block=>['## '+safe(block.title),safe(block.body),'']),
      '## Anotações humanas',...notes.map(row=>safe(row.author+' · v'+row.revision+' · '+row.created+' · '+row.body)),
      '','## Links',...references.map(row=>safe(row.title+' · '+row.id+' · '+row.signature)),
      '','Edição '+source.id,'Documento '+document.signature,'Prova '+data.checksum];
    grant('export',id);
    return format==='json'?{extension:format,type:'application/json',download:JSON.stringify(data,null,2)+'\n'}:
      {extension:format,type:'text/markdown',download:lines.join('\n')+'\n'};
  }
  function history(){
    return [...editions.values()].map(({id,stage,stamp,snapshot,manifest})=>{
      grant('read',id);
      const source=snapshot?atlas.get(snapshot).source:null;
      return {id,stage,stamp,manifest,commit:source?.commit??null,labels:source?.labels??[]};
    });
  }
  return {capture,book,read,compare,annotate,exportPage,history};
}
