export type InstanceBranding = {
  app_name: string;
  icon_kind: 'orbit' | 'tree_of_life' | 'custom';
  custom_icon_data: string | null;
  login_tagline: string;
  login_description: string;
  login_benefits: string[];
};

export type BrandingValidation={ok:true;value:InstanceBranding}|{ok:false;message:string};

export function validateInstanceBranding(body:Record<string,unknown>):BrandingValidation {
    const appName=typeof body.app_name==='string'?body.app_name.trim():'';
    const kind=body.icon_kind;
    const custom=body.custom_icon_data;
    const tagline=typeof body.login_tagline==='string'?body.login_tagline.trim():'';
    const description=typeof body.login_description==='string'?body.login_description.trim():'';
    const benefits=body.login_benefits;
    if(!appName||appName.length>80)return {ok:false,message:'Informe um nome de até 80 caracteres.'};
    if(!['orbit','tree_of_life','custom'].includes(String(kind)))return {ok:false,message:'Escolha um ícone válido.'};
    if(!tagline||tagline.length>180||!description||description.length>500)return {ok:false,message:'Revise o título e a descrição da tela de login.'};
    if(!Array.isArray(benefits)||benefits.length<1||benefits.length>5||benefits.some(item=>typeof item!=='string'||!item.trim()||item.length>120))return {ok:false,message:'Informe de 1 a 5 benefícios, com até 120 caracteres cada.'};
    if(kind==='custom'&&(typeof custom!=='string'||custom.length>350000||!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(custom)))return {ok:false,message:'Use uma imagem PNG, JPEG ou WebP de até 250 KB.'};
    const customData=kind==='custom'?custom as string:null;
    return {ok:true,value:{app_name:appName,icon_kind:kind as InstanceBranding['icon_kind'],custom_icon_data:customData,login_tagline:tagline,login_description:description,login_benefits:benefits.map(item=>(item as string).trim())}};
}
