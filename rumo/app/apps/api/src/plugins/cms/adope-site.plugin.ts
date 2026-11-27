import type {PluginDefinition} from '../contract';

/** Adopê's product-owned defaults for the reusable Orbit CMS toolkit. */
export const adopeSitePlugin:PluginDefinition={
 id:'adope-site',name:'Site Adopê',version:'1.0.0',parentPlugin:'cms-toolkit',dependencies:['cms-toolkit','cms-content','cms-media','cms-taxonomy','cms-navigation','cms-templates'],
 description:'Composição e identidade editorial do site Adopê sobre os plugins CMS base.',
 configuration:[
  {key:'ADOPE_SITE_TITLE',label:'Título do site',secret:false},
  {key:'ADOPE_SITE_DESCRIPTION',label:'Descrição do site',secret:false},
  {key:'ADOPE_SITE_LOGO_URL',label:'Logo do site',secret:false}
 ],
 contributions:{navigation:[{id:'adope-site',label:'Site',href:'/site',permission:'cms.content.read',order:12}]}
};
