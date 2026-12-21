import {defaults,parseConfiguration,type ProcessIdentity,type TunnelConfig} from '../cloudflare-tunnel/configuration';
import {validTunnelIdentity,validateTunnelUpdate} from '../domain/cloudflare-tunnel';
import type {StoredTunnel,TunnelAction,TunnelCredentials,TunnelLease,TunnelProcess,TunnelReject,TunnelStorage} from '../ports/cloudflare-tunnel';

export class CloudflareTunnelUseCases {
  private manager:TunnelProcess;
  private row:StoredTunnel|null=null;
  private config:TunnelConfig={...defaults};
  private token='';
  private initialized=false;
  private enabled=false;
  private lock:TunnelLease|null=null;
  private pending:Promise<unknown>=Promise.resolve();
  constructor(private readonly storage:TunnelStorage,private readonly credentials:TunnelCredentials,private readonly available:boolean,manager:(persist:(identity:ProcessIdentity|null)=>Promise<void>)=>TunnelProcess,private readonly reject:TunnelReject){
    this.manager=manager(identity=>this.persistIdentity(identity));
  }
  private run<T>(action:()=>Promise<T>){const result=this.pending.then(action);this.pending=result.catch(()=>{});return result;}
  async initialize(){
    if(!this.available)return;
    try{await this.run(()=>this.reconcile());}catch{this.manager.reportFailure(new Error('Não foi possível carregar o plugin. A Orbita continua disponível.'));}
  }
  async poll(){
    if(!this.available)return;
    try{await this.run(()=>this.reconcile());}catch{this.manager.reportFailure(new Error('Não foi possível reconciliar o plugin.'));}
  }
  async shutdown(){
    await this.run(async()=>{
      try{await this.manager.shutdown();}
      catch{this.manager.reportFailure(new Error('Falha ao finalizar o tunnel. A identidade persistida será verificada no próximo início.'));}
      finally{await this.releaseLock();}
    });
  }
  private async load(){
    this.row=await this.storage.load();
    this.config=this.row?.metadata.configuration?parseConfiguration(this.row.metadata.configuration):{...defaults};
    this.token=this.row?await this.credentials.resolved(this.row):'';
  }
  private async takeLock(){
    if(this.lock?.active)return true;
    const lease=await this.storage.acquire(lost=>{
      if(this.lock!==lost)return;
      this.lock=null;this.initialized=false;
      void this.manager.shutdown().catch(()=>{});
      this.manager.reportFailure(new Error('Lock do plugin perdido. O processo foi solicitado a encerrar.'));
    });
    if(!lease?.active)return false;
    this.lock=lease;return true;
  }
  private async releaseLock(){const lease=this.lock;this.lock=null;if(lease)await lease.release();}
  private async persistIdentity(identity:ProcessIdentity|null){
    if(!this.row){if(identity)throw new Error('Salve a configuração antes de iniciar.');return;}
    // Never overwrite another host's identity after losing the PostgreSQL lease.
    if(!this.lock?.active){if(identity)throw new Error('Lock do plugin perdido.');return;}
    if(!await this.lock.persistIdentity(this.row.id,identity))throw new Error('Configuração do plugin não encontrada.');
    this.row.metadata.runtime=identity;
  }
  private async reconcile(){
    if(!this.available)return this.reject('Cloudflare Tunnel não está disponível neste ambiente.',404);
    const enabled=await this.storage.enabled();
    if(!this.initialized){
      await this.load();
      const runtime=validTunnelIdentity(this.row?.metadata.runtime);
      if((enabled||runtime)&&!await this.takeLock()){this.manager.reportFailure(new Error('Outro processo Orbita administra este plugin.'));return;}
      await this.manager.initialize(enabled,this.config,this.token,runtime);
      if((enabled||runtime)&&!this.lock?.active)return;
      this.initialized=true;this.enabled=enabled;
    }else if(enabled!==this.enabled){
      if(enabled&&!await this.takeLock()){this.manager.reportFailure(new Error('Outro processo Orbita administra este plugin.'));return;}
      await this.manager.setEnabled(enabled);if(enabled&&!this.lock?.active)return;this.enabled=enabled;
    }
    if(this.enabled)await this.manager.tick();else if(!this.manager.isRunning())await this.releaseLock();
  }
  private owner(ownerId:string){if(this.row&&this.row.owner_id!==ownerId)return this.reject('Esta configuração pertence ao administrador da instalação.',403);}
  status(ownerId:string){return this.run(async()=>{await this.reconcile();this.owner(ownerId);return this.manager.snapshot();});}
  configuration(ownerId:string){return this.run(async()=>{
    await this.reconcile();await this.load();this.owner(ownerId);
    const tokenReference=this.row?this.credentials.reference(this.credentials.raw(this.row)):undefined;
    return {configuration:this.config,tokenConfigured:Boolean(this.token),tokenReference,enabled:this.enabled};
  });}
  save(ownerId:string,input:Record<string,unknown>){return this.run(async()=>{
    await this.reconcile();
    if(!this.initialized||!await this.takeLock())return this.reject('Outro processo Orbita administra este plugin.',409);
    try{
      await this.load();this.owner(ownerId);
      const configuration=validateTunnelUpdate(input,this.manager.isRunning(),this.reject);
      const token=input.removeToken?'':typeof input.token==='string'&&input.token?input.token:this.row?this.credentials.raw(this.row):this.token;
      const resolved=await this.credentials.resolve(token,ownerId);
      const lease=this.lock;
      if(!lease?.active)return this.reject('Outro processo Orbita administra este plugin.',409);
      const row=await lease.save(ownerId,this.credentials.seal(token),configuration);
      if(!row||!lease.active)return this.reject('Não foi possível salvar a configuração do plugin.',409);
      this.row=row;this.config=configuration;this.token=resolved;
      await this.manager.initialize(this.enabled,configuration,resolved,null);
      return {saved:true,tokenConfigured:Boolean(token),configuration,status:this.manager.snapshot()};
    }finally{if(!this.enabled)await this.releaseLock();}
  });}
  action(ownerId:string,action:TunnelAction){return this.run(async()=>{
    await this.reconcile();this.owner(ownerId);
    if(!this.initialized)return this.reject('O controle deste plugin está indisponível.',409);
    if(['start','restart'].includes(action)&&!this.enabled)return this.reject('Ative o plugin antes de executar esta operação.',409);
    if(this.enabled&&!this.lock?.active)return this.reject('Outro processo Orbita administra este plugin.',409);
    return this.manager[action]();
  });}
}
