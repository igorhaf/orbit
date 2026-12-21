export type BrandingRow = {
  workspace_id: string; public_name: string | null; logo_url: string | null;
  primary_color: string; accent_color: string; custom_domain: string | null;
  domain_verification_token: string | null; domain_verified_at: Date | string | null;
};
export type BrandingInput = { public_name?: unknown; logo_url?: unknown; primary_color?: unknown; accent_color?: unknown; custom_domain?: unknown };

export type BrandingReject=(message:string,status:number)=>never;
export type BrandingChanges={publicName:string|null;logo:string|null;primary:string|null;accent:string|null;nextDomain:string|null|undefined;hasPublicName:boolean;hasLogo:boolean};
export interface WorkspaceBrandingStore {
  read(workspaceId:string):Promise<BrandingRow|null>;
  save(actor:string,workspaceId:string,changes:BrandingChanges,current:BrandingRow|null,domainChanged:boolean,token?:string):Promise<BrandingRow|null>;
  verify(actor:string,workspaceId:string,domain:string,token:string):Promise<BrandingRow|null>;
  audit(actor:string,workspaceId:string,action:string,target:string|null):Promise<void>;
  verifiedHost(host:string):Promise<BrandingRow|null>;
}
export type BrandingDnsLookup=(name:string)=>Promise<string[][]>;
export interface WorkspaceBrandingHost {
  authorize(actor:string,workspaceId:string):Promise<void>;
  token():string;
  lookup:BrandingDnsLookup;
  isHttpError(error:unknown):boolean;
}
