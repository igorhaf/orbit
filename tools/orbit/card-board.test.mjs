import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {cardPreview,cardPath,mountCardHost,protectDraft} from './card-workspace.mjs';
import {libraryPath} from './agent-library-workspace.mjs';
import {releasePreview} from './feature-release-laboratory.mjs';

const web=createRequire(new URL('../../workspace/app/package.json',import.meta.url));
const css=web('postcss');
const field=(markup,key)=>{
  const match=markup.match(new RegExp('name="'+key+'" value="([^"]+)"'));
  assert.ok(match,'controle ausente · '+key);
  return match[1];
};

async function client(t,host){
  const {origin,access,close}=host;
  t.after(close);
  const post=(path,form,cookie='')=>fetch(origin+path,{redirect:'manual',method:'POST',headers:{origin,cookie},
    body:new URLSearchParams(form)});
  const login=await post('/workspace',{code:access});
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const initial=await (await fetch(origin+cardPath,{headers:{cookie}})).text();
  const token=field(initial,'token');
  async function call(input,expected=200,path=cardPath){
    const response=await post(path,{token,...input},cookie);
    const body=await response.text();
    assert.equal(response.status,expected,body.slice(-185));
    if(expected===200&&path===cardPath){
      const nonce=response.headers.get('content-security-policy').match(/'nonce-([0-9a-f]+)'/)[1];
      assert.ok(body.includes('<script nonce="'+nonce+'">'));
    }
    return body;
  }
  return {initial,call};
}

test('WCX · Kanban, lista, teclado e revisão na biblioteca do Workspace',async t=>{
  const demo=await cardPreview({team:true});
  const {initial,call}=await client(t,demo);
  const {lab,cardHost}=demo;
  const {service,style}=cardHost,{pool,ids,state}=lab;
  const observe=()=>[state.sent.length,state.allAgents.length,state.setup.size,state.history.size];
  const baseline=observe();
  const open=(id,view='overview')=>call({op:'open',id,view});
  const proposal=fields=>call(fields,200,libraryPath);
  const id=ids.A;
  let current;
  await t.test('U09 · miniatura canônica, metadados condicionais e lista',async()=>{
    assert.match(initial,/Criar Card/);
    assert.match(initial,/Entrada/);
    const cards=await service.list();
    assert.equal(new Set(cards.map(c=>c.number)).size,cards.length);
    assert.equal(initial.match(/class="thumbnail"/g).length,cards.length);
    for(const button of initial.matchAll(/class="thumbnail"[^>]*>(.*?)<\/button>/g)){
      assert.match(button[1],/^<span>#\d+<\/span><strong>[^<]+<\/strong>$/);
      assert.doesNotMatch(button[1],/sha256|modelo|agente|telemetria|provider|tokens|Em aberto|Contrato técnico/);
    }
    await pool.query('INSERT INTO card_assignees VALUES($1,$2)',[id,state.assignee]);
    const {rows:[tag]}=await pool.query("INSERT INTO labels(board_id,name) VALUES($1,'Urgente') RETURNING id",[lab.scope.boardId]);
    await pool.query('INSERT INTO card_labels VALUES($1,$2)',[id,tag.id]);
    const list=await call({op:'open',mode:'list'});
    assert.match(list,/Responsável · reviewer/);
    assert.match(list,/Urgente/);
    assert.equal(list.match(/class="thumbnail"/g).length,cards.length);
    assert.equal((await service.list()).find(row=>row.id===id).code,cards.find(row=>row.id===id).code);
  });
  await t.test('U01 U07 U10 · criar, reabrir, mover sem perder a revisão ou outra escrita',async()=>{
    const newPage=await call({op:'create',title:'Corrigir inscrição',description:'Nomes com dois espaços'});
    assert.match(newPage,/Card criado/);
    const copyId=field(newPage,'id');
    const [first,second]=[...service.columns.keys()];
    const stamp=field(newPage,'stamp');
    const next=await call({op:'move',id:copyId,stamp,target:second});
    assert.match(next,/Card movido/);
    const pinned=await service.read(copyId);
    assert.equal(pinned.kanban.list,second);
    assert.equal(pinned.revision,1);
    assert.equal(pinned.audit.history.length,1);
    const stale=await call({op:'base',id:copyId,stamp,title:'Rascunho <img>',description:'Revisar'},409);
    assert.match(stale,/Rascunho &lt;img&gt;/);
    assert.doesNotMatch(stale,/<img>/);
    await call({op:'move',id:copyId,stamp:pinned.stamp,target:randomUUID()},409);
    await call({op:'move',id:copyId,stamp:pinned.stamp,target:first,token:'outdated'},403);
    const body=await call({op:'base',view:'overview',id:copyId,stamp:pinned.stamp,title:'Corrigir inscrição revisada',description:'Descrição editada'});
    assert.match(body,/Alterações salvas/);
    assert.equal((await service.read(copyId)).revision,2);
    assert.match(await open(copyId,'audit'),/Nomes com dois espaços/);
    assert.doesNotMatch(await open(copyId),/Jornada ·|Equipe e revisão/);
    const old=await service.read(id);
    await call({op:'move',id,stamp:old.stamp,target:second});
    const actual=await service.read(id);
    assert.equal(actual.kanban.list,second);
    assert.equal(actual.revision,old.revision);
    assert.deepEqual(actual.business.links,old.business.links);
    assert.ok((await lab.listCards()).some(c=>c.id===id));
    assert.deepEqual(observe(),baseline);
  });
  await t.test('U08 · abertura progressiva e jornada sem vazamento entre perspectivas',async()=>{
    current=await open(id);
    assert.match(current,/Jornada · /);
    assert.match(current,/Cards relacionados e entrega/);
    assert.match(current,/Agentes de desenvolvimento/);
    assert.doesNotMatch(current,/name="specification"|name="risk"|undefined/);
    for(const [view,caption] of [['business','Salvar demanda'],['development','Especificação'],
      ['execution','Sem tentativa vigente'],['audit','Comparar versões']]){
      const detail=await open(id,view);
      assert.ok(detail.includes(caption));
      assert.match(detail,/<dt>Quadro<\/dt><dd>Em andamento/);
      assert.match(detail,/<dt>Refinamento<\/dt><dd>/);
      assert.match(detail,/<dt>Execução<\/dt><dd>/);
      assert.ok(detail.includes(id));
    }
    state.writable=false;
    const readonly=await open(id,'business');
    assert.match(readonly,/<fieldset disabled>/);
    await call({op:'move',id,target:lab.listId,stamp:field(readonly,'stamp')},403);
    state.writable=true;
    assert.deepEqual(observe(),baseline);
  });
  await t.test('U13 · foco, teclado, contraste, reflow e aviso de rascunho',async()=>{
    const sheet=css.parse(style);
    const media=[];
    sheet.walkAtRules('media',rule=>media.push(rule.params));
    assert.ok(media.some(rule=>rule.includes('40rem')));
    assert.ok(media.some(rule=>rule.includes('forced-colors')));
    assert.match(style,/auto-fit,minmax\(min\(100%,17rem\)/);
    assert.match(style,/:focus-visible/);
    const brightness=hex=>{
      const rgb=hex.match(/../g).map(c=>parseInt(c,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
      return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
    };
    for(const color of ['183440','125b50','375c65','104b53','802b13']){
      assert.ok(style.includes('#'+color));
      assert.ok((brightness('e6efed')+.05)/(brightness(color)+.05)>4.5);
    }
    assert.ok(1.05/(brightness('9b3b10')+.05)>=3);
    assert.match(current,/aria-current="page"/);
    assert.match(current,/role="status"/);
    assert.match(current,/beforeunload/);
    const doc=new EventTarget(),win=new EventTarget();
    const original=[globalThis.document,globalThis.window];
    try{
      globalThis.document=doc;
      globalThis.window=win;
      win.confirm=()=>false;
      let draft=false;
      doc.closest=()=>doc;
      doc.matches=()=>draft;
      doc.setAttribute=(key,value)=>{assert.equal(key,'aria-busy');assert.equal(value,'true');};
      protectDraft();
      assert.equal(win.dispatchEvent(new Event('beforeunload',{cancelable:true})),true);
      doc.dispatchEvent(new Event('input'));
      assert.equal(win.dispatchEvent(new Event('beforeunload',{cancelable:true})),false);
      const newPage=new Event('submit',{cancelable:true});
      Object.defineProperty(newPage,'target',{value:{}});
      assert.equal(doc.dispatchEvent(newPage),false);
      draft=true;
      assert.equal(doc.dispatchEvent(new Event('submit',{cancelable:true})),true);
      assert.equal(doc.dispatchEvent(new Event('submit',{cancelable:true})),false);
    }finally{
      if(original[0])globalThis.document=original[0];else delete globalThis.document;
      if(original[1])globalThis.window=original[1];else delete globalThis.window;
    }
    assert.match(current,/Mover para/);
    assert.doesNotMatch(current,/tabindex="[1-9]|ondrop|onmousedown=|<dialog|<iframe/);
    assert.match(current,/name="op" value="move"/);
    assert.equal((current.match(/<form /g)??[]).length,(current.match(/<\/form>/g)??[]).length);
  });
  await t.test('N22 · equipe por regra, prévia DSA com aceite humano e histórico sem alterar a demanda',async()=>{
    const before=await service.read(id);
    const filtered=await proposal({op:'browse',tag:'inexistente-xyz'});
    assert.match(filtered,/value="inexistente-xyz"/);
    assert.doesNotMatch(filtered,/class="card-heading"/);
    const proposalPage=await proposal({op:'automatic'});
    assert.match(proposalPage,/Proposta de equipe/);
    const approval={op:'confirm',mode:'auto',proof:field(proposalPage,'proof')};
    await call(approval,409,libraryPath);
    const bound=await proposal({...approval,confirm:'yes'});
    assert.match(bound,/Equipe confirmada/);
    const preview=await proposal({op:'design'});
    assert.match(preview,/Prévia do designer/);
    assert.match(preview,/Antes/);
    assert.match(preview,/foco/);
    const accept={op:'accept-design',proof:field(preview.slice(preview.indexOf('Prévia do designer')),'proof')};
    await call(accept,409,libraryPath);
    const accepted=await proposal({...accept,confirm:'yes'});
    assert.match(accepted,/Proposta aceita/);
    assert.match(accepted,/Proposta salva/);
    assert.match(accepted,/Tag /);
    assert.match(accepted,/Colaboradores em sequência/);
    assert.deepEqual((await service.read(id)).business,before.business);
    assert.equal((await service.read(id)).stamp,before.stamp);
    assert.deepEqual(observe(),baseline);
    assert.match(await open(id,'development'),/Principal/);
    state.deny.add(ids.C);
    await call({op:'browse'},403,libraryPath);
    assert.doesNotMatch(await open(id),/Jornada ·|revisão de design/);
    await call({op:'move',id:ids.C,target:lab.listId,stamp:before.stamp},403);
  });
});

test('U08 · entrega vinculada à composição vigente da jornada DEV',async t=>{
  const host=await releasePreview({mountCards:mountCardHost});
  t.after(host.close);
  const {lab,cardHost}=host;
  const {delivery,progress}=await cardHost.service.journey(lab.ids.C);
  const release=await lab.host.statusForCards();
  assert.equal(delivery.branch,release.branch);
  assert.equal(delivery.tag,release.tag);
  assert.equal(progress,4);
  assert.equal(delivery.published,false);
  const prior=await cardHost.service.read(lab.ids.C);
  await cardHost.service.edit(lab.ids.C,prior.stamp,'development',{risks:'Revisar permissões'});
  assert.equal((await cardHost.service.journey(lab.ids.C)).delivery,null);
});
