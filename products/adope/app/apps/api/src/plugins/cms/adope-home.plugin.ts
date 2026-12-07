import {BadRequestException,Body,ConflictException,Controller,Get,Inject,NotFoundException,Param,Patch,Req,Res,UnauthorizedException} from '@nestjs/common';
import type {Request} from 'express';
import type {NextFunction,Response} from 'express';
import {Db} from '../../db';
import type {PluginRegistry} from '../../execution/registries';
import type {PluginDefinition} from '../contract';

type ActorRequest=Request&{orbitActor?:string};
type HomeArea='homepage'|'courses'|'membership'|'faq'|'assets';
type JsonRecord=Record<string,unknown>;

const areaDefinitions:Array<{id:string;name:string;area:HomeArea;route:string;description:string;readCapabilityName:string;writeCapabilityName:string}>= [
 {id:'adope-homepage',name:'Apresentação e identidade Adope',area:'homepage',route:'homepage',description:'Textos institucionais, chamada principal, apresentação, percurso e rodapé da home.',readCapabilityName:'Consultar apresentação e identidade da home',writeCapabilityName:'Editar apresentação e identidade da home'},
 {id:'adope-courses',name:'Formação e cursos Adope',area:'courses',route:'courses',description:'Cursos, chamadas, tópicos, status e conteúdo da seção de formação.',readCapabilityName:'Consultar cursos da Adope',writeCapabilityName:'Editar cursos da Adope'},
 {id:'adope-membership',name:'Associação Adope',area:'membership',route:'membership',description:'Apresentação da associação, benefícios e chamada para participação.',readCapabilityName:'Consultar conteúdo de associação da Adope',writeCapabilityName:'Editar conteúdo de associação da Adope'},
 {id:'adope-faq',name:'Dúvidas e privacidade Adope',area:'faq',route:'faq',description:'Perguntas frequentes e informações de privacidade exibidas no site.',readCapabilityName:'Consultar dúvidas e privacidade da Adope',writeCapabilityName:'Editar dúvidas e privacidade da Adope'},
 {id:'adope-site-assets',name:'Imagens do site Adope',area:'assets',route:'assets',description:'Vínculos de imagens da home com a biblioteca de mídia do CMS.',readCapabilityName:'Consultar imagens do site Adope',writeCapabilityName:'Editar imagens do site Adope'},
];

const permission=(area:HomeArea,action:'read'|'write')=>`adope.${area}.${action}`;
export const adopeHomePlugins:PluginDefinition[]=areaDefinitions.map(item=>({
 id:item.id,name:item.name,version:'1.0.0',parentPlugin:'adope-site',dependencies:item.area==='assets'?['adope-site','cms-content','cms-media']:['adope-site','cms-content'],description:item.description,
 handlesRoute:path=>path===`/adope/site/${item.route}`||(item.id==='adope-site-assets'&&(path==='/adope/site/assets/library'||/^\/public\/adope\/media\/[0-9a-f-]{36}$/i.test(path))),
 routePermission:(path,method)=>path.startsWith('/public/adope/media/')?null:permission(item.area,['GET','HEAD'].includes(method)?'read':'write'),
 capabilities:[
  {id:'content.read',name:item.readCapabilityName,permissions:[permission(item.area,'read')]},
  {id:'content.write',name:item.writeCapabilityName,permissions:[permission(item.area,'write')]},
 ],
 contributions:{settings:[{id:item.id,label:item.name,href:`/site?section=${item.route}`,permission:permission(item.area,'read')}]},
}));

const isRecord=(value:unknown):value is JsonRecord=>Boolean(value&&typeof value==='object'&&!Array.isArray(value));
function invalid(message:string):never{throw new BadRequestException(message)}
function sanitize(value:unknown,depth=0):unknown{
 if(depth>12)invalid('A estrutura do conteúdo excede o limite permitido.');
 if(value===null||typeof value==='boolean')return value;
 if(typeof value==='string'){if(value.length>12000)invalid('Um campo excede o limite de caracteres.');return value.trim()}
 if(typeof value==='number'){if(!Number.isFinite(value))invalid('Número inválido no conteúdo.');return value}
 if(Array.isArray(value)){if(value.length>100)invalid('Há itens demais nesta seção.');return value.map(item=>sanitize(item,depth+1))}
 if(isRecord(value)){
  const entries=Object.entries(value);if(entries.length>100)invalid('Há campos demais nesta seção.');
  const output:JsonRecord={};for(const [key,item] of entries){if(['__proto__','constructor','prototype'].includes(key))invalid('Campo inválido.');output[key]=sanitize(item,depth+1)}return output;
 }
 return invalid('Formato de conteúdo inválido.');
}
function requiredObject(parent:JsonRecord,key:string,label:string){const value=parent[key];if(!isRecord(value))invalid(`${label} inválido.`);return value}
function requiredString(value:unknown,label:string,max=12000){if(typeof value!=='string'||value.trim().length>max)invalid(`${label} inválido.`);return value.trim()}
function validHttpUrl(value:unknown,label:string,required=false){const result=requiredString(value,label,2000);if(!result&&!required)return result;try{const url=new URL(result);if(!['http:','https:'].includes(url.protocol)||!url.hostname)invalid(`${label} deve ser um endereço HTTP ou HTTPS.`)}catch{invalid(`${label} deve ser um endereço HTTP ou HTTPS.`)}return result}
function validateList(value:unknown,label:string,maxItems:number,validate:(item:unknown,index:number)=>unknown){if(!Array.isArray(value)||value.length>maxItems)invalid(`${label} inválida.`);return value.map(validate)}
function validateArea(area:HomeArea,input:unknown):JsonRecord{
 const value=sanitize(input);if(!isRecord(value)||JSON.stringify(value).length>180000)invalid('Conteúdo inválido ou grande demais.');
 if(area==='homepage'){
  for(const key of ['brand','hero','about','editorial'])requiredObject(value,key,key);
  const allow=(record:JsonRecord,keys:string[],label:string)=>{if(Object.keys(record).some(key=>!keys.includes(key)))invalid(`${label} contém campos não reconhecidos.`)};
  allow(value.brand as JsonRecord,['name','fullName','instagram','tagline','notice'],'Marca');allow(value.hero as JsonRecord,['eyebrow','title','emphasis','description'],'Apresentação');allow(value.about as JsonRecord,['eyebrow','title','description','pillars'],'Sobre');
  for(const field of ['name','fullName','tagline','notice'])requiredString((value.brand as JsonRecord)[field],`Marca · ${field}`);validHttpUrl((value.brand as JsonRecord).instagram,'Instagram da associação',true);
  for(const field of ['eyebrow','title','emphasis','description'])requiredString((value.hero as JsonRecord)[field],`Apresentação · ${field}`);
  requiredString((value.about as JsonRecord).eyebrow,'Sobre · chamada');requiredString((value.about as JsonRecord).title,'Sobre · título');requiredString((value.about as JsonRecord).description,'Sobre · texto');
  validateList((value.about as JsonRecord).pillars,'Pilares',12,item=>{if(!isRecord(item))invalid('Pilar inválido.');requiredString(item.title,'Título do pilar');requiredString(item.description,'Texto do pilar');return item});
  const editorial=value.editorial as JsonRecord;
  allow(editorial,editorialKeys.homepage,'Conteúdo editorial');
  for(const key of editorialKeys.homepage)if(!(key in editorial))invalid(`Conteúdo editorial ausente: ${key}.`);
  for(const key of ['formation','membershipEyebrow','faq'])if(key in editorial)invalid(`A seção ${key} pertence a outro subplugin.`);
  const heroNote=requiredObject(editorial,'heroNote','Destaque');allow(heroNote,['first','second'],'Destaque');requiredString(heroNote.first,'Destaque · primeira linha');requiredString(heroNote.second,'Destaque · segunda linha');
  validateList(editorial.values,'Valores',30,item=>requiredString(item,'Valor',500));
  const aboutNote=validateList(editorial.aboutNote,'Texto de apoio',10,item=>requiredString(item,'Texto de apoio',1000));if(aboutNote.length<2)invalid('Informe as duas linhas de apoio institucional.');
  const journey=requiredObject(editorial,'journey','Percurso');allow(journey,['eyebrow','title','emphasis','cards'],'Percurso');for(const field of ['eyebrow','title','emphasis'])requiredString(journey[field],`Percurso · ${field}`);
  validateList(journey.cards,'Etapas do percurso',30,item=>{if(!isRecord(item))invalid('Etapa do percurso inválida.');if(Object.keys(item).some(key=>!['number','title','text','label','subject'].includes(key)))invalid('Etapa do percurso contém campos não reconhecidos.');for(const field of ['number','title','text','label','subject'])requiredString(item[field],`Etapa do percurso · ${field}`);if(!['encontrar-doula','associacao','formacao','contato'].includes(String(item.subject)))invalid('Ação da etapa do percurso inválida.');return item});
  for(const key of ['agenda']){const section=requiredObject(editorial,key,key);allow(section,['eyebrow','title','emphasis','description'],key);for(const field of ['eyebrow','title','emphasis','description'])requiredString(section[field],`${key} · ${field}`)}
  const knowledge=requiredObject(editorial,'knowledge','Saberes');allow(knowledge,['eyebrow','title','emphasis'],'Saberes');for(const field of ['eyebrow','title','emphasis'])requiredString(knowledge[field],`Saberes · ${field}`);
  const closing=requiredObject(editorial,'closing','Chamada final');allow(closing,['eyebrow','title','emphasis','action'],'Chamada final');for(const field of ['eyebrow','title','emphasis','action'])requiredString(closing[field],`Chamada final · ${field}`);
  requiredString(editorial.footer,'Rodapé');
  return value;
 }
 if(area==='courses'){
  if(Object.keys(value).some(key=>!['courses','editorial'].includes(key)))invalid('Campo não permitido na seção de formação.');
  const editorial=requiredObject(value,'editorial','Conteúdo editorial');if(Object.keys(editorial).length!==1||!isRecord(editorial.formation))invalid('Cabeçalho de formação inválido.');
  if(Object.keys(editorial.formation).some(key=>!['eyebrow','title','emphasis','description'].includes(key)))invalid('Cabeçalho de formação inválido.');
  validateList(value.courses,'Cursos',40,item=>{if(!isRecord(item))invalid('Curso inválido.');if(Object.keys(item).some(key=>!['title','tag','description','status','topics','source'].includes(key)))invalid('Curso contém campos não reconhecidos.');for(const field of ['title','tag','description','status'])requiredString(item[field],`Curso · ${field}`);validateList(item.topics,'Tópicos do curso',30,topic=>requiredString(topic,'Tópico',1000));if(item.source!==undefined)requiredString(item.source,'Referência do curso',2000);return item});
  return value;
 }
 if(area==='membership'){
  if(Object.keys(value).some(key=>!['membership','editorial'].includes(key)))invalid('Campo não permitido na seção de associação.');
  const membership=requiredObject(value,'membership','Associação'),editorial=requiredObject(value,'editorial','Conteúdo editorial');if(Object.keys(value).some(key=>!['membership','editorial'].includes(key))||Object.keys(membership).some(key=>!['title','description','benefits','note'].includes(key))||Object.keys(editorial).length!==1)invalid('Conteúdo de associação inválido.');
  for(const field of ['title','description','note'])requiredString(membership[field],`Associação · ${field}`);validateList(membership.benefits,'Benefícios',40,item=>requiredString(item,'Benefício',1500));requiredString(editorial.membershipEyebrow,'Chamada da associação');return value;
 }
 if(area==='faq'){
  if(Object.keys(value).some(key=>!['faq','privacy','editorial'].includes(key)))invalid('Campo não permitido em dúvidas e privacidade.');
  const privacy=requiredObject(value,'privacy','Privacidade'),editorial=requiredObject(value,'editorial','Conteúdo editorial');if(Object.keys(value).some(key=>!['faq','privacy','editorial'].includes(key))||Object.keys(privacy).some(key=>!['title','paragraphs'].includes(key))||Object.keys(editorial).length!==1||!isRecord(editorial.faq)||Object.keys(editorial.faq).some(key=>!['eyebrow','title','emphasis','description'].includes(key)))invalid('Cabeçalho de dúvidas inválido.');for(const key of ['eyebrow','title','emphasis','description'])requiredString(editorial.faq[key],`Dúvidas · ${key}`);
  validateList(value.faq,'Perguntas frequentes',60,item=>{if(!isRecord(item))invalid('Pergunta inválida.');if(Object.keys(item).some(key=>!['question','answer'].includes(key)))invalid('Pergunta contém campos não reconhecidos.');requiredString(item.question,'Pergunta');requiredString(item.answer,'Resposta');return item});
  requiredString(privacy.title,'Privacidade · título');validateList(privacy.paragraphs,'Textos de privacidade',30,item=>requiredString(item,'Texto de privacidade'));return value;
 }
 if(area==='assets'){
  if(Object.keys(value).length!==1)invalid('Campo não permitido na biblioteca de imagens.');const media=requiredObject(value,'media','Biblioteca de imagens');if(Object.keys(media).some(key=>!['logo','hero','courses','membership','articles'].includes(key)))invalid('Biblioteca de imagens contém campos não reconhecidos.');
  const validateAsset=(asset:unknown)=>{if(!isRecord(asset))invalid('Imagem inválida.');if(Object.keys(asset).some(key=>!['src','alt','caption','sourceUrl','width','height'].includes(key)))invalid('Imagem contém campos não reconhecidos.');const src=requiredString(asset.src,'Arquivo da imagem',12000000);if(!(src.startsWith('/')&&!src.startsWith('//')&&!src.includes('\\')||/^https?:\/\//i.test(src)||/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(src)))invalid('Origem da imagem inválida.');requiredString(asset.alt,'Texto alternativo',500);requiredString(asset.caption,'Legenda',1000);validHttpUrl(asset.sourceUrl,'Referência da imagem');for(const key of ['width','height'])if(!Number.isInteger(asset[key])||Number(asset[key])<1||Number(asset[key])>12000)invalid(`Dimensão de imagem inválida: ${key}.`);return asset};
  for(const key of ['logo','hero','membership'])validateAsset(media[key]);validateList(media.courses,'Imagens de cursos',40,validateAsset);
  if(!isRecord(media.articles))invalid('Imagens editoriais inválidas.');for(const asset of Object.values(media.articles))validateAsset(asset);return value;
 }
 return invalid('Seção de conteúdo inexistente.');
}

const editorialKeys:Record<HomeArea,string[]>={
 homepage:['heroNote','values','aboutNote','journey','agenda','knowledge','closing','footer'],
 courses:['formation'],membership:['membershipEyebrow'],faq:['faq'],assets:[],
};
function sectionContent(bundle:JsonRecord,area:HomeArea):JsonRecord{
 const content=isRecord(bundle.content)?bundle.content:{};const editorial=isRecord(content.editorial)?content.editorial:{};
 if(area==='homepage')return {brand:content.brand,hero:content.hero,about:content.about,editorial:Object.fromEntries(editorialKeys.homepage.map(key=>[key,editorial[key]]))};
 if(area==='courses')return {courses:content.courses,editorial:{formation:editorial.formation}};
 if(area==='membership')return {membership:content.membership,editorial:{membershipEyebrow:editorial.membershipEyebrow}};
 if(area==='faq')return {faq:content.faq,privacy:content.privacy,editorial:{faq:editorial.faq}};
 return {media:content.media};
}
function applySection(bundle:JsonRecord,area:HomeArea,value:JsonRecord){
 const content=isRecord(bundle.content)?bundle.content:{};bundle.content=content;
 if(area==='homepage'){content.brand=value.brand;content.hero=value.hero;content.about=value.about;}
 if(area==='courses')content.courses=value.courses;
 if(area==='membership')content.membership=value.membership;
 if(area==='faq'){content.faq=value.faq;content.privacy=value.privacy;}
 if(area==='assets')content.media=value.media;
 if(['homepage','courses','membership','faq'].includes(area)){
  const editorial=isRecord(content.editorial)?content.editorial:{};content.editorial=editorial;
  for(const key of editorialKeys[area])editorial[key]=(value.editorial as JsonRecord)[key];
 }
 delete content.events;
}

@Controller()
export class AdopeHomeController{
 constructor(@Inject(Db) private db:Db){}
 private area(value:string):HomeArea{const match=areaDefinitions.find(item=>item.route===value);if(!match)throw new NotFoundException('Área do site não encontrada.');return match.area}
 private async entry(){const row=await this.db.one<{id:string;revision:number;title:string;slug:string;excerpt:string;content:string;status:string;template_slug:string;term_ids:string[]}>('SELECT e.id,e.revision,e.title,e.slug,e.excerpt,e.content,e.status,e.template_slug,COALESCE(array_agg(et.term_id) FILTER(WHERE et.term_id IS NOT NULL),\'{}\') AS term_ids FROM cms_entries e LEFT JOIN cms_entry_terms et ON et.entry_id=e.id WHERE e.slug=\'home\' GROUP BY e.id');if(!row)throw new NotFoundException('Página inicial ainda não foi criada no CMS.');return row}
 @Get('adope/site/:section') async get(@Param('section')section:string){const area=this.area(section),entry=await this.entry();let bundle:JsonRecord;try{bundle=JSON.parse(entry.content) as JsonRecord}catch{throw new ConflictException('O conteúdo da home precisa ser reparado antes da edição.')}const value=sectionContent(bundle,area);if(area==='assets')await this.publicizeMedia(value);return {revision:entry.revision,value}}
 private async publicizeMedia(value:JsonRecord){const media=value.media as JsonRecord;const normalize=async(asset:unknown)=>{if(!isRecord(asset)||typeof asset.src!=='string'||!asset.src.startsWith('data:image/'))return;if(asset.src.length>12000000)throw new ConflictException('Uma imagem da home excede o limite de mídia aceito.');const row=await this.db.one<{id:string}>('SELECT id FROM cms_media WHERE url=$1',[asset.src]);if(!row)throw new ConflictException('Uma imagem da home não está registrada na biblioteca de mídia.');asset.src=`/api/public/adope/media/${row.id}`};await Promise.all([normalize(media.logo),normalize(media.hero),normalize(media.membership),...(Array.isArray(media.courses)?media.courses.map(normalize):[]),...(isRecord(media.articles)?Object.values(media.articles).map(normalize):[])]);}
 @Get('adope/site/assets/library') async mediaLibrary(){const rows=await this.db.query<{id:string;name:string;url:string;alt_text:string;mime_type:string}>('SELECT id,name,url,alt_text,mime_type FROM cms_media ORDER BY created_at DESC LIMIT 250');return rows.map(row=>({...row,url:row.url.startsWith('data:image/')?`/api/public/adope/media/${row.id}`:row.url}))}
 @Get('public/adope/media/:id') async publicMedia(@Param('id')id:string,@Res()response:Response){if(!/^[0-9a-f-]{36}$/i.test(id))return response.status(404).end();const row=await this.db.one<{url:string;mime_type:string}>('SELECT url,mime_type FROM cms_media WHERE id=$1',[id]);const match=row?.url.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/);if(!match)return response.status(404).end();response.setHeader('Content-Type',match[1]);response.setHeader('Content-Length',String(Buffer.from(match[2],'base64').byteLength));response.setHeader('X-Content-Type-Options','nosniff');response.setHeader('Cache-Control','public, max-age=3600, immutable');return response.send(Buffer.from(match[2],'base64'))}
 @Patch('adope/site/:section') async update(@Req()request:ActorRequest,@Param('section')section:string,@Body()body:Record<string,unknown>){
  const area=this.area(section);if(!Number.isInteger(body.expectedRevision)||Number(body.expectedRevision)<1)throw new BadRequestException('Informe a versão atual do conteúdo.');
  const value=validateArea(area,body.value);const actor=request.orbitActor;if(!actor)throw new UnauthorizedException('Sessão inválida.');
  const client=await this.db.pool.connect();try{
   await client.query('BEGIN');const prior=(await client.query<{id:string;revision:number;title:string;slug:string;excerpt:string;content:string;status:string;featured_media_id:string|null;template_slug:string}>("SELECT id,revision,title,slug,excerpt,content,status,featured_media_id,template_slug FROM cms_entries WHERE slug='home' FOR UPDATE")).rows[0];
   if(!prior)throw new NotFoundException('Página inicial ainda não foi criada no CMS.');if(prior.revision!==Number(body.expectedRevision))throw new ConflictException('A página foi alterada por outra sessão. Recarregue a seção antes de salvar.');
   const bundle=JSON.parse(prior.content) as JsonRecord;applySection(bundle,area,value);
   await client.query('INSERT INTO cms_revisions(entry_id,revision,actor_id,snapshot) VALUES($1,$2,$3,$4)',[prior.id,prior.revision,actor,JSON.stringify({title:prior.title,slug:prior.slug,excerpt:prior.excerpt,content:prior.content,status:prior.status,featured_media_id:prior.featured_media_id})]);
   const saved=await client.query<{revision:number}>('UPDATE cms_entries SET content=$2,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING revision',[prior.id,JSON.stringify(bundle)]);await client.query('COMMIT');return {revision:saved.rows[0].revision,value:sectionContent(bundle,area)};
  }catch(error){await client.query('ROLLBACK');throw error}finally{client.release()}
 }
}

export function adopeHomeFeatureAccess(registry:PluginRegistry){return(req:Request,res:Response,next:NextFunction)=>{
 if(/^\/public\/adope\/media\/[0-9a-f-]{36}$/i.test(req.path)){
  if(!registry.isEnabled('cms-toolkit')||!registry.isEnabled('cms-media')||!registry.isEnabled('adope-site')||!registry.isEnabled('adope-site-assets'))return res.status(404).end();
  return next();
 }
 const match=req.path.match(/^\/adope\/site\/(homepage|courses|membership|faq|assets)(?:\/library)?$/);if(!match)return next();
 const area=areaDefinitions.find(item=>item.route===match[1]);
 if(!registry.isEnabled('cms-toolkit')||!registry.isEnabled('cms-content')||!registry.isEnabled('adope-site')||!area||!registry.isEnabled(area.id)||(area.area==='assets'&&!registry.isEnabled('cms-media')))return res.status(409).json({message:'A composição editorial da Adope ou esta seção do CMS não está habilitada.'});
 return next();
}}

export function adopeHomeCmsEntryAccess(db:Db){return async(req:Request&{body?:Record<string,unknown>},res:Response,next:NextFunction)=>{
 if(!req.path.startsWith('/site/entries'))return next();
 const reject=()=>res.status(409).json({message:'A página inicial é administrada pelas seções próprias do CMS da Adope.'});
 if(req.method==='POST'&&req.path==='/site/entries'){
  const slug=String(req.body?.slug||req.body?.title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  if(slug==='home')return reject();
  return next();
 }
 const match=req.path.match(/^\/site\/entries\/([0-9a-f-]{36})$/i);
 if(match&&['PATCH','DELETE'].includes(req.method)){
  const row=await db.one<{slug:string}>('SELECT slug FROM cms_entries WHERE id=$1',[match[1]]);
  if(row?.slug==='home')return reject();
  if(req.method==='PATCH'){
   const slug=String(req.body?.slug||req.body?.title||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
   if(slug==='home')return reject();
  }
 }
 return next();
}}
