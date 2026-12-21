import type {NextFunction,Request,Response} from 'express';
import type {PluginDefinition} from '../contract';
import type {PluginRegistry} from '../../execution/registries';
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


export {CmsService} from '../../adapters/cms';
export {CmsController} from '../../api/cms.controller';
