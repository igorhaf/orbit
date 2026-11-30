import {Body,Controller,Delete,Get,Inject,Injectable,Param,Patch,Post,Query,Req,HttpException} from '@nestjs/common';
import type {Request} from 'express';
import type {NextFunction,Response} from 'express';
import {Db} from '../../db';
import type {PluginDefinition} from '../contract';
import type {PluginRegistry} from '../../execution/registries';

type ActorRequest=Request&{orbitActor?:string};
type EntryInput={kind?:unknown;title?:unknown;slug?:unknown;excerpt?:unknown;content?:unknown;status?:unknown;featuredMediaId?:unknown;termIds?:unknown;scheduledAt?:unknown;templateSlug?:unknown};
type CmsEntryRow={id:string;revision:number;title:string;slug:string;excerpt:string;content:string;status:string;featured_media_id:string|null;published_at:Date|null};
const fail=(message:string,status=400):never=>{throw new HttpException({message},status)};
const clean=(value:unknown,label:string,max:number,required=false)=>{if(typeof value!=='string')return required?fail(`${label} inválido.`):'';const result=value.trim();if((required&&!result)||result.length>max)fail(`${label} inválido.`);return result};
const slugify=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,160);
const id=(value:string|undefined)=>{if(!value||!/^[0-9a-f-]{36}$/i.test(value))fail('ID inválido.');return value};
const statuses=new Set(['draft','published','scheduled','archived']);

const capability=(name:string,action:string)=>({id:`${name}.${action}`,name,permissions:[`cms.${name}.${action}`]});
const owns=(prefix:string)=>(path:string)=>path===prefix||path.startsWith(`${prefix}/`);
const route=(path:string,method:string)=>{
 if(path==='/site/public'||path.startsWith('/site/public/'))return null;
 const action=['GET','HEAD'].includes(method)?'read':'write';
 if(path.startsWith('/site/media'))return `cms.media.${action}`;
 if(path.startsWith('/site/taxonomies'))return `cms.taxonomy.${action}`;
 if(path.startsWith('/site/navigation'))return `cms.navigation.${action}`;
 if(path.startsWith('/site/templates'))return `cms.templates.${action}`;
 return `cms.content.${action}`;
};

// The base is a catalog/compatibility anchor only. It is intentionally inert:
// feature permissions and routes belong to the installed child plugins.
export const cmsToolkitPlugin:PluginDefinition={id:'cms-toolkit',name:'Toolkit de CMS',version:'2.0.0',description:'Plugin base agnóstico para composição de CMS; sem subplugins não registra rotas, permissões nem recursos de produto.'};
export const cmsContentPlugin:PluginDefinition={id:'cms-content',name:'Conteúdo e páginas',version:'1.0.0',parentPlugin:'cms-toolkit',dependencies:['cms-toolkit'],description:'Páginas, artigos, estados de publicação, links permanentes e revisões.',handlesRoute:owns('/site'),routePermission:route,capabilities:[capability('content','read'),capability('content','write')]};
export const cmsMediaPlugin:PluginDefinition={id:'cms-media',name:'Biblioteca de mídia',version:'1.0.0',parentPlugin:'cms-toolkit',dependencies:['cms-toolkit'],description:'Biblioteca de mídia e imagens destacadas.',capabilities:[capability('media','read'),capability('media','write')]};
export const cmsTaxonomyPlugin:PluginDefinition={id:'cms-taxonomy',name:'Categorias e tags',version:'1.0.0',parentPlugin:'cms-toolkit',dependencies:['cms-toolkit','cms-content'],description:'Taxonomias reutilizáveis para classificar páginas e artigos.',capabilities:[capability('taxonomy','read'),capability('taxonomy','write')]};
export const cmsNavigationPlugin:PluginDefinition={id:'cms-navigation',name:'Menus de navegação',version:'1.0.0',parentPlugin:'cms-toolkit',dependencies:['cms-toolkit','cms-content'],description:'Menus compostos por links internos e externos.',capabilities:[capability('navigation','read'),capability('navigation','write')]};
export const cmsTemplatesPlugin:PluginDefinition={id:'cms-templates',name:'Templates do site',version:'1.0.0',parentPlugin:'cms-toolkit',dependencies:['cms-toolkit','cms-content'],description:'Templates e opções de apresentação do site.',capabilities:[capability('templates','read'),capability('templates','write')]};
export function cmsFeatureAccess(registry:PluginRegistry){return(req:Request,res:Response,next:NextFunction)=>{if(!req.path.startsWith('/site/'))return next();const feature=req.path.startsWith('/site/media')?'cms-media':req.path.startsWith('/site/taxonomies')?'cms-taxonomy':req.path.startsWith('/site/navigation')||req.path.startsWith('/site/public/navigation')?'cms-navigation':req.path.startsWith('/site/templates')?'cms-templates':'cms-content';if(!registry.isEnabled('cms-toolkit')||!registry.isEnabled(feature)){res.status(409).json({message:'O toolkit do site ou esta capacidade não está habilitada neste produto.'});return}next()}}

@Injectable()
export class CmsService {
 constructor(@Inject(Db) private db:Db){}
 list(kind?:string){if(kind&&!['page','post'].includes(kind))fail('Tipo de conteúdo inválido.');return this.db.query(`SELECT e.*,u.name AS author_name,COALESCE(array_agg(et.term_id) FILTER(WHERE et.term_id IS NOT NULL),'{}') AS term_ids FROM cms_entries e LEFT JOIN users u ON u.id=e.author_id LEFT JOIN cms_entry_terms et ON et.entry_id=e.id WHERE ($1::text IS NULL OR e.kind=$1) GROUP BY e.id,u.name ORDER BY e.updated_at DESC LIMIT 250`,[kind||null]);}
 async get(entryId:string){const entry=await this.db.one(`SELECT e.*,COALESCE(array_agg(et.term_id) FILTER(WHERE et.term_id IS NOT NULL),'{}') AS term_ids FROM cms_entries e LEFT JOIN cms_entry_terms et ON et.entry_id=e.id WHERE e.id=$1 GROUP BY e.id`,[id(entryId)]);if(!entry)return fail('Conteúdo não encontrado.',404);return entry;}
 async save(actor:string,input:EntryInput,entryId?:string){
  const kind=input.kind===undefined?'page':input.kind;if(kind!=='page'&&kind!=='post')fail('Tipo de conteúdo inválido.');
  const title=clean(input.title,'Título',180,true);const slug=slugify(clean(input.slug,'Slug',180)||title);if(!slug)fail('Slug inválido.');
  const excerpt=clean(input.excerpt,'Resumo',500);const content=clean(input.content,'Conteúdo',500000);const status=input.status===undefined?'draft':input.status;if(typeof status!=='string'||!statuses.has(status))fail('Estado de publicação inválido.');
  const media=input.featuredMediaId===undefined?null:input.featuredMediaId;if(media!==null&&(typeof media!=='string'||!/^[0-9a-f-]{36}$/i.test(media)))fail('Mídia destacada inválida.');const templateSlug=slugify(clean(input.templateSlug,'Template',100)||`${kind}-default`);if(!await this.db.one('SELECT 1 FROM cms_templates WHERE slug=$1',[templateSlug]))fail('Template não encontrado.',404);
  const client=await this.db.pool.connect();try{await client.query('BEGIN');let prior:CmsEntryRow|undefined;if(entryId){prior=(await client.query<CmsEntryRow>('SELECT * FROM cms_entries WHERE id=$1 FOR UPDATE',[id(entryId)])).rows[0];if(!prior)fail('Conteúdo não encontrado.',404);await client.query('INSERT INTO cms_revisions(entry_id,revision,actor_id,snapshot) VALUES($1,$2,$3,$4)',[entryId,prior.revision,actor,JSON.stringify({title:prior.title,slug:prior.slug,excerpt:prior.excerpt,content:prior.content,status:prior.status,featured_media_id:prior.featured_media_id})]);}
   const scheduledAt=status==='scheduled'?new Date(clean(input.scheduledAt,'Data de publicação',40,true)):null;if(scheduledAt&&Number.isNaN(scheduledAt.valueOf()))fail('Data de publicação inválida.');
   const publishedAt=status==='published'?(prior?.published_at||new Date()):null;
   const result=entryId?await client.query(`UPDATE cms_entries SET kind=$2,title=$3,slug=$4,excerpt=$5,content=$6,status=$7,featured_media_id=$8,published_at=$9,scheduled_at=$10,template_slug=$11,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING *`,[entryId,kind,title,slug,excerpt,content,status,media,publishedAt,scheduledAt,templateSlug]):await client.query(`INSERT INTO cms_entries(kind,title,slug,excerpt,content,status,featured_media_id,author_id,published_at,scheduled_at,template_slug) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,[kind,title,slug,excerpt,content,status,media,actor,publishedAt,scheduledAt,templateSlug]);
   if(Array.isArray(input.termIds)){await client.query('DELETE FROM cms_entry_terms WHERE entry_id=$1',[result.rows[0].id]);for(const termId of input.termIds){if(typeof termId!=='string'||!/^[0-9a-f-]{36}$/i.test(termId))fail('Classificação inválida.');await client.query('INSERT INTO cms_entry_terms(entry_id,term_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[result.rows[0].id,termId]);}}
   await client.query('COMMIT');return result.rows[0];
  }catch(error){await client.query('ROLLBACK');if((error as {code?:string}).code==='23505')fail('Já existe conteúdo com esse slug.',409);throw error}finally{client.release()}}
 async remove(entryId:string){const result=await this.db.query('UPDATE cms_entries SET status=\'archived\',updated_at=now(),revision=revision+1 WHERE id=$1 RETURNING id',[id(entryId)]);if(!result.length)return fail('Conteúdo não encontrado.',404);return {ok:true};}
 published(slug:string){return this.db.one(`SELECT e.id,e.kind,e.title,e.slug,e.excerpt,e.content,COALESCE(e.published_at,e.scheduled_at) AS published_at,m.url AS featured_media_url,t.layout AS template_layout FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.featured_media_id JOIN cms_templates t ON t.slug=e.template_slug WHERE e.slug=$1 AND (e.status='published' OR (e.status='scheduled' AND e.scheduled_at<=now()))`,[clean(slug,'Slug',180,true)]).then(row=>row||fail('Página não encontrada.',404));}
 revisions(entryId:string){return this.db.query('SELECT id,revision,actor_id,created_at FROM cms_revisions WHERE entry_id=$1 ORDER BY revision DESC LIMIT 100',[id(entryId)]);}
 async media(actor:string,body:Record<string,unknown>){const name=clean(body.name,'Nome',220,true),url=clean(body.url,'URL',2000),dataUrl=clean(body.dataUrl,'Arquivo',12000000),mime=clean(body.mimeType,'Tipo',120);let source=url;if(dataUrl){if(!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl))fail('Envie uma imagem PNG, JPEG, WebP ou GIF válida.');source=dataUrl;}else if(!/^https?:\/\//i.test(url)&&!url.startsWith('/'))fail('Informe uma URL pública, caminho do site ou arquivo de imagem.');return this.db.one('INSERT INTO cms_media(name,url,mime_type,alt_text,created_by) VALUES($1,$2,$3,$4,$5) RETURNING *',[name,source,mime,clean(body.alt,'Texto alternativo',500),actor]);}
 listMedia(){return this.db.query('SELECT * FROM cms_media ORDER BY created_at DESC LIMIT 250');}
 async taxonomy(body:Record<string,unknown>){const name=clean(body.name,'Nome',100,true),type=body.type==='tag'?'tag':'category',slug=slugify(clean(body.slug,'Slug',180)||name);return this.db.one('INSERT INTO cms_terms(name,slug,type) VALUES($1,$2,$3) ON CONFLICT(type,slug) DO UPDATE SET name=EXCLUDED.name RETURNING *',[name,slug,type]);}
 listTaxonomy(){return this.db.query('SELECT t.*,count(et.entry_id)::int AS content_count FROM cms_terms t LEFT JOIN cms_entry_terms et ON et.term_id=t.id GROUP BY t.id ORDER BY t.type,t.name');}
 async menu(body:Record<string,unknown>){const name=clean(body.name,'Nome',100,true),location=clean(body.location,'Local',80)||'primary';return this.db.one('INSERT INTO cms_menus(name,location) VALUES($1,$2) ON CONFLICT(location) DO UPDATE SET name=EXCLUDED.name,updated_at=now() RETURNING *',[name,location]);}
 listMenus(){return this.db.query('SELECT m.*,COALESCE(json_agg(json_build_object(\'id\',i.id,\'label\',i.label,\'url\',i.url,\'position\',i.position) ORDER BY i.position) FILTER(WHERE i.id IS NOT NULL),\'[]\') AS items FROM cms_menus m LEFT JOIN cms_menu_items i ON i.menu_id=m.id GROUP BY m.id ORDER BY m.location');}
 publicMenu(location:string){return this.db.one('SELECT COALESCE(json_agg(json_build_object(\'label\',i.label,\'url\',i.url,\'position\',i.position) ORDER BY i.position) FILTER(WHERE i.id IS NOT NULL),\'[]\') AS items FROM cms_menus m LEFT JOIN cms_menu_items i ON i.menu_id=m.id WHERE m.location=$1 GROUP BY m.id',[clean(location,'Local',80,true)]).then(row=>row?.items||[]);}
 async menuItem(menuId:string,body:Record<string,unknown>){const label=clean(body.label,'Rótulo',100,true),url=clean(body.url,'Link',2000,true),position=Number.isInteger(body.position)?body.position as number:0;let safe=false;if(url.startsWith('/')&&!url.startsWith('//')&&!url.includes('\\')){try{safe=new URL(url,'https://orbit.invalid').origin==='https://orbit.invalid'}catch{safe=false}}else{try{const parsed=new URL(url);safe=['http:','https:'].includes(parsed.protocol)&&Boolean(parsed.hostname)}catch{safe=false}}if(!safe)fail('Informe um link interno ou uma URL HTTP/HTTPS válida.');return this.db.one('INSERT INTO cms_menu_items(menu_id,label,url,position) VALUES($1,$2,$3,$4) RETURNING *',[id(menuId),label,url,position]);}
 templates(){return this.db.query('SELECT * FROM cms_templates ORDER BY name');}
 async saveTemplate(body:Record<string,unknown>){const name=clean(body.name,'Nome',100,true),slug=slugify(clean(body.slug,'Slug',100)||name),layout=body.layout&&typeof body.layout==='object'?JSON.stringify(body.layout):JSON.stringify({regions:['header','content','footer']});return this.db.one('INSERT INTO cms_templates(name,slug,layout) VALUES($1,$2,$3) ON CONFLICT(slug) DO UPDATE SET name=EXCLUDED.name,layout=EXCLUDED.layout,updated_at=now() RETURNING *',[name,slug,layout]);}
}

@Controller()
export class CmsController{
 constructor(@Inject(CmsService)private cms:CmsService){}
 private actor(req:ActorRequest){if(!req.orbitActor)return fail('Autenticação necessária.',401);return req.orbitActor}
 @Get('site/entries') entries(@Query('kind')kind?:string){return this.cms.list(kind)}
 @Get('site/entries/:id') entry(@Param('id')entryId:string){return this.cms.get(entryId)}
 @Post('site/entries') create(@Req()req:ActorRequest,@Body()body:EntryInput){return this.cms.save(this.actor(req),body)}
 @Patch('site/entries/:id') update(@Req()req:ActorRequest,@Param('id')entryId:string,@Body()body:EntryInput){return this.cms.save(this.actor(req),body,entryId)}
 @Delete('site/entries/:id') remove(@Param('id')entryId:string){return this.cms.remove(entryId)}
 @Get('site/entries/:id/revisions') revisions(@Param('id')entryId:string){return this.cms.revisions(entryId)}
 @Get('site/public/:slug') publicPage(@Param('slug')slug:string){return this.cms.published(slug)}
 @Get('site/public/navigation/:location') publicNavigation(@Param('location')location:string){return this.cms.publicMenu(location)}
 @Get('site/media') media(){return this.cms.listMedia()}
 @Post('site/media') addMedia(@Req()req:ActorRequest,@Body()body:Record<string,unknown>){return this.cms.media(this.actor(req),body)}
 @Get('site/taxonomies') taxonomies(){return this.cms.listTaxonomy()}
 @Post('site/taxonomies') addTaxonomy(@Body()body:Record<string,unknown>){return this.cms.taxonomy(body)}
 @Get('site/navigation') menus(){return this.cms.listMenus()}
 @Post('site/navigation') saveMenu(@Body()body:Record<string,unknown>){return this.cms.menu(body)}
 @Post('site/navigation/:id/items') addMenuItem(@Param('id')menuId:string,@Body()body:Record<string,unknown>){return this.cms.menuItem(menuId,body)}
 @Get('site/templates') templates(){return this.cms.templates()}
 @Post('site/templates') saveTemplate(@Body()body:Record<string,unknown>){return this.cms.saveTemplate(body)}
}
