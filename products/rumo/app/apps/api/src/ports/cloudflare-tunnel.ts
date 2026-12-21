import type {ProcessIdentity,TunnelConfig,TunnelState} from '../cloudflare-tunnel/configuration';

export type StoredTunnel={id:string;owner_id:string;credentials_encrypted:string;metadata:{configuration?:TunnelConfig;runtime?:ProcessIdentity|null}};
export type TunnelAction='start'|'stop'|'restart'|'validate'|'detect';
export type TunnelDetection={installed:boolean;path:string|null;version:string|null};
export type TunnelSnapshot={state:TunnelState;enabled:boolean;mode:TunnelConfig['mode'];managedBy:TunnelConfig['managedBy'];installed:boolean;executable:string|null;version:string|null;pid:number|null;startedAt:string|null;uptimeSeconds:number|null;restartCount:number;lastError:string|null;temporaryUrl:string|null;recovered:boolean;running:boolean;logs:{at:string;stream:'stdout'|'stderr'|'orbit';message:string}[];health:{status:string;cloudflared:{installed:boolean;version:string|null};process:{running:boolean;pid:number|null};tunnel:{connected:boolean}}};
export interface TunnelProcess {
  initialize(enabled:boolean,config:TunnelConfig,token:string,saved:ProcessIdentity|null):Promise<void>;
  setEnabled(enabled:boolean):Promise<void>;
  tick():Promise<void>;
  shutdown():Promise<void>;
  isRunning():boolean;
  snapshot():TunnelSnapshot;
  reportFailure(error:unknown):void;
  start():Promise<TunnelSnapshot>;
  stop():Promise<TunnelSnapshot>;
  restart():Promise<TunnelSnapshot>;
  validate():Promise<{valid:boolean;issues:string[]}>;
  detect():Promise<TunnelDetection>;
}
export interface TunnelLease {
  readonly active:boolean;
  save(ownerId:string,encrypted:string,configuration:TunnelConfig):Promise<StoredTunnel|null>;
  persistIdentity(rowId:string,identity:ProcessIdentity|null):Promise<boolean>;
  release():Promise<void>;
}
export interface TunnelStorage {
  enabled():Promise<boolean>;
  load():Promise<StoredTunnel|null>;
  acquire(onLost:(lease:TunnelLease)=>void):Promise<TunnelLease|null>;
}
export interface TunnelCredentials {
  raw(row:StoredTunnel):string;
  resolved(row:StoredTunnel):Promise<string>;
  reference(value:string):string|undefined;
  resolve(value:string,ownerId:string):Promise<string>;
  seal(value:string):string;
}
export type TunnelReject=(message:string,status:number)=>never;
