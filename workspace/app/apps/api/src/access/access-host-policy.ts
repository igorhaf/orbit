import {defaultAccessHostPolicy,type AccessHostPolicy} from './access-policy';
export const accessHostPolicy:AccessHostPolicy={
  ...defaultAccessHostPolicy,
  additionalSimulationReadPaths:['/access/simulation/roles','/access/simulation/context'],
  missingProfile:{message:'Perfil inexistente ou inativo.',status:400},
  invalidProfileMessage:'Simulação de perfil não autorizada.',
  profileHeaderPattern:/^[a-z][a-z0-9_-]{1,60}$/,
  rootOnlySimulationRolesPath:'/access/simulation/roles',
  recoverMissingProfileOnAuthMe:true,
  additionalPublicRoute:undefined,
};
