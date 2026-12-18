import type {Request} from 'express';

export interface AccessHostPolicy {
  pluginPrefixes: Readonly<Record<string,string>>;
  additionalSimulationReadPaths: readonly string[];
  missingProfile: {message:string;status:number};
  invalidProfileMessage?: string;
  profileHeaderPattern?: RegExp;
  rootOnlySimulationRolesPath?: string;
  recoverMissingProfileOnAuthMe?: boolean;
  additionalPublicRoute?: (path:string,method:string)=>boolean;
  authorizeServiceRequest?: (request:Request)=>boolean;
}

export const defaultAccessHostPolicy:AccessHostPolicy={
  pluginPrefixes:{},
  additionalSimulationReadPaths:[],
  missingProfile:{message:'Perfil de simulação não encontrado.',status:404},
  additionalPublicRoute:(path,method)=>path==='/branding'&&method==='GET',
};
