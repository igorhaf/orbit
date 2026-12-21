import type {InstanceBranding} from '../domain/instance-branding';

export interface InstanceBrandingStore {
  read():Promise<InstanceBranding|null>;
  isRoot(actorId:string):Promise<boolean>;
  save(value:InstanceBranding):Promise<void>;
}
