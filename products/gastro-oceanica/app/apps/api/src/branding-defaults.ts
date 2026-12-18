import {resolveInstanceBrandingSeed,type InstanceBranding} from './branding-seed';
export type GastroBranding = InstanceBranding;

export const defaultGastroBranding: GastroBranding = {
  app_name: 'Gastro Oceânica',
  icon_kind: 'orbit',
  custom_icon_data: null,
  login_tagline: 'Cuidado organizado com clareza.',
  login_description: 'Cadastros administrativos e agenda com privacidade e controle por perfil.',
  login_benefits: ['Cadastros e agenda', 'Acesso por perfil', 'Dados demonstrativos no desenvolvimento'],
};
export const defaultInstanceBranding = defaultGastroBranding;

export function resolveGastroBrandingSeed(env:NodeJS.ProcessEnv):GastroBranding{
  return resolveInstanceBrandingSeed(env, defaultGastroBranding);
}
