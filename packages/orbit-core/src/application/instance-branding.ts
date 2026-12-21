import {validateInstanceBranding,type InstanceBranding} from '../domain/instance-branding';
import type {InstanceBrandingStore} from '../ports/instance-branding';

export class InstanceBrandingService {
  constructor(private readonly store:InstanceBrandingStore,private readonly defaults:InstanceBranding){}
  async read(){return await this.store.read()||this.defaults}
  async update(actorId:string,body:Record<string,unknown>){
    if(!await this.store.isRoot(actorId))return {ok:false as const,status:403,message:'Somente o usuário ROOT pode alterar a identidade da aplicação.'};
    const result=validateInstanceBranding(body);
    if(!result.ok)return {ok:false as const,status:400,message:result.message};
    await this.store.save(result.value);
    return {ok:true as const,value:await this.read()};
  }
}
