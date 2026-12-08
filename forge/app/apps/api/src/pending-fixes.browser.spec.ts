import 'dotenv/config';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import * as jwt from 'jsonwebtoken';
import { Db } from './db';

async function createFixture(db: Db, token: string, title: string) {
  const project=`pending-${randomUUID()}`, api=(process.env.API_ORIGIN || 'http://localhost:4000').replace(/\/$/,'');
  let board: string | undefined;
  let cleanupPromise: Promise<void> | undefined;
  const cleanup=()=>cleanupPromise ??= (async()=>{
    try {
      const boards=await db.query<{id:string}>('SELECT id FROM boards WHERE project_environment_id=$1',[project]);
      for(const {id} of boards){const response=await fetch(`${api}/boards/${id}`,{method:'DELETE',headers:{authorization:`Bearer ${token}`}});assert.ok(response.ok||response.status===404,'board cleanup failed');}
      await db.query('DELETE FROM project_environments WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM boards WHERE project_environment_id=$1)',[project]);
    } finally {await db.onModuleDestroy();}
  })();
  try {
    const response=await fetch(`${api}/boards`,{method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'},body:JSON.stringify({title,project_environment_id:project,project_environment_name:project})});
    assert.equal(response.status,201,'board creation failed');
    board=(await response.json() as {id:string}).id;
    return {board,cleanup};
  } catch(error) {await cleanup();throw error;}
}


test('project UI cleanup and confirmation modals render correctly',async()=>{
  const db=new Db(),user=await db.one<{id:string;name:string;email:string;session_version:number}>('SELECT id,name,email,session_version FROM users WHERE email=$1',['igorhaf@gmail.com']);assert.ok(user);
  const token=jwt.sign({sub:user.id,email:user.email,version:user.session_version},process.env.JWT_SECRET!,{expiresIn:'10m'});
  const fixture=await createFixture(db,token,'Pending fixes browser test');
  try {
  const board=fixture.board;
  const list=(await db.one<{id:string}>("INSERT INTO lists(board_id,title) VALUES($1,'Local column') RETURNING id",[board]))!.id,card=(await db.one<{id:string}>("INSERT INTO cards(list_id,title) VALUES($1,'Local card') RETURNING id",[list]))!.id;
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try{
    const context=await browser.newContext({viewport:{width:1280,height:900}});await context.addInitScript(({token,user})=>{localStorage.setItem('orbit_token',token);localStorage.setItem('orbit_user',JSON.stringify(user))},{token,user});
    const page=await context.newPage(),errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(`${process.env.WEB_ORIGIN||'http://localhost:3000'}/board/${board}?card=${card}`);
    await page.getByRole('heading',{name:'Atividade'}).waitFor();
    assert.equal(await page.getByText('Anexar cartão ou quadro',{exact:true}).count(),0);
    await page.getByRole('button',{name:'Arquivar',exact:true}).click();
    await page.getByRole('heading',{name:'Arquivar cartão'}).waitFor();
    await page.getByRole('button',{name:'Cancelar',exact:true}).click();
    await page.getByLabel('Fechar').first().click();
    assert.deepEqual(errors,[]);await context.close();
  }finally{await browser.close();}
  } finally { await fixture.cleanup(); }
});

test('header search opens boards, focuses lists, and opens cards in their board',async()=>{
  const db=new Db(),user=await db.one<{id:string;name:string;email:string;session_version:number}>('SELECT id,name,email,session_version FROM users WHERE email=$1',['igorhaf@gmail.com']);assert.ok(user);
  const suffix=Date.now().toString(),boardTitle=`Search board ${suffix}`,listTitle=`Search list ${suffix}`,cardTitle=`Search card ${suffix}`;
  const token=jwt.sign({sub:user.id,email:user.email,version:user.session_version},process.env.JWT_SECRET!,{expiresIn:'10m'});
  const fixture=await createFixture(db,token,boardTitle);
  try {
  const board=fixture.board;
  const list=(await db.one<{id:string}>("INSERT INTO lists(board_id,title) VALUES($1,$2) RETURNING id",[board,listTitle]))!.id;
  await db.query('INSERT INTO cards(list_id,title) VALUES($1,$2)',[list,cardTitle]);
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try{
    const context=await browser.newContext({viewport:{width:1280,height:900}});
    await context.addInitScript(({token,user})=>{localStorage.setItem('orbit_token',token);localStorage.setItem('orbit_user',JSON.stringify(user))},{token,user});
    const page=await context.newPage(),errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(`${process.env.WEB_ORIGIN||'http://localhost:3000'}/boards`);
    assert.equal(await page.evaluate(async()=>{const response=await fetch('/api/search?q=unauthenticated');return response.status}),401,'search must require an authenticated API request');
    const search=async(term:string)=>{await page.getByRole('button',{name:'Pesquisar em todos os quadros'}).click();const input=page.getByPlaceholder('Pesquisar cartões e quadros...');await input.fill(term);};
    await search(boardTitle);
    await page.getByRole('button',{name:`Abrir quadro ${boardTitle}`}).click();
    await page.waitForURL(`**/board/${board}`);

    await search(boardTitle);
    const boardUrl=page.url();
    await page.getByRole('button',{name:`Abrir quadro ${boardTitle}`}).click();
    assert.equal(page.url(),boardUrl,'opening the current board should keep the current location');

    await search(listTitle);
    await page.getByRole('button',{name:`Abrir lista ${listTitle} no quadro ${boardTitle}`}).click();
    await page.waitForURL(`**/board/${board}?list=${list}`);
    await page.waitForFunction('id => document.activeElement?.getAttribute("data-orbit-list") === id',list);

    await search(cardTitle);
    await page.getByRole('button',{name:`Abrir cartão ${cardTitle} no quadro ${boardTitle}`}).click();
    await page.waitForURL(url=>url.pathname===`/board/${board}`&&url.searchParams.get('card')!==null&&url.searchParams.get('list')===list);
    await page.getByRole('dialog').waitFor();
    assert.deepEqual(errors,[]);
    await context.close();
  }finally{await browser.close();}
  } finally { await fixture.cleanup(); }
});
