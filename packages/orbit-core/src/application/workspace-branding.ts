import {validateWorkspaceBranding,workspaceBrandingAdminView,workspaceBrandingHost} from '../domain/workspace-branding';
import type {BrandingInput,BrandingReject,BrandingDnsLookup,WorkspaceBrandingStore,WorkspaceBrandingHost} from '../ports/workspace-branding';

export class WorkspaceBrandingUseCases {
  constructor(private readonly store:WorkspaceBrandingStore,private readonly host:WorkspaceBrandingHost,private readonly reject:BrandingReject){}
  async read(actor: string, workspaceId: string) {
    await this.host.authorize(actor,workspaceId);
    const row = await this.store.read(workspaceId);
    return workspaceBrandingAdminView(row || { workspace_id: workspaceId, public_name: null, logo_url: null, primary_color: '#2563eb', accent_color: '#38bdf8', custom_domain: null, domain_verification_token: null, domain_verified_at: null });
  }

  async update(actor:string,workspaceId:string,body:BrandingInput){
    await this.host.authorize(actor,workspaceId);
    const changes=validateWorkspaceBranding(body,this.reject);
    const current=await this.store.read(workspaceId);
    const domainChanged=changes.nextDomain!==undefined && changes.nextDomain!==current?.custom_domain;
    const token=domainChanged && changes.nextDomain?this.host.token():undefined;
    const row=await this.store.save(actor,workspaceId,changes,current,domainChanged,token);
    if(!row)return this.reject('Não foi possível salvar a identidade visual.',500);
    await this.store.audit(actor,workspaceId,'workspace.branding.updated',row.custom_domain||null);
    return workspaceBrandingAdminView(row);
  }
  async verify(actor: string, workspaceId: string, lookup: BrandingDnsLookup = this.host.lookup) {
    await this.host.authorize(actor,workspaceId);
    const row = await this.store.read(workspaceId);
    if (!row?.custom_domain || !row.domain_verification_token) return this.reject('Configure um domínio antes de verificar.', 409);
    const expected = `orbit-domain-verification=${row.domain_verification_token}`;
    let matches:boolean;
    try {
      const records = await lookup(`_orbit-verification.${row.custom_domain}`);
      matches=records.some(parts=>parts.join('')===expected);
    } catch (error) {
      if (this.host.isHttpError(error)) throw error;
      return this.reject('Não foi possível encontrar o registro TXT. Confira o DNS e tente novamente após a propagação.', 409);
    }
    if (!matches) return this.reject('O registro TXT ainda não corresponde. Confira o valor e tente novamente após a propagação do DNS.', 409);
    const verified=await this.store.verify(actor,workspaceId,row.custom_domain,row.domain_verification_token);
    if (!verified) return this.reject('A configuração do domínio mudou durante a verificação. Atualize a página e tente novamente.',409);
    await this.store.audit(actor,workspaceId,'workspace.branding.domain_verified',row.custom_domain);
    return workspaceBrandingAdminView(verified);
  }
  async publicForHost(header:string|undefined){
    const host=workspaceBrandingHost(header);if(!host)return null;
    const row=await this.store.verifiedHost(host);if(!row)return null;
    return {public_name:row.public_name,logo_url:row.logo_url,primary_color:row.primary_color,accent_color:row.accent_color};
  }
}
