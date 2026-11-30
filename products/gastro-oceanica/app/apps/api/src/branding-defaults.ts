export type GastroBranding = {
  app_name: string;
  icon_kind: 'orbit' | 'tree_of_life' | 'custom';
  custom_icon_data: string | null;
  login_tagline: string;
  login_description: string;
  login_benefits: string[];
};

export const defaultGastroBranding: GastroBranding = {
  app_name: 'Gastro Oceânica',
  icon_kind: 'orbit',
  custom_icon_data: null,
  login_tagline: 'Cuidado organizado com clareza.',
  login_description: 'Cadastros administrativos e agenda com privacidade e controle por perfil.',
  login_benefits: ['Cadastros e agenda', 'Acesso por perfil', 'Dados demonstrativos no desenvolvimento'],
};

export function resolveGastroBrandingSeed(env: NodeJS.ProcessEnv): GastroBranding {
  const appName = (env.ORBIT_APP_NAME || defaultGastroBranding.app_name).trim().slice(0, 80) || defaultGastroBranding.app_name;
  const icon = env.ORBIT_APP_ICON_KIND;
  const iconKind: GastroBranding['icon_kind'] = icon === 'tree_of_life' ? icon : icon === 'orbit' ? icon : 'orbit';
  const tagline = (env.ORBIT_LOGIN_TAGLINE || defaultGastroBranding.login_tagline).trim().slice(0, 180);
  const description = (env.ORBIT_LOGIN_DESCRIPTION || defaultGastroBranding.login_description).trim().slice(0, 500);
  let benefits = [...defaultGastroBranding.login_benefits];
  try {
    const parsed: unknown = JSON.parse(env.ORBIT_LOGIN_BENEFITS_JSON || '');
    if (Array.isArray(parsed) && parsed.length >= 1 && parsed.length <= 5
      && parsed.every(item => typeof item === 'string' && item.trim() && item.length <= 120)) {
      benefits = parsed.map(item => item.trim());
    }
  } catch { /* Keep the product-specific defaults when no valid list is configured. */ }
  return {
    app_name: appName,
    icon_kind: iconKind,
    custom_icon_data: null,
    login_tagline: tagline,
    login_description: description,
    login_benefits: benefits,
  };
}
