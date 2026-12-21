import {observeOlxBrowser} from './browser-resource-observation';
import type {BrowserResourceObservation} from '../../domain/browser-resource-observation';
import {Inject,Injectable,Optional} from '@nestjs/common';
import {chromium,type Browser,type BrowserContext,type Locator,type Page} from 'playwright';
import {Db} from '../../db';
import {beginIntegrationObservation,INTEGRATION_OBSERVER,type IntegrationObserver} from '../integration-observation';
import {secureWebRequest} from '../external-project-spider/secure-web-request';
import type {ClaimedOperation} from './operation-ledger';
import type {OlxOperationAdapter,AdapterResult} from './worker';

type Listing={id:string;product_id:string;title:string;description:string;price_cents:number|null;external_category:string|null;external_attributes:Record<string,unknown>|string|null;selected_image_ids:string[];external_id:string|null;external_url:string|null;availability:string};
type Product={id:string;availability:string;postal_code:string|null};
type StoredImage={id:string;file_name:string;mime_type:string;data:Buffer};
const allowedHost=(host:string)=>host==='olx.com.br'||host.endsWith('.olx.com.br');
const validSession=(value:Record<string,unknown>)=>Array.isArray(value.cookies)&&Array.isArray(value.origins);
const idFrom=(value:string)=>value.match(/\/(?:vi\/)?(\d{4,32})(?:\.htm|\/|$)/)?.[1]||null;

/** Authenticated Rumo-only adapter. It never retries an action after a submit attempt. */
@Injectable()
export class RumoOlxBrowserAdapter implements OlxOperationAdapter {
 constructor(@Inject(Db) private readonly db:Db,@Optional() @Inject(INTEGRATION_OBSERVER) private readonly observer?:IntegrationObserver){}
 async execute(input:{operation:ClaimedOperation;listing:Listing;session:Record<string,unknown>}):Promise<AdapterResult>{
  if(input.operation.kind==='sync')return this.syncPublicListing(input.listing);
  if(!['publish','update'].includes(input.operation.kind))return {state:'failed',errorCode:'OPERATION_NOT_SUPPORTED'};
  if(input.operation.kind==='publish'&&input.listing.external_id)return {state:'failed',errorCode:'ALREADY_LINKED'};
  if(input.operation.kind==='update'&&(!input.listing.external_id||!input.listing.external_url))return {state:'failed',errorCode:'EXTERNAL_LISTING_REQUIRED'};
  if(!input.listing.price_cents||input.listing.price_cents<=0||!input.listing.title.trim()||!input.listing.description.trim())return {state:'failed',errorCode:'LISTING_INCOMPLETE'};
  if(!validSession(input.session))return {state:'intervention',errorCode:'SESSION_STATE_INVALID'};
  const [product,images]=await Promise.all([
   this.db.one<Product>('SELECT id,availability,postal_code FROM rumo_sale_products WHERE id=$1 AND owner_id=$2',[input.listing.product_id,input.operation.owner_id]),
   this.db.query<StoredImage>('SELECT id,file_name,mime_type,data FROM rumo_sale_images WHERE owner_id=$1 AND product_id=$2 AND id=ANY($3::uuid[]) ORDER BY array_position($3::uuid[],id)',[input.operation.owner_id,input.listing.product_id,input.listing.selected_image_ids]),
  ]);
  if(!product)return {state:'failed',errorCode:'PRODUCT_NOT_FOUND'};
  if(product.availability!=='available')return {state:'failed',errorCode:'PRODUCT_NOT_AVAILABLE'};
  if(!images.length||images.length>6||images.length!==input.listing.selected_image_ids.length||images.some(image=>image.data.length>5*1024*1024)||images.reduce((sum,image)=>sum+image.data.length,0)>30*1024*1024)return {state:'failed',errorCode:'LISTING_IMAGES_INVALID'};
  const finish=beginIntegrationObservation(this.observer,'olx_browser','BROWSER',null);
  let resources:BrowserResourceObservation|undefined;
  const result=await this.runBrowser(input,product,images,this.observer?value=>{resources=value;}:undefined);
  finish(null,null,result.state!=='published',result.state,undefined,resources);
  return result;
 }
 private async runBrowser(input:{operation:ClaimedOperation;listing:Listing;session:Record<string,unknown>},product:Product,images:StoredImage[],observeResources?:(value:BrowserResourceObservation)=>void):Promise<Extract<AdapterResult,{state:'published'|'intervention'|'failed'|'inconclusive'}>>{
  let browser:Browser|undefined;let context:BrowserContext|undefined;let submitted=false;let resourceMonitor:ReturnType<typeof observeOlxBrowser>|undefined;
  try{
   browser=await chromium.launch({headless:false});
   context=await browser.newContext({storageState:{cookies:input.session.cookies as never,origins:input.session.origins as never}});
   if(observeResources)try{resourceMonitor=observeOlxBrowser(browser,context)}catch{/* Optional telemetry must not affect publication. */}
   await context.route('**/*',async route=>{try{const url=new URL(route.request().url());if(url.protocol==='https:'&&allowedHost(url.hostname))await route.continue();else await route.abort('blockedbyclient')}catch{await route.abort('blockedbyclient')}});
   const page=await context.newPage();page.setDefaultTimeout(12_000);page.setDefaultNavigationTimeout(25_000);
   await page.goto('https://conta.olx.com.br/anuncios',{waitUntil:'domcontentloaded'});
   if(/\/acesso(?:\/|\?|$)|\/login(?:\/|\?|$)/i.test(new URL(page.url()).pathname))return {state:'intervention',errorCode:'AUTHENTICATION_REQUIRED'};
   if(input.operation.kind==='update'){
    let external:URL;try{external=new URL(input.listing.external_url!)}catch{return {state:'failed',errorCode:'EXTERNAL_LISTING_INVALID'}}
    if(external.protocol!=='https:'||!allowedHost(external.hostname)||idFrom(external.pathname)!==input.listing.external_id)return {state:'failed',errorCode:'EXTERNAL_LISTING_INVALID'};
    await page.goto(external.toString(),{waitUntil:'domcontentloaded'});
    const edit=page.getByRole('link',{name:/editar an[uú]ncio/i}).or(page.getByRole('button',{name:/editar an[uú]ncio/i})).first();
    if(!await edit.count())return {state:'intervention',errorCode:'EDIT_CONTROL_UNRECOGNIZED'};
    await edit.click();
   }else await page.goto('https://www.olx.com.br/anunciar',{waitUntil:'domcontentloaded'});
   if(/\/acesso(?:\/|\?|$)|\/login(?:\/|\?|$)/i.test(new URL(page.url()).pathname))return {state:'intervention',errorCode:'AUTHENTICATION_REQUIRED'};
   if(!await this.waitForHumanChallenge(page))return {state:'intervention',errorCode:'HUMAN_CHALLENGE_TIMEOUT'};
   if(input.operation.kind==='publish'){
    if(!input.listing.external_category?.trim())return {state:'failed',errorCode:'CATEGORY_REQUIRED'};
    if(!await this.chooseCategory(page,input.listing.external_category))return {state:'intervention',errorCode:'CATEGORY_NOT_RECOGNIZED'};
   }
   const title=await this.findField(page,[/título/i,/nome do anúncio/i]);
   const description=await this.findField(page,[/descri[cç][aã]o/i]);
   const price=await this.findField(page,[/pre[cç]o/i,/valor/i]);
   if(!title||!description||!price)return {state:'intervention',errorCode:'FORM_FIELDS_UNRECOGNIZED'};
   await title.fill(input.listing.title);
   await description.fill(input.listing.description);
   await price.fill((Number(input.listing.price_cents)/100).toFixed(2).replace('.',','));
   if(product.postal_code){const postalCode=await this.findField(page,[/cep/i,/c[oó]digo postal/i]);if(postalCode)await postalCode.fill(product.postal_code)}
   if(!await this.fillAttributes(page,input.listing))return {state:'intervention',errorCode:'CATEGORY_ATTRIBUTES_UNRECOGNIZED'};
   const fileInput=page.locator('input[type="file"]').first();
   if(!await fileInput.count())return {state:'intervention',errorCode:'IMAGE_FIELD_UNRECOGNIZED'};
   await fileInput.setInputFiles(images.map(image=>({name:image.file_name,mimeType:image.mime_type,buffer:image.data})));
   if(!await this.waitForHumanChallenge(page))return {state:'intervention',errorCode:'HUMAN_CHALLENGE_TIMEOUT'};
   const missing=await this.visibleRequiredFields(page);
   if(missing.length)return {state:'intervention',errorCode:'FORM_REQUIRES_ADDITIONAL_FIELDS'};
   const submit=page.getByRole('button',{name:input.operation.kind==='update'?/salvar altera[cç][oõ]es|atualizar an[uú]ncio|salvar an[uú]ncio/i:/enviar an[uú]ncio|publicar an[uú]ncio|enviar para publica[cç][aã]o/i}).last();
   if(!await submit.count())return {state:'intervention',errorCode:'SUBMIT_CONTROL_UNRECOGNIZED'};
   // Mark as potentially sent before clicking: the site may accept the request
   // even when Playwright times out, so an ambiguous submit must never be retried.
   submitted=true;await submit.click();
   const savedNotice=input.operation.kind==='update'?/altera[cç][aã]o salva|an[uú]ncio atualizado|altera[cç][aã]o enviada|an[uú]ncio alterado/i:/an[uú]ncio enviado|recebemos seu an[uú]ncio|an[uú]ncio publicado|aguardando publica[cç][aã]o/i;
   await page.getByText(savedNotice).first().waitFor({state:'visible',timeout:25_000}).catch(()=>undefined);
   if(!await this.waitForHumanChallenge(page))return {state:'inconclusive',errorCode:'RESULT_REQUIRES_RECONCILIATION'};
   const evidence=await this.confirmation(page,input.listing.title);
   if(evidence)return {state:'published',externalId:evidence.id,url:evidence.url};
   if(input.operation.kind==='update'&&await this.updateConfirmation(page,input.listing.title))return {state:'published',externalId:input.listing.external_id!,url:input.listing.external_url!};
   return {state:'inconclusive',errorCode:submitted?'SUBMIT_RESULT_UNCONFIRMED':'FORM_NOT_SUBMITTED'};
  }catch{
   return {state:submitted?'inconclusive':'intervention',errorCode:submitted?'SUBMIT_RESULT_UNCONFIRMED':'BROWSER_AUTOMATION_FAILED'};
  }finally{
   if(resourceMonitor)try{observeResources?.(resourceMonitor.stop())}catch{/* Preserve the operation result. */}
   await context?.close().catch(()=>undefined);await browser?.close().catch(()=>undefined)
  }
 }
 private async syncPublicListing(listing:Listing):Promise<AdapterResult>{
  if(!listing.external_id||!listing.external_url)return {state:'failed',errorCode:'EXTERNAL_LISTING_REQUIRED'};
  let url:URL;try{url=new URL(listing.external_url)}catch{return {state:'failed',errorCode:'EXTERNAL_LISTING_INVALID'}}
  if(url.protocol!=='https:'||!allowedHost(url.hostname)||idFrom(url.pathname)!==listing.external_id||url.username||url.password)return {state:'failed',errorCode:'EXTERNAL_LISTING_INVALID'};
  try{
   const finish=beginIntegrationObservation(this.observer,'olx_https','GET',0);
   const response=await secureWebRequest({url:url.toString(),allowedHostname:url.hostname,method:'GET',accept:'text/html,application/xhtml+xml;q=0.9'}).catch(error=>{finish(null,null,true);throw error;});
   finish(response.status||null,response.body.length,response.status<200||response.status>=300);
   if(response.status===404)return {state:'failed',errorCode:'EXTERNAL_LISTING_NOT_FOUND'};
   if(response.status<200||response.status>=300||!/^(?:text\/html|application\/xhtml\+xml)/i.test(response.contentType))return {state:'inconclusive',errorCode:'EXTERNAL_READ_UNAVAILABLE'};
   const html=response.body.toString('utf8');
   const scripts=[...html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)].map(match=>match[1]);
   if(scripts.reduce((sum,value)=>sum+value.length,0)>512_000)return {state:'inconclusive',errorCode:'EXTERNAL_DATA_TOO_LARGE'};
   const candidates:Record<string,unknown>[]=[];
   const visit=(value:unknown)=>{if(!value||typeof value!=='object')return;if(Array.isArray(value)){for(const child of value)visit(child);return}const item=value as Record<string,unknown>;candidates.push(item);if(item['@graph'])visit(item['@graph']);if(item.mainEntity)visit(item.mainEntity)};
   for(const script of scripts){try{visit(JSON.parse(script))}catch{/* malformed public metadata */}}
   const product=candidates.find(item=>{const type=item['@type'];return type==='Product'||Array.isArray(type)&&type.includes('Product')})||{};
   const offer=(Array.isArray(product.offers)?product.offers[0]:product.offers) as Record<string,unknown>|undefined;
   const rawPrice=offer?.price??offer?.lowPrice;const priceText=typeof rawPrice==='string'?rawPrice.replace(',','.'):'';const parsedPrice=typeof rawPrice==='number'?rawPrice:/^\d+(?:\.\d{1,2})?$/.test(priceText)?Number(priceText):NaN;
   const meta=(name:string)=>{const tag=[...html.matchAll(/<meta\b[^>]*>/gi)].map(match=>match[0]).find(value=>new RegExp(`(?:property|name)\\s*=\\s*["']${name}["']`,'i').test(value));return tag?.match(/\bcontent\s*=\s*(["'])([\s\S]*?)\1/i)?.[2]?.trim().slice(0,10000)||null};
   const title=html.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1]?.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,300)||'';
   const snapshot={title:(typeof product.name==='string'?product.name.trim().slice(0,300):'')||meta('og:title')||title,description:(typeof product.description==='string'?product.description.trim().slice(0,10000):'')||meta('og:description'),priceCents:Number.isFinite(parsedPrice)&&parsedPrice>=0&&parsedPrice<=21474836?Math.round(parsedPrice*100):null,availability:typeof offer?.availability==='string'?offer.availability.slice(0,80):null};
   if(!snapshot.title)return {state:'inconclusive',errorCode:'EXTERNAL_DATA_UNRECOGNIZED'};
   return {state:'synchronized',externalId:listing.external_id,url:url.toString(),snapshot};
  }catch{return {state:'inconclusive',errorCode:'EXTERNAL_READ_UNAVAILABLE'}}
 }
 private async chooseCategory(page:Page,category:string){
  const exact=page.getByText(category,{exact:true}).first();
  if(await exact.count()&&await exact.isVisible().catch(()=>false)){await exact.click();return true}
  const field=await this.findField(page,[/categoria/i]);
  if(field){await field.fill(category);const option=page.getByText(category,{exact:true}).first();if(await option.count()&&await option.isVisible().catch(()=>false)){await option.click();return true}}
  return false;
 }
 private async findField(page:Page,names:RegExp[]):Promise<Locator|null>{
  for(const name of names){const label=page.getByLabel(name).first();if(await label.count()&&await label.isVisible().catch(()=>false))return label;const placeholder=page.getByPlaceholder(name).first();if(await placeholder.count()&&await placeholder.isVisible().catch(()=>false))return placeholder}
  return null;
 }
 private async fillAttributes(page:Page,listing:Listing){
  let attrs:Record<string,unknown>={};try{attrs=typeof listing.external_attributes==='string'?JSON.parse(listing.external_attributes):listing.external_attributes||{}}catch{return false}
  for(const [name,value] of Object.entries(attrs)){
   if(!name.trim()||name.length>120||typeof value!=='string'&&typeof value!=='number'&&typeof value!=='boolean')return false;
   let locator=page.getByLabel(name,{exact:true}).first();
   if(!await locator.count()||!await locator.isVisible().catch(()=>false))locator=page.getByPlaceholder(name,{exact:true}).first();
   if(!await locator.count()||!await locator.isVisible().catch(()=>false))return false;
   try{await locator.selectOption({label:String(value)});continue}catch{/* not a select */}
   if(await locator.getAttribute('type')==='checkbox'){if(typeof value!=='boolean')return false;try{if(value)await locator.check();else await locator.uncheck()}catch{return false};continue}
   if(typeof value==='boolean')return false;
   try{await locator.fill(String(value))}catch{return false}
  }
  return true;
 }
 private async challengeVisible(page:Page){return page.getByText(/captcha|n[aã]o sou um rob[oô]|verifica[cç][aã]o de seguran[cç]a/i).first().isVisible().catch(()=>false)}
 /** Keep the headed session available for the account owner to solve a visible challenge. */
 private async waitForHumanChallenge(page:Page){
  if(!await this.challengeVisible(page))return true;
  const deadline=Date.now()+5*60_000;
  while(Date.now()<deadline){await page.waitForTimeout(1000);if(!allowedHost(new URL(page.url()).hostname))return false;if(!await this.challengeVisible(page))return true}
  return false;
 }
 private async updateConfirmation(page:Page,title:string){
  const success=page.getByText(/altera[cç][aã]o salva|an[uú]ncio atualizado|altera[cç][aã]o enviada|an[uú]ncio alterado/i).first();
  if(!await success.isVisible().catch(()=>false))return false;
  const body=(await page.locator('body').innerText().catch(()=>''));return body.toLocaleLowerCase().includes(title.toLocaleLowerCase());
 }
 private async visibleRequiredFields(page:Page){return page.locator('input[required]:visible,textarea[required]:visible,select[required]:visible').evaluateAll(nodes=>nodes.filter(node=>{const input=node as unknown as {value?:string};return !input.value?.trim()}).map(node=>{const input=node as unknown as {name?:string;getAttribute?:(name:string)=>string|null;tagName?:string};return input.name||input.getAttribute?.('aria-label')||input.tagName||'campo'}).slice(0,12))}
 private async confirmation(page:Page,title:string){
  const success=page.getByText(/an[uú]ncio enviado|recebemos seu an[uú]ncio|an[uú]ncio publicado|aguardando publica[cç][aã]o/i).first();
  if(!await success.isVisible().catch(()=>false))return null;
  const body=(await page.locator('body').innerText().catch(()=>''));
  if(!body.toLocaleLowerCase().includes(title.toLocaleLowerCase()))return null;
  const hrefs=await page.locator('a[href*="/vi/"],a[href*="/item/"]').filter({hasText:title}).evaluateAll(nodes=>nodes.map(node=>(node as unknown as {href:string}).href));
  for(const href of hrefs){try{const url=new URL(href);if(!allowedHost(url.hostname))continue;const id=idFrom(url.pathname);if(id)return {id,url:url.toString()}}catch{/* ignore untrusted href */}}
  return null;
 }
}
