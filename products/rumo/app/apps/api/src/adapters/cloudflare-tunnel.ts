import {HttpException,Inject,Injectable,OnModuleDestroy,OnModuleInit,Optional} from '@nestjs/common';
import {Db} from '../db';
import {SecretVault} from '../secrets';
import {openVaultIntegrationCredentials} from '../vault-integration-credentials';
import {parseVaultReference,resolveVaultReference} from '../credential-store';
import {canExposeCentralIntegrationPlugin} from '../execution/runtime-code-policy';
import {PLUGIN_ID} from '../cloudflare-tunnel/configuration';
import {CloudflaredProcessManager} from '../cloudflare-tunnel/process-manager';
import {CloudflaredAdapter} from '../cloudflare-tunnel/cloudflared-adapter';
import {INTEGRATION_OBSERVER,type IntegrationObserver} from '../plugins/integration-observation';
import {CloudflareTunnelUseCases} from '../application/cloudflare-tunnel';
import {PostgresTunnelStorage} from '../infrastructure/cloudflare-tunnel-store';

export function canRunCloudflareTunnel(runtimeId:string,installed=false){return canExposeCentralIntegrationPlugin(runtimeId,PLUGIN_ID,installed||runtimeId==='dev');}
@Injectable()
export class CloudflareTunnelPlugin extends CloudflareTunnelUseCases implements OnModuleInit,OnModuleDestroy {
  private timer?:ReturnType<typeof setInterval>;
  private closing=false;
  private readonly allowed:boolean;
  constructor(@Inject(Db) db:Db,@Inject(SecretVault) vault:SecretVault,@Inject('ORBIT_RUNTIME_ID') runtimeId:string,@Optional() @Inject(INTEGRATION_OBSERVER) observer?:IntegrationObserver){
    const allowed=canRunCloudflareTunnel(runtimeId);
    super(new PostgresTunnelStorage(db),{
      raw:row=>vault.open<{token?:string}>(row.credentials_encrypted).token||'',
      resolved:async row=>(await openVaultIntegrationCredentials<{token?:string}>(db,vault,row.credentials_encrypted,row.owner_id)).token||'',
      reference:value=>parseVaultReference(value)?value:undefined,
      resolve:async(value,owner)=>value.startsWith('orbit-vault://')?resolveVaultReference(db,value,owner):value,
      seal:token=>vault.seal({token}),
    },allowed,persist=>new CloudflaredProcessManager(new CloudflaredAdapter(undefined,observer),persist),(message,status)=>{throw new HttpException(message,status);});
    this.allowed=allowed;
  }
  async onModuleInit(){
    if(!this.allowed)return;
    await this.initialize();
    this.timer=setInterval(()=>{if(!this.closing)void this.poll();},2000);this.timer.unref();
  }
  async onModuleDestroy(){this.closing=true;if(this.timer)clearInterval(this.timer);await this.shutdown();}
}
