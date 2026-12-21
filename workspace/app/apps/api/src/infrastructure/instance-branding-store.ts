import type {DatabasePort} from '../database-port';
import type {InstanceBranding} from '../domain/instance-branding';
import type {InstanceBrandingStore} from '../ports/instance-branding';

export function instanceBrandingStore(db:Pick<DatabasePort,'one'|'query'>):InstanceBrandingStore {
  return {
    read:()=>db.one<InstanceBranding>('SELECT app_name,icon_kind,custom_icon_data,login_tagline,login_description,login_benefits FROM instance_branding WHERE id=true'),
    async isRoot(actorId){return !!(await db.one<{is_root:boolean}>('SELECT is_root FROM users WHERE id=$1',[actorId]))?.is_root},
    async save(value){
      await db.query(`INSERT INTO instance_branding(id,app_name,icon_kind,custom_icon_data,login_tagline,login_description,login_benefits,login_content_customized,updated_at) VALUES(true,$1,$2,$3,$4,$5,$6::jsonb,true,now()) ON CONFLICT(id) DO UPDATE SET app_name=EXCLUDED.app_name,icon_kind=EXCLUDED.icon_kind,custom_icon_data=EXCLUDED.custom_icon_data,login_tagline=EXCLUDED.login_tagline,login_description=EXCLUDED.login_description,login_benefits=EXCLUDED.login_benefits,login_content_customized=true,updated_at=now()`,[value.app_name,value.icon_kind,value.custom_icon_data,value.login_tagline,value.login_description,JSON.stringify(value.login_benefits)]);
    }
  };
}
