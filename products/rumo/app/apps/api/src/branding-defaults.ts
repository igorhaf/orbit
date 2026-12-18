import {resolveInstanceBrandingSeed,type InstanceBranding} from './branding-seed';
export type RumoBranding = InstanceBranding;

export const defaultRumoBranding: RumoBranding = {
  app_name: 'Rumo',
  icon_kind: 'orbit',
  custom_icon_data: null,
  login_tagline: 'Projetos em movimento.',
  login_description: 'Quadros, listas e cartões para organizar o trabalho em equipe.',
  login_benefits: ['Quadros e listas claros', 'Responsáveis e prazos', 'Acompanhamento do trabalho'],
};
export const defaultInstanceBranding = defaultRumoBranding;

export function resolveRumoBrandingSeed(env:NodeJS.ProcessEnv):RumoBranding{
  return resolveInstanceBrandingSeed(env, defaultRumoBranding);
}
