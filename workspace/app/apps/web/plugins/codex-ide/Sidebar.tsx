'use client';

import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Activity,ArrowUp,Maximize2,Minimize2,Terminal,X} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {api,getToken,send} from '@/lib/api';
import {usePluginAvailability} from '@/lib/plugin-availability';
import {ActivityFeed} from './ActivityFeed';
import './sidebar.css';

type ReconciliationTarget={id:string;name:string;boardId:string;boardTitle:string};
type ReconciliationResult={environment:{id:string;name:string};boardId:string;boardTitle:string;summary:string;truncated:boolean;context?:{algorithm:string;candidateCount:number;indexedCount:number;expanded:boolean;reviewed:boolean;manifestHash:string};cards:Array<{id:string;title:string;state:'changed'|'created'|'reconciled'|'archived'|'kept'|'failed';reason:string;href:string;version?:{from:number|null;to:number|null};excerpt?:{before:string|null;after:string|null}}>};
type ReconciliationMemory=Array<{role:'user';text:string}|{role:'assistant';summary:string;cards:Array<{id:string;title:string;state:string;version?:{from:number|null;to:number|null}}>} >;
type Message={id:string;role:'user'|'assistant';text:string;environmentId:string;result?:ReconciliationResult};

export function CodexIdeSidebar(){
  const availability=usePluginAvailability();
  const allowed=availability.enabled('codex-ide','codex.ide.read');
  const write=availability.enabled('codex-ide','codex.ide.write');
  const [open,setOpen]=useState(false),[wide,setWide]=useState(false);
  const [view,setView]=useState<'activity'|'codex'>('activity');
  const [targets,setTargets]=useState<ReconciliationTarget[]>([]),[environment,setEnvironment]=useState('');
  const [messages,setMessages]=useState<Message[]>([]),[text,setText]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState('');

  useEffect(()=>{
    if(!open||!allowed||view!=='codex')return;
    let mounted=true;
    void api<{environments:ReconciliationTarget[]}>('/codex-ide/catalog')
      .then(catalog=>{if(mounted){setTargets(catalog.environments);setEnvironment(current=>catalog.environments.some(item=>item.id===current)?current:catalog.environments[0]?.id||'');}})
      .catch((failure:Error)=>{if(mounted)setError(failure.message);});
    return ()=>{mounted=false;};
  },[allowed,open,view]);
  const submit=async()=>{
    const prompt=text.trim();if(!prompt||busy||!write||!environment)return;
    const history:ReconciliationMemory=messages.filter(message=>message.environmentId===environment).slice(-8).flatMap<ReconciliationMemory[number]>(message=>message.role==='user'?[{role:'user',text:message.text.slice(0,1200)}]:message.result?[{role:'assistant',summary:message.result.summary.slice(0,800),cards:message.result.cards.slice(0,8).map(card=>({id:card.id,title:card.title,state:card.state,...(card.version?{version:card.version}:{})}))}]:[]);
    const messageId=crypto.randomUUID();
    setMessages(items=>[...items,{id:messageId,role:'user',text:prompt,environmentId:environment}]);
    setBusy(true);setError('');setText('');
    try{
      const result=await send<ReconciliationResult>('/codex-ide/reconcile-cards','POST',{environmentId:environment,prompt,history});
      setMessages(items=>[...items,{id:crypto.randomUUID(),role:'assistant',text:result.summary,result,environmentId:environment}]);
    }catch(failure){setError((failure as Error).message);}
    finally{setBusy(false);}
  };
  if(!allowed||!getToken())return null;

  return createPortal(<div className="codex-ide-root">
    {!open?<button className="ci-ear" onClick={()=>setOpen(true)} aria-label="Abrir atividade de IA"><Terminal size={18}/><span>IA</span></button>:
    <aside className={`ci-panel ${wide?'ci-wide':''}`} aria-label="Assistente e atividade de IA">
      <header className="ci-header">
        <button className="ci-icon" aria-label="Atividade" onClick={()=>{setError('');setView('activity');}}><Activity size={18}/></button>
        <button className="ci-icon" aria-label="Reconciliar demandas com Codex" onClick={()=>{setError('');setView('codex');}}><Terminal size={18}/></button>
        <strong>{view==='codex'?'Contexto das demandas':'Atividade de IA'}</strong>
        <button className="ci-icon" aria-label={wide?'Reduzir painel':'Ampliar painel'} onClick={()=>setWide(!wide)}>{wide?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
        <button className="ci-icon" aria-label="Fechar" onClick={()=>setOpen(false)}><X size={18}/></button>
      </header>
      {view==='codex'&&<div className="ci-context">
        <label className="ci-target-label" htmlFor="codex-context-environment">Ambiente e quadro</label>
        <select id="codex-context-environment" aria-label="Ambiente das demandas" disabled={busy} value={environment} onChange={event=>setEnvironment(event.target.value)}>
          <option value="">{targets.length?'Selecione um ambiente':'Nenhum quadro disponível'}</option>
          {targets.map(item=><option key={item.id} value={item.id}>{item.name} · {item.boardTitle}</option>)}
        </select>
        <button className="ci-icon" aria-label="Nova conversa de contexto" disabled={busy} onClick={()=>{setMessages([]);setError('');setText('');}}><span aria-hidden>↻</span></button>
      </div>}
      <div className="ci-conversation" aria-live="polite">
        {view==='activity'?<ActivityFeed/>:<>
          {error&&<p className="ci-activity-error" role="alert">{error}</p>}
          {messages.map(message=><div key={message.id} className={message.role==='user'?'ci-user':'ci-markdown'}>
            {message.role==='user'?<p>{message.text}</p>:<>
              <ReactMarkdown remarkPlugins={[remarkGfm]} allowedElements={['p','em','strong','ul','ol','li','h2','h3','hr']} unwrapDisallowed>{message.text}</ReactMarkdown>
              {message.result&&<div className="ci-card-balloons" aria-label="Cards reconciliados">
                <p className="ci-result-board">{message.result.environment.name} · {message.result.boardTitle}</p>
                {message.result.context&&<p className="ci-result-board">Contexto: {message.result.context.candidateCount} cards · {message.result.context.reviewed?'revisão automática aprovada':'revisão por risco não acionada'} · manifesto {message.result.context.manifestHash.slice(0,12)}</p>}
                {message.result.truncated&&<p className="ci-result-warning">A análise considerou os 40 cards mais relevantes. Revise o quadro para identificar outras demandas relacionadas.</p>}
                {message.result.cards.map(card=><a key={`${message.id}-${card.id}`} href={card.href} className={`ci-card-balloon ci-card-${card.state}`}>
                  <span className="ci-card-balloon-title">{card.title}</span><span className="ci-card-balloon-state">{card.state==='changed'?'Alterado':card.state==='created'?'Novo card':card.state==='reconciled'?'Reconciliado':card.state==='archived'?'Excluído · arquivado':card.state==='kept'?'Mantido':'Revisar'}</span>
                  {card.version&&<span className="ci-card-balloon-version">{card.version.from===null?'Novo':`v${card.version.from}`} → {card.version.to===null?'—':`v${card.version.to}`}</span>}
                  {(card.excerpt?.before||card.excerpt?.after)&&<span className="ci-card-balloon-excerpt">{card.excerpt.before&&<><b>Antes:</b> {card.excerpt.before}</>}{card.excerpt.before&&card.excerpt.after?' · ':null}{card.excerpt.after&&<><b>Depois:</b> {card.excerpt.after}</>}</span>}
                  <span className="ci-card-balloon-reason">{card.reason}</span>
                </a>)}
              </div>}
            </>}
          </div>)}
          {busy&&<p role="status">Analisando o quadro e reconciliando as demandas…</p>}
        </>}
      </div>
      {view==='codex'&&write&&<form className="ci-composer" onSubmit={event=>{event.preventDefault();void submit();}}>
        <textarea aria-label="Contexto para reconciliar nas demandas" placeholder="Descreva a mudança de contexto que deve refletir nos cards" value={text} maxLength={20_000} onChange={event=>setText(event.target.value)}/>
        <button className="ci-icon" type="submit" disabled={busy||!text.trim()||!environment} aria-label="Reconciliar demandas"><ArrowUp size={18}/></button>
      </form>}
    </aside>}
  </div>,document.body);
}
