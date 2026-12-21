import {HttpException,Inject,Injectable,OnModuleDestroy,OnModuleInit,Optional} from '@nestjs/common';
import {chromium,type Browser,type BrowserContext} from 'playwright';
import {Db} from '../../db';
import {decryptVaultPayload,encryptVaultPayload} from '../../vault-crypto';
import {PluginNotifications} from '../notifications';
import {PluginRegistry} from '../../execution/registries';
import {beginIntegrationObservation,INTEGRATION_OBSERVER,type IntegrationObserver,type BrowserSessionResult} from '../integration-observation';
import {observeOlxBrowser} from './browser-resource-observation';

type SessionState='not_configured'|'authentication_required'|'valid'|'expired'|'unknown';
type OpenSession={browser:Browser;context:BrowserContext;timer:ReturnType<typeof setTimeout>;finish:ReturnType<typeof beginIntegrationObservation>;monitor?:ReturnType<typeof observeOlxBrowser>};
type StateRow={state:SessionState;check_interval_minutes:number;last_checked_at:string|null;encrypted_state:string|null};
const loginUrl='https://www.olx.com.br/';
/** Only a redirect to a recognized login origin is proof of expiration. */
export function classifySessionResponse(status:number,location:string|null,responseUrl?:string):'valid'|'expired'|'unknown'{
 if(status===401)return 'expired';
 if(status>=300&&status<400&&location){try{const u=new URL(location,'https://conta.olx.com.br/');if(u.hostname==='auth.olx.com.br'||u.hostname==='login.olx.com.br'||u.hostname==='conta.olx.com.br'&&/^\/(acesso|login)(\/|$)/i.test(u.pathname))return 'expired'}catch{/* unknown */}}
 if(status===200&&responseUrl){try{const u=new URL(responseUrl);if(u.hostname==='conta.olx.com.br'&&u.pathname.replace(/\/$/,'')==='/anuncios')return 'valid'}catch{/* unknown */}}
 return 'unknown';
}
@Injectable()
export class RumoOlxBrowserSession implements OnModuleInit,OnModuleDestroy{
 private active=new Map<string,OpenSession>();private connecting=new Set<string>();private timer?:ReturnType<typeof setInterval>;private checking=false;
 constructor(@Inject(Db) private readonly db:Db,@Inject(PluginNotifications) private readonly notifications:PluginNotifications,@Inject(PluginRegistry) private readonly plugins:PluginRegistry,@Optional() @Inject(INTEGRATION_OBSERVER) private readonly observer?:IntegrationObserver){}
 onModuleInit(){this.timer=setInterval(()=>{void this.checkDue().catch(()=>undefined)},60_000);this.timer.unref()}
 async onModuleDestroy(){if(this.timer)clearInterval(this.timer);await Promise.all([...this.active.keys()].map(id=>this.close(id)))}
 private async close(owner:string,result:BrowserSessionResult='closed'){
  const session=this.active.get(owner);if(!session)return;
  this.active.delete(owner);clearTimeout(session.timer);
  let resources;try{resources=session.monitor?.stop()}catch{/* Optional telemetry. */}
  await session.context.close().catch(()=>undefined);await session.browser.close().catch(()=>undefined);
  session.finish(null,null,result==='failed',result,undefined,resources);
 }
 async status(owner:string){const row=await this.db.one<StateRow>('SELECT state,check_interval_minutes,last_checked_at,encrypted_state FROM rumo_olx_sessions WHERE owner_id=$1',[owner]);return {state:row?.state||'not_configured',check_interval_minutes:row?.check_interval_minutes||30,last_checked_at:row?.last_checked_at||null}}
 async connect(owner:string){
  if(this.active.has(owner)||this.connecting.has(owner))throw new HttpException('Já existe uma conexão OLX em andamento.',409);
  if(!process.env.DISPLAY&&!process.env.WAYLAND_DISPLAY)throw new HttpException('O servidor não possui uma tela gráfica disponível para autenticação.',503);
  let browser:Browser|undefined;this.connecting.add(owner);
  const finish=beginIntegrationObservation(this.observer,'olx_session','BROWSER',null);
  try{
   browser=await chromium.launch({headless:false});const context=await browser.newContext();const page=await context.newPage();
   let monitor:ReturnType<typeof observeOlxBrowser>|undefined;
   if(this.observer)try{monitor=observeOlxBrowser(browser,context,{measureBodySizes:false,sampleIntervalMs:5000})}catch{/* Authentication must stay available. */}
   const closeCurrent=()=>{if(this.active.get(owner)?.browser===browser)void this.close(owner)};
   const timer=setTimeout(closeCurrent,15*60_000);timer.unref();this.active.set(owner,{browser,context,timer,finish,monitor});
   browser.once('disconnected',closeCurrent);
   await page.goto(loginUrl,{waitUntil:'domcontentloaded',timeout:30000});
   await this.db.query("INSERT INTO rumo_olx_sessions(owner_id,state) VALUES($1,'authentication_required') ON CONFLICT(owner_id) DO UPDATE SET state='authentication_required',updated_at=now()",[owner]);
   return {state:'authentication_required',message:'Conclua o acesso no navegador aberto e volte para confirmar.'};
  }catch{await this.close(owner,'failed');if(browser)await browser.close().catch(()=>undefined);finish(null,null,true,'failed');throw new HttpException('Não foi possível abrir o navegador para conectar a OLX.',503)}finally{this.connecting.delete(owner)}
 }
 async complete(owner:string){
  const session=this.active.get(owner);if(!session)throw new HttpException('Nenhuma autenticação está em andamento.',409);
  const data=await session.context.storageState();
  const cookies=data.cookies.filter(cookie=>cookie.domain.replace(/^\./,'').toLowerCase().endsWith('.olx.com.br')||cookie.domain.replace(/^\./,'').toLowerCase()==='olx.com.br');
  const origins=data.origins.filter(origin=>{try{const h=new URL(origin.origin).hostname;return h==='olx.com.br'||h.endsWith('.olx.com.br')}catch{return false}});
  if(!cookies.length)throw new HttpException('Ainda não há sessão OLX disponível. Conclua o acesso no navegador.',409);
  const encrypted=encryptVaultPayload({cookies,origins});
  await this.db.query("INSERT INTO rumo_olx_sessions(owner_id,encrypted_state,state,last_checked_at) VALUES($1,$2,'unknown',NULL) ON CONFLICT(owner_id) DO UPDATE SET encrypted_state=$2,state='unknown',last_checked_at=NULL,updated_at=now()",[owner,encrypted]);
  await this.close(owner,'captured');await this.check({owner_id:owner,encrypted_state:encrypted,state:'unknown'});return this.status(owner);
 }
 async settings(owner:string,body:unknown){const b=body as Record<string,unknown>;if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>k!=='check_interval_minutes')||!Number.isInteger(b.check_interval_minutes)||Number(b.check_interval_minutes)<5||Number(b.check_interval_minutes)>1440)throw new HttpException('Intervalo deve estar entre 5 e 1440 minutos.',400);await this.db.query("INSERT INTO rumo_olx_sessions(owner_id,check_interval_minutes) VALUES($1,$2) ON CONFLICT(owner_id) DO UPDATE SET check_interval_minutes=$2,updated_at=now()",[owner,b.check_interval_minutes]);return this.status(owner)}
 async disconnect(owner:string){await this.close(owner);await this.db.query('DELETE FROM rumo_olx_sessions WHERE owner_id=$1',[owner]);return {ok:true}}
 async checkDue(){
  if(this.checking||!this.plugins.isEnabled('rumo-olx'))return;this.checking=true;
  try{const rows=await this.db.query<{owner_id:string;encrypted_state:string;state:SessionState}>("SELECT owner_id,encrypted_state,state FROM rumo_olx_sessions WHERE encrypted_state IS NOT NULL AND (last_checked_at IS NULL OR last_checked_at <= now()-(check_interval_minutes * interval '1 minute')) LIMIT 100");for(const row of rows)await this.check(row)}finally{this.checking=false}
 }
 private async check(row:{owner_id:string;encrypted_state:string;state:SessionState}){
  let state:'valid'|'expired'|'unknown'='unknown';
  try{
   const stored=decryptVaultPayload(row.encrypted_state);
   if(!Array.isArray(stored.cookies)||!Array.isArray(stored.origins))throw new Error('invalid state');
   // Request context does not open a browser window or execute page scripts.
   const {request}=await import('playwright');const context=await request.newContext({storageState:{cookies:stored.cookies as never,origins:stored.origins as never},timeout:10000,maxRedirects:0});
   const finish=beginIntegrationObservation(this.observer,'olx_session_check','GET',null);
   let status:number|null=null,failed=true;
   try{
    const response=await context.get('https://conta.olx.com.br/anuncios',{maxRedirects:0});
    status=response.status();failed=!response.ok();state=classifySessionResponse(status,response.headers().location||null,response.url());
   }finally{try{await context.dispose()}finally{finish(status,null,failed,state)}}
  }catch{/* Connectivity, challenge and unrecognized responses remain unknown. */}
  const updated=await this.db.one('UPDATE rumo_olx_sessions SET state=$2,last_checked_at=now(),updated_at=now() WHERE owner_id=$1 AND encrypted_state=$3 RETURNING owner_id',[row.owner_id,state,row.encrypted_state]);
  if(updated&&state==='expired'&&row.state!=='expired')await this.notifications.publish('rumo-olx',row.owner_id,{kind:'session_expired',title:'Sessão OLX precisa de acesso',body:'Conecte sua conta novamente para continuar.',targetUrl:'/olx'});
 }
}
