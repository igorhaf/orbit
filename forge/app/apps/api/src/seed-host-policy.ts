import {resolveInstanceBrandingSeed,type InstanceBranding} from './branding-seed';
import {defaultDatabaseSeedPolicy,type DatabaseSeedPolicy} from './seed-policy';
const seedBranding:InstanceBranding={
  app_name:'Orbita',icon_kind:'orbit',custom_icon_data:null,
  login_tagline:'Seu trabalho, com uma visão mais clara.',
  login_description:'Acompanhe o que vem pela frente, veja as novidades e organize seus projetos em quadros.',
  login_benefits:['Tarefas e prazos em destaque','Quadros, listas e cartões','Atividade e notificações em um lugar'],
};
export const databaseSeedPolicy:DatabaseSeedPolicy={...defaultDatabaseSeedPolicy,branding:{resolve:env=>resolveInstanceBrandingSeed(env,seedBranding),update:'login'}};
