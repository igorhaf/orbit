import type {Db} from '../db';
import type {BrandingRow,BrandingChanges,WorkspaceBrandingStore} from '../ports/workspace-branding';

export class PostgresWorkspaceBrandingStore implements WorkspaceBrandingStore {
  constructor(private readonly db:Db){}
  async read(workspaceId:string){return await this.db.one<BrandingRow>('SELECT * FROM workspace_branding WHERE workspace_id=$1',[workspaceId])||null;}
  async save(actor:string,workspaceId:string,changes:BrandingChanges,current:BrandingRow|null,domainChanged:boolean,token?:string){
    const {publicName,logo,primary,accent,nextDomain,hasPublicName,hasLogo}=changes;
    return await this.db.one<BrandingRow>(`INSERT INTO workspace_branding(workspace_id,public_name,logo_url,primary_color,accent_color,custom_domain,domain_verification_token,domain_verified_at,updated_by,updated_at)
      VALUES($1,$2,$3,COALESCE($4,'#2563eb'),COALESCE($5,'#38bdf8'),$6,$7,NULL,$8,now())
      ON CONFLICT(workspace_id) DO UPDATE SET
        public_name=CASE WHEN $9 THEN $2 ELSE workspace_branding.public_name END,
        logo_url=CASE WHEN $10 THEN $3 ELSE workspace_branding.logo_url END,
        primary_color=COALESCE($4,workspace_branding.primary_color),accent_color=COALESCE($5,workspace_branding.accent_color),
        custom_domain=CASE WHEN $11 THEN $6 ELSE workspace_branding.custom_domain END,
        domain_verification_token=CASE WHEN $11 THEN $7 ELSE workspace_branding.domain_verification_token END,
        domain_verified_at=CASE WHEN $11 THEN NULL ELSE workspace_branding.domain_verified_at END,
        updated_by=$8,updated_at=now() RETURNING *`,
      [workspaceId, publicName, logo, primary, accent, nextDomain === undefined ? current?.custom_domain ?? null : nextDomain, token ?? (domainChanged ? null : current?.domain_verification_token ?? null), actor,
        hasPublicName, hasLogo, domainChanged])||null;
  }
  async verify(actor:string,workspaceId:string,domain:string,token:string){
    return await this.db.one<BrandingRow>(`UPDATE workspace_branding SET domain_verified_at=now(),updated_by=$2,updated_at=now()
      WHERE workspace_id=$1 AND custom_domain=$3 AND domain_verification_token=$4 AND domain_verified_at IS NULL RETURNING *`,
      [workspaceId, actor, domain, token])||null;
  }
  async audit(actor:string,workspaceId:string,action:string,target:string|null){
    await this.db.query('INSERT INTO access_audit(actor_id,action,target,scope_type,scope_id) VALUES($1,$2,$3,$4,$5)',[actor,action,target,'workspace',workspaceId]);
  }
  async verifiedHost(host:string){
    return await this.db.one<BrandingRow>(`SELECT b.workspace_id,b.public_name,b.logo_url,b.primary_color,b.accent_color,b.custom_domain,b.domain_verified_at
      FROM workspace_branding b JOIN workspaces w ON w.id=b.workspace_id
      WHERE b.custom_domain=$1 AND b.domain_verified_at IS NOT NULL AND w.archived_at IS NULL`, [host])||null;
  }
}
