import {randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {featureLaboratory} from './feature-laboratory.mjs';

export const featurePath='/workspace/quadros/jornadas';
const escape=value=>String(value).replace(/[&<>"']/g,ch=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
})[ch]);
const states={draft:'Prévia',ready:'Aprovado',running:'Em andamento',verified:'Validado',pending:'Pendente',
  active:'Em execução',failed:'Falhou',incomplete:'Incompleto','needs-review':'Revisar contexto','stale-proof':'Revalidar evidências'};
const actions={approved:'Aprovação',dispatch:'Despacho',checkpoint:'Evidência',intervention:'Intervenção'};
const modes={human:'Revisão necessária',notice:'Informativo',refresh:'Atualizar referências',verify:'Verificação'};
const field=(name,value)=>'<input type="hidden" name="'+name+'" value="'+escape(value)+'">';
const choice=(name,id,caption)=>'<label><input required type="checkbox" name="'+name+'" value="'+escape(id)+'"> '+escape(caption)+'</label>';
const layout=(content,title='Jornadas',style='')=>`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${title} · Orbita</title><style>
body{font:1rem/1.5 system-ui;color:#183440;margin:0 auto;padding:2rem;max-width:60rem;background:#f7faf9}
h1,h2{line-height:1.2}label{display:block;margin:.6rem 0}button,input,select{font:inherit;padding:.45rem}
button{background:#125b50;color:white;padding:.6rem 1.2rem;border:0;border-radius:.4rem;cursor:pointer}
li{margin:.8rem 0}small,code{display:block;color:#43616b;overflow-wrap:anywhere}
fieldset{border:1px solid #acc5c1;border-radius:.5rem;background:white;margin:1rem 0;padding:1rem}
${style}</style><main><small>Orbita · Workspace DEV · Dados de demonstração</small><h1>${title==='Jornadas'?'Jornadas do quadro':title}</h1>${content}</main></html>`;

function selectionForm(cards,selected,token){
  const options=cards.map(card=>'<option value="'+card.id+'" '+(selected.primary===card.id?'selected':'')+'>'+escape(card.title)+'</option>');
  const choices=cards.map(card=>'<label><input type="checkbox" name="members" value="'+card.id+'" '+
    (selected.members.includes(card.id)?'checked':'')+'> '+escape(card.title)+' · r'+card.card_revision+'</label>');
  return '<form method="post">'+field('token',token)+'<fieldset><legend>Cards da jornada</legend>'+
    '<label>Funcionalidade <input name="feature" required value="'+escape(selected.feature)+'"></label>'+
    '<label>Card principal <select name="primary">'+options.join('')+'</select></label>'+
    choices.join('')+'</fieldset><button name="op" value="preview">Ver prévia</button></form>';
}

async function detail(service,view,token){
  const byId=new Map(view.cards.map(card=>[card.id,card]));
  const title=id=>escape(byId.get(id).title);
  const {feature,primary,members}=view.selection;
  const fields=field('token',token)+field('feature',feature)+field('primary',primary)+members.map(id=>field('members',id)).join('')+
    field('proposal',view.proposal)+field('expected',view.expected??'');
  const steps=view.order.map(id=>{
    const card=byId.get(id),run=view.runs[id];
    const outdated=run?.state==='verified'&&!view.recovered.includes(id);
    const status=outdated?'Evidência obsoleta':view.recovered.includes(id)?'Evidência válida':states[run?.state]??'A preparar';
    return '<li>'+title(id)+(id===primary?' · Principal':'')+' · r'+card.revision+' · '+status+
      '<small>'+escape(card.layer)+' · '+escape(card.scope.join(', '))+' · Critérios '+escape(card.criteria.map(row=>row.key+(row.required?' (obrigatório)':' (opcional)')).join(', '))+
      '</small>'+(run?.evr?'<code>EVR '+escape(run.evr)+'</code>':'')+'</li>';
  });
  const edges=view.links.map(link=>'<li>'+title(link.cardId)+' ← '+title(link.dependsOnCardId)+' · '+escape(link.kind)+'</li>');
  const requests=view.requests.map(item=>{
    const reason=[...item.fields,...item.propagation].join(', ');
    const sources=item.causes.map(row=>title(row.card)+' r'+row.revision).join(', ');
    return '<li>'+title(item.card)+' · '+modes[item.mode]+' · '+(item.previous??'inicial')+' → '+item.version+
      '<small>'+escape(reason)+' '+sources+'</small><code>'+escape(item.proof)+'</code>'+
      (item.mode==='human'?choice('approvals',item.id,'Aprovar a revisão deste Card'):'')+'</li>';
  });
  let content='<h2>'+escape(feature)+' · '+states[view.status]+'</h2><code>'+escape(view.goal??'Proposta')+' · v'+view.version+
    '</code><h3>Ordem de execução</h3><ol>'+steps.join('')+'</ol><h3>Dependências</h3><ul>'+edges.join('')+'</ul>';
  const active=view.order.find(id=>view.runs[id]?.state==='active');
  if(active&&!view.stable){
    content+='<p>Contexto alterado durante a execução. A intervenção exige prova de drenagem do executor.</p>';
  }else if(!view.stable||view.status==='stale-proof'){
    content+='<form method="post">'+fields+'<fieldset><legend>Impacto e decisões</legend><ul>'+requests.join('')+'</ul>'+
      choice('group','yes','Aprovar o agrupamento')+choice('scope','yes','Aprovar o escopo e os critérios')+
      '</fieldset>'+(active?'Execução em andamento.':'<button name="op" value="approve">Aprovar jornada</button>')+'</form>';
  }else if(view.status!=='verified'){
    content+='<form method="post">'+fields+'<button name="op" value="execute">'+
      (active?'Retomar execução':'Executar próxima etapa')+'</button></form>';
  }
  if(view.goal){
    const log=await service.history({feature,version:view.version});
    content+='<h3>Histórico da versão</h3><ol>'+log.receipts.map(item=>'<li>'+escape(actions[item.op]??item.op)+' · '+
      escape(states[item.state])+'<code>'+escape(item.hash)+'</code></li>').join('')+'</ol>';
  }
  return content;
}

// The ephemeral host binds a single authenticated reviewer to its own DEV database.
export async function featurePreview({mountRelease,mountAgents,mountAtlas,mountPortal,mountMonitor,mountCards}={}){
  const cleanup=[];
  const close=async()=>{for(const fn of cleanup.splice(0).reverse())await fn();};
  try{
    const lab=await featureLaboratory({after:fn=>cleanup.push(fn)});
    const {selection,service}=lab;
    const release=mountRelease?await mountRelease({after:fn=>cleanup.push(fn)},lab):null;
    const agents=mountAgents?await mountAgents(lab):null;
    const atlas=mountAtlas?await mountAtlas({after:fn=>cleanup.push(fn)},lab):null;
    const portal=mountPortal?await mountPortal({after:fn=>cleanup.push(fn)},lab,atlas):null;
    const monitor=mountMonitor?await mountMonitor({after:fn=>cleanup.push(fn)},lab,atlas):null;
    const cardHost=mountCards?await mountCards(lab,{agents}):null;
    const random=()=>randomBytes(32).toString('hex');
    const access=random(),token=random();
    let cookie;
    let origin;
    const server=createServer(async(req,res)=>{
      const nonce=cardHost&&req.url===cardHost.path?random():null;
      const reply=(code,html='')=>{
        res.writeHead(code,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
          'Content-Security-Policy':"default-src 'none'; "+(nonce?"script-src 'nonce-"+nonce+"'; ":"")+"style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"});
        res.end(html);
      };
      try{
        if(!origin||req.headers.host!==new URL(origin).host)return reply(403);
        if(!['GET','POST'].includes(req.method))return reply(405);
        if(!['/workspace',featurePath].includes(req.url)&&(!agents||req.url!==agents.path)&&(!atlas||req.url!==atlas.path)&&(!portal||req.url!==portal.path)&&(!monitor||req.url!==monitor.path)&&(!cardHost||req.url!==cardHost.path))return reply(404);
        const post=req.method==='POST';
        let body='';
        if(post){
          if(req.headers.origin!==origin||req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded')return reply(403);
          for await(const chunk of req){
            if(body.length+chunk.length>(nonce?225000:16000))return reply(413);
            body+=chunk;
          }
        }
        const form=new URLSearchParams(body);
        if(req.url==='/workspace'){
          if(!post)return reply(200,layout('<form method="post"><label>Código local <input type="password" name="code" required></label><button>Entrar</button></form>'));
          if(form.get('code')!==access)return reply(403);
          cookie='feature_dev='+random();
          res.writeHead(303,{Location:featurePath,'Set-Cookie':cookie+'; HttpOnly; SameSite=Strict; Path=/workspace'});
          res.end();
          return;
        }
        if(!cookie||req.headers.cookie!==cookie||post&&form.get('token')!==token)return reply(403);
        if(cardHost&&req.url===cardHost.path){
          const page=await cardHost.render({form,post,token,nonce});
          return reply(page.status??200,layout(page.content,'Cards',cardHost.style));
        }
        if(monitor&&req.url===monitor.path){
          const result=await monitor.render({form,post,token});
          if(result.stream){
            res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
              'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"});
            return res.end(JSON.stringify(result.stream));
          }
          if(result.download){
            res.writeHead(200,{'Content-Type':result.type+'; charset=utf-8','Cache-Control':'no-store',
              'X-Content-Type-Options':'nosniff','Content-Disposition':'attachment; filename="monitor.'+result.extension+'"'});
            return res.end(result.download);
          }
          return reply(200,result.page);
        }
        if(portal&&req.url===portal.path){
          const result=await portal.render({form,post,token});
          if(!result.download)return reply(200,result.page);
          res.writeHead(200,{'Content-Type':result.type+'; charset=utf-8','Cache-Control':'no-store',
            'X-Content-Type-Options':'nosniff','Content-Disposition':'attachment; filename="orbita.'+result.extension+'"'});
          return res.end(result.download);
        }
        if(atlas&&req.url===atlas.path){
          return reply(200,await atlas.render({form,post,token}));
        }
        if(agents&&req.url===agents.path){
          if(!selection.members.every(card=>lab.host.authorize({operation:'read-card',context:{card}})))return reply(403);
          const page=await agents.render({form,post,token});
          return reply(200,layout(page));
        }
        const cards=await lab.listCards();
        let input=selection,details='';
        if(post){
          input={feature:form.get('feature'),primary:form.get('primary'),members:form.getAll('members')};
          const op=form.get('op');
          if(!['preview','approve','execute'].includes(op))return reply(400);
          let plan=await service.preview(input);
          if(op!=='preview'){
            if((plan.expected??'')!==form.get('expected')||plan.proposal!==form.get('proposal'))return reply(409);
            if(op==='approve')await service.approve({...input,expected:plan.expected,proposal:plan.proposal,
              approvals:form.getAll('approvals'),group:form.get('group')==='yes',scopeAccepted:form.get('scope')==='yes'});
            else{
              if(!plan.stable||plan.status==='stale-proof')return reply(409);
              const card=plan.order.find(id=>plan.runs[id].state!=='verified');
              await service.execute({feature:input.feature,version:plan.version,expected:plan.expected,card,
                resume:plan.runs[card]?.executionId});
            }
            plan=await service.preview(input);
          }
          details=await detail(service,plan,token);
          if(release&&plan.goal&&plan.goal===release.goal&&plan.version===release.version){
            const current=await release.status();
            const parts=current.commits.map(item=>'<li>'+escape(item.repository)+'<code>'+escape(item.base)+
              ' → '+escape(item.commit)+'</code></li>');
            details+='<section><h2>Entrega da jornada</h2><small>Branch DEV</small><code>'+escape(current.branch)+
              '</code><ol>'+parts.join('')+'</ol><small>Versão candidata</small><code>'+escape(current.tag)+
              '</code><small>Manifesto integrado</small><code>'+escape(current.candidate)+'</code><p>Promoção · '+
              escape(current.promotion==='simulated'?'Simulada em DEV':current.promotion==='blocked'?'Bloqueada':
                'Aguardando homologação')+'</p></section>';
          }
        }
        const link=(cardHost?'<a href="'+cardHost.path+'">Cards</a>':'')+(monitor?'<a href="'+monitor.path+'">Execuções</a>':'')+(portal?'<a href="'+portal.path+'">Conhecimento</a>':'')+(atlas?'<a href="'+atlas.path+'">Atlas do projeto</a>':'')+(agents?await agents.chips(input):'');
        return reply(200,layout(link+selectionForm(cards,input,token)+details));
      }catch(error){
        if(/forbidden|inaccessible|unauthorized/.test(error.message))return reply(403);
        const reason=/^[a-z-]{3,60}$/.test(error.message)?error.message:'operation-failed';
        reply(409,layout('<p role="alert">Revise a seleção e atualize a prévia. '+escape(reason)+'</p><a href="'+featurePath+'">Voltar ao quadro</a>'));
      }
    });
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    cleanup.push(()=>new Promise(resolve=>server.close(resolve)));
    origin='http://127.0.0.1:'+server.address().port;
    return {origin,access,lab,close,agents,atlas,portal,monitor,cardHost};
  }catch(error){await close();throw error;}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const demo=await featurePreview();
  console.log('Workspace DEV · '+demo.origin+'/workspace');
  console.log('Código local para esta sessão · '+demo.access);
  process.once('SIGINT',demo.close);
  process.once('SIGTERM',demo.close);
}
