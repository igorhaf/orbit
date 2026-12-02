import type {PluginDefinition} from '../contract';
import {BadRequestException,Controller,Get,Inject,NotFoundException,Param,Query} from '@nestjs/common';
import {Db} from '../../db';

/** Adopê's product-owned defaults for the reusable Orbit CMS toolkit. */
export const adopeSitePlugin:PluginDefinition={
 id:'adope-site',name:'Site Adopê',version:'1.1.0',parentPlugin:'cms-toolkit',dependencies:['cms-toolkit','cms-content','cms-media','cms-taxonomy','cms-navigation','cms-templates','crm-toolkit','crm-leads'],
 description:'Composição e identidade editorial do site Adopê sobre os plugins CMS base.',
 configuration:[
  {key:'ADOPE_SITE_TITLE',label:'Título do site',secret:false},
  {key:'ADOPE_SITE_DESCRIPTION',label:'Descrição do site',secret:false},
  {key:'ADOPE_SITE_LOGO_URL',label:'Logo do site',secret:false}
 ],
 handlesRoute:path=>path==='/public/adope/home'||path==='/public/adope/entries'||path.startsWith('/public/adope/entries/')||path.startsWith('/public/adope/navigation/')||path==='/public/adope/inquiries',
 routePermission:()=>null,
 contributions:{navigation:[{id:'adope-site',label:'Site',href:'/site',permission:'cms.content.read',order:12}]}
};

@Controller()
export class AdopeSiteController {
 constructor(@Inject(Db) private db:Db){}
 @Get('public/adope/home') async home(){const row=await this.db.one(`SELECT e.id,e.kind,e.title,e.slug,e.excerpt,e.content,COALESCE(e.published_at,e.scheduled_at) AS published_at,m.url AS featured_media_url,t.layout AS template_layout FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.featured_media_id JOIN cms_templates t ON t.slug=e.template_slug WHERE e.slug='home' AND (e.status='published' OR (e.status='scheduled' AND e.scheduled_at<=now()))`);if(!row)throw new NotFoundException('Página inicial não publicada.');return row;}
 @Get('public/adope/entries') entries(@Query('kind')kind?:string){
  if(kind&&kind!=='page'&&kind!=='post')throw new BadRequestException('Tipo de conteúdo inválido.');
  return this.db.query(`SELECT e.id,e.kind,e.title,e.slug,e.excerpt,e.content,COALESCE(e.published_at,e.scheduled_at) AS published_at,m.url AS featured_media_url,COALESCE((SELECT string_agg(t.name,', ' ORDER BY t.name) FROM cms_entry_terms et JOIN cms_terms t ON t.id=et.term_id WHERE et.entry_id=e.id AND t.type='category'),'Conteúdo') AS category FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.featured_media_id WHERE ($1::text IS NULL OR e.kind=$1) AND (e.status='published' OR (e.status='scheduled' AND e.scheduled_at<=now())) ORDER BY COALESCE(e.published_at,e.scheduled_at,e.updated_at) DESC LIMIT 100`,[kind||null]);
 }
 @Get('public/adope/entries/:slug') async entry(@Param('slug')slug:string){const row=await this.db.one(`SELECT e.id,e.kind,e.title,e.slug,e.excerpt,e.content,COALESCE((SELECT string_agg(t.name,', ' ORDER BY t.name) FROM cms_entry_terms et JOIN cms_terms t ON t.id=et.term_id WHERE et.entry_id=e.id AND t.type='category'),'Saberes') AS category,COALESCE(e.published_at,e.scheduled_at) AS published_at,m.url AS featured_media_url,t.layout AS template_layout FROM cms_entries e LEFT JOIN cms_media m ON m.id=e.featured_media_id JOIN cms_templates t ON t.slug=e.template_slug WHERE e.slug=$1 AND (e.status='published' OR (e.status='scheduled' AND e.scheduled_at<=now()))`,[slug]);if(!row)throw new NotFoundException('Página não encontrada.');return row;}
 @Get('public/adope/navigation/:location') navigation(@Param('location')location:string){return this.db.one('SELECT COALESCE(json_agg(json_build_object(\'label\',i.label,\'url\',i.url,\'position\',i.position) ORDER BY i.position) FILTER(WHERE i.id IS NOT NULL),\'[]\') AS items FROM cms_menus m LEFT JOIN cms_menu_items i ON i.menu_id=m.id WHERE m.location=$1 GROUP BY m.id',[location]).then(row=>row?.items||[]);}
}
