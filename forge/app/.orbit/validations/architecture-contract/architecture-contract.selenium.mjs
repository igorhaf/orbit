import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import {Pool} from 'pg';
import {Builder,By,until} from 'selenium-webdriver';
import {Options} from 'selenium-webdriver/chrome.js';
import {randomUUID} from 'node:crypto';
const root=resolve(fileURLToPath(new URL('../../../',import.meta.url)));
let db,user,token;
const project='arch-'+randomUUID();
let stage='initialization';
const base=process.env.ORBIT_SELENIUM_BASE_URL||'http://127.0.0.1:3001';
const apiBase=process.env.ORBIT_SELENIUM_API_URL||'http://127.0.0.1:4001';
class RequestStatusError extends Error {}
async function request(path,method='GET',body,status=200){const r=await fetch(apiBase+path,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});if(r.status!==status){const pathname=new URL(path,'http://localhost').pathname.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/gi,'/:id');throw new RequestStatusError(`${method} ${pathname}: expected HTTP ${status}, received HTTP ${r.status}`)}if(r.status===204)return;return r.json()}
let board,driver;
try{
 dotenv.config({path:resolve(root,'apps/api/.env'),quiet:true});
 const u=new URL(process.env.DATABASE_URL);u.hostname=process.env.ORBIT_SELENIUM_DB_HOST||'127.0.0.1';
 db=new Pool({connectionString:u.toString()});
 stage='ROOT authentication';
 user=(await db.query('SELECT id,name,email,session_version FROM users WHERE email=$1 AND is_root',['igorhaf@gmail.com'])).rows[0];
 assert.ok(user,'ROOT user not found');
 token=jwt.sign({sub:user.id,email:user.email,version:user.session_version},process.env.JWT_SECRET,{expiresIn:'10m'});
 stage='architecture contract';
 const contract=await request('/architecture');
 assert.equal(contract.cardInterface.executionConfiguration,'backend');
 const obsolete=contract.cardInterface.obsoletePanels;
 assert.deepEqual(obsolete,['Execução opcional','Contexto','Limites de alteração','Integrações']);
 stage='board creation';
 board=await request('/boards','POST',{title:'Architecture validation',project_environment_id:project,project_environment_name:project},201);
 stage='API validation';
 const policy=(await db.query('SELECT reference_board_id FROM board_architecture_contracts WHERE board_id=$1',[board.id])).rows[0];assert.ok(policy,'new boards must inherit the native architecture reference');
 stage='list creation';
 const l=await request('/boards/'+board.id+'/lists','POST',{title:'Tasks'},201);
 stage='extra field rejection';
 await request('/lists/'+l.id+'/cards','POST',{title:'Rejected',card_type_id:'software-development',priority:'invented'},400);
 stage='base cards creation';
 const parent=await request('/lists/'+l.id+'/cards','POST',{title:'Project context',card_type_id:'software-development'},201);
 const support=await request('/lists/'+l.id+'/cards','POST',{title:'Current design',card_type_id:'software-development'},201);
 stage='context persistence';
 await request('/cards/'+parent.id+'/contexts','PATCH',{ids:[support.id]});
 assert.deepEqual((await request('/cards/'+parent.id+'/contexts')).selected.map(c=>c.id),[support.id]);
 stage='module checklist and card';
 const checklist=await request('/cards/'+parent.id+'/checklists','POST',{title:'Checklist'},201);
 const [item]=await request('/checklists/'+checklist.id+'/items','POST',{text:'Module'},201);
 stage='conversions';
 const module=await request('/checklist-items/'+item.id+'/convert','POST',{},201);
 const mc=await request('/cards/'+module.id+'/checklists','POST',{title:'Checklist'},201);
 assert.equal((await request('/cards/'+module.id+'/checklists','POST',{title:'Another'},201)).id,mc.id);
 const [demandItem]=await request('/checklists/'+mc.id+'/items','POST',{text:'Demand'},201);
 const demand=await request('/checklist-items/'+demandItem.id+'/convert','POST',{},201);
 stage='plugin configuration';
 for(const card of [module,demand])await request('/cards/'+card.id+'/plugins','PATCH',{plugins:['ai']});
 stage='context inheritance';
 assert.deepEqual(new Set((await request('/cards/'+demand.id+'/contexts')).inherited.map(c=>c.id)),new Set([module.id,parent.id,support.id]));
 stage='status rejection';
 await request('/cards/'+demand.id,'PATCH',{status:'invented'},400);
 stage='field blocking';
 await request('/boards/'+board.id+'/custom-fields','POST',{name:'Invented priority',type:'text'},409);
 stage='API validation';
 const configured=(await db.query(`SELECT c.id,c.url_token,c.title,l.board_id,e.context
   FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
   JOIN card_execution_configs e ON e.card_id=c.id
   WHERE b.owner_id=$1 AND c.archived_at IS NULL AND e.enabled AND e.context ? 'write_scope'
   ORDER BY (lower(b.title) LIKE '%meada%') DESC,c.created_at LIMIT 1`,[user.id])).rows[0];
 assert.ok(configured,'A configured demand is required to validate this regression');
 const snapshot=(await request('/cards/'+configured.id+'/execution')).execution;
 await request('/cards/'+demand.id+'/prompt-settings','PATCH',{ai_project_id:snapshot.project_id});
 await request('/cards/'+demand.id+'/execution','PATCH',{...snapshot,context:{...snapshot.context,cards:[]}});
 const reference=(await db.query(`SELECT c.id,c.title,c.url_token,l.board_id FROM cards c JOIN lists l ON l.id=c.list_id
   WHERE l.board_id=$1 AND c.archived_at IS NULL ORDER BY c.created_at LIMIT 1`,[policy.reference_board_id])).rows[0];
 assert.ok(reference,'The Orbit reference card must also be checked');
 const cases=[{...demand,board_id:board.id,title:'Demand',case:'converted-configured'}, {...configured,case:'existing-configured'}, {...reference,case:'orbit-reference'}];
 stage='plugin layout shape';
 for(const item of cases){const layout=await request('/cards/'+item.id+'/plugins');assert.ok(Array.isArray(layout.slots)&&Array.isArray(layout.available)&&layout.available.length>0);item.slots=layout.slots;item.pluginCount=layout.available.length;}
 stage='demand AI slots';
 assert.ok(cases[0].slots.includes('ai.prompt')&&cases[0].slots.includes('ai.execution'));
 stage='browser validation';
 console.log('PASS API: strict fields, reference policy, single checklist, inherited principal/module contexts');
 driver=await new Builder().forBrowser('chrome').setChromeOptions(new Options().addArguments('--headless=new','--no-sandbox','--disable-dev-shm-usage')).build();
 const serializedSession=JSON.stringify({token,user:JSON.stringify(user)}).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 await driver.sendAndGetDevToolsCommand('Page.addScriptToEvaluateOnNewDocument',{source:`{const session=${serializedSession};localStorage.setItem('orbit_token',session.token);localStorage.setItem('orbit_user',session.user);}`});
 for(const width of [390,1440]){
  await driver.sendAndGetDevToolsCommand('Emulation.setTouchEmulationEnabled',{enabled:width<768});
  for(const item of cases){
  await driver.sendAndGetDevToolsCommand('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<768});
  await driver.get(`${base}/board/${item.board_id}?card=${item.id}&token=${item.url_token}`);
  stage='locate dialog';
  let dialog;
  try{dialog=await driver.wait(until.elementLocated(By.css('[role="dialog"]')),15000)}catch{
   let category='unexpected route';
   try{
    const pathname=await driver.executeScript('return window.location.pathname');
    if(pathname==='/'||pathname==='/login')category='login redirect';
    else if(typeof pathname==='string'&&pathname.startsWith('/board/'))category='board route without dialog';
   }catch{}
   console.error(`FAIL dialog route: ${category}`);
   if(category==='login redirect'){
    let session='unknown';
    try{
     const present=await driver.executeScript('return Boolean(localStorage.getItem("orbit_token") && localStorage.getItem("orbit_user"))');
     if(!present)session='absent';
     else {
      const response=await fetch(apiBase+'/auth/me',{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
      if(response.ok)session='valid';
      else if(response.status===401||response.status===403)session='rejected';
     }
    }catch{}
    console.error(`FAIL login session: ${session}`);
   }
   throw new Error('dialog unavailable');
  }
  stage='wait for contexts';
  await driver.wait(async()=>/Contextos/.test(await dialog.getText()),15000);
  stage='wait for plugins';
  await driver.wait(async()=>(await dialog.findElements(By.css('[data-testid="card-plugins"] input[type="checkbox"]'))).length===item.pluginCount,15000);
  stage='validate title';
  assert.equal(await dialog.findElement(By.css('input[maxlength="300"]')).getAttribute('value'),item.title);
  stage='validate legacy panels';
  assert.equal((await dialog.findElements(By.css('[aria-label="Capacidades do cartão"]'))).length,0,'Legacy execution region returned');
  for(const label of obsolete)assert.equal((await dialog.findElements(By.xpath(`.//summary[normalize-space()="${label}" or starts-with(normalize-space(),"${label} ")]`))).length,0,`Obsolete panel: ${label}`);
  stage='validate card AI';
  assert.equal((await dialog.getText()).includes('IA do cartão'),item.slots.includes('ai.controls'));
  stage='validate bounds';
  const bounds=await driver.executeScript(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:innerWidth}},dialog);assert.ok(bounds.left>=0&&bounds.right<=bounds.width+1);
  for(const tab of ['Próximo prompt','Execução']){
   stage=tab==='Próximo prompt'?'validate next prompt tab':'validate execution tab';
   const buttons=await dialog.findElements(By.xpath(`.//button[normalize-space()="${tab}"]`));
   const enabled=item.slots.includes(tab==='Próximo prompt'?'ai.prompt':'ai.execution');
   assert.equal(buttons.length,enabled?1:0);
   if(!enabled)continue;
   const button=buttons[0];
   await driver.executeScript('arguments[0].scrollIntoView({block:"center",behavior:"instant"})',button);
   if(width<768){const point=await driver.executeScript(el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}},button);await driver.sendAndGetDevToolsCommand('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:1}]});await driver.sendAndGetDevToolsCommand('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else await button.click();
   await driver.wait(async()=>tab==='Próximo prompt'?(await dialog.findElements(By.css('[aria-label="Próximo prompt"]'))).length>0:(await dialog.findElement(By.css('[aria-label="Execução de prompt"]'))).isDisplayed(),10000);
   assert.equal((await dialog.findElements(By.css('[aria-label="Capacidades do cartão"]'))).length,0);
  }
  console.log(`PASS UI ${width}px ${item.case}: obsolete panels absent, layout and available AI slots validated`);
  }
 }
 stage='validate preserved configuration';
 assert.deepEqual((await request('/cards/'+configured.id+'/execution')).execution,snapshot,'Viewing the card changed its backend execution configuration');
 stage='validate preserved contexts';
 assert.deepEqual(new Set((await request('/cards/'+demand.id+'/contexts')).inherited.map(c=>c.id)),new Set([module.id,parent.id,support.id]));
}catch(error){
 console.error(`FAIL ${stage}: assertion failed`);
 process.exitCode=1;
}finally{
 if(driver){try{await driver.quit()}catch{console.error('FAIL browser cleanup: cleanup failed');process.exitCode=1}}
 try{
  if(db){
  const boards=(await db.query('SELECT id FROM boards WHERE project_environment_id=$1',[project])).rows;
  for(const {id} of boards){
   const response=await fetch(apiBase+'/boards/'+id,{method:'DELETE',headers:{authorization:'Bearer '+token}});
   if(!response.ok && response.status!==404)throw new Error('board cleanup failed');
  }
  const remaining=await db.query('SELECT 1 FROM boards WHERE project_environment_id=$1 LIMIT 1',[project]);
  if(remaining.rowCount)throw new Error('boards remain');
  await db.query('DELETE FROM project_environments WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM boards WHERE project_environment_id=$1)',[project]);
  }
 }catch{console.error('FAIL fixture cleanup: cleanup failed');process.exitCode=1}
 finally{try{if(db)await db.end()}catch{console.error('FAIL database cleanup: cleanup failed');process.exitCode=1}}
}
