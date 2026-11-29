'use client';

import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Activity,ArrowUp,Maximize2,Minimize2,Plus,Square,Terminal,X} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {api,getToken,send} from '@/lib/api';
import {usePluginAvailability} from '@/lib/plugin-availability';
import type {Session,Snapshot} from './types';
import {ActivityFeed} from './ActivityFeed';
import './sidebar.css';

export function CodexIdeSidebar(){
  const availability=usePluginAvailability();
  const allowed=availability.enabled('codex-ide','codex.ide.read');
  const write=availability.enabled('codex-ide','codex.ide.write');
  const [open,setOpen]=useState(false),[wide,setWide]=useState(false);
  const [view,setView]=useState<'activity'|'codex'>('activity');
  const [sessions,setSessions]=useState<Session[]>([]),[session,setSession]=useState<Session|null>(null);
  const [projects,setProjects]=useState<Array<{id:string;name:string}>>([]),[project,setProject]=useState('');
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[text,setText]=useState('');
  const [busy,setBusy]=useState(false),[sending,setSending]=useState(false),[error,setError]=useState('');

  useEffect(()=>{
    if(!open||!allowed||view!=='codex')return;
    let mounted=true;
    void Promise.all([api<{projects:Array<{id:string;name:string}>}>('/codex-ide/catalog'),api<Session[]>('/codex-ide/sessions')])
      .then(([catalog,all])=>{if(mounted){setProjects(catalog.projects);setSessions(all);setProject(current=>current||catalog.projects[0]?.id||'');}})
      .catch((failure:Error)=>{if(mounted)setError(failure.message);});
    return ()=>{mounted=false;};
  },[allowed,open,view]);

  useEffect(()=>{
    if(!allowed||!open||view!=='codex'||!session||sending)return;
    let mounted=true,inFlight=false;
    const refresh=async()=>{
      if(inFlight)return;
      inFlight=true;
      try{
        const result=await api<Snapshot>(`/codex-ide/sessions/${session.id}`);
        if(mounted)setSnapshot(result);
      }catch(failure){if(mounted)setError((failure as Error).message);}
      finally{inFlight=false;}
    };
    void refresh();
    const timer=window.setInterval(()=>void refresh(),1500);
    return ()=>{mounted=false;window.clearInterval(timer);};
  },[allowed,open,view,session,sending]);

  const active=Boolean(snapshot?.activeTurnId);
  const submit=async()=>{
    if(!text.trim()||busy||active||!write||(!session&&!project))return;
    setBusy(true);setSending(true);setError('');
    try{
      let target=session;
      if(!target){
        target=await send<Session>('/codex-ide/sessions','POST',{projectId:project});
        setSessions(items=>[target!,...items]);setSession(target);
      }
      await send(`/codex-ide/sessions/${target.id}/turn`,'POST',{text});
      setText('');
    }catch(failure){setError((failure as Error).message);}
    finally{setBusy(false);setSending(false);}
  };
  const interrupt=async()=>{
    if(!session||busy)return;
    setBusy(true);setError('');
    try{await send(`/codex-ide/sessions/${session.id}/action`,'POST',{action:'interrupt'});}
    catch(failure){setError((failure as Error).message);}
    finally{setBusy(false);}
  };
  if(!allowed||!getToken())return null;

  return createPortal(<div className="codex-ide-root">
    {!open?<button className="ci-ear" onClick={()=>setOpen(true)} aria-label="Abrir atividade de IA"><Terminal size={18}/><span>IA</span></button>:
    <aside className={`ci-panel ${wide?'ci-wide':''}`} aria-label="Assistente e atividade de IA">
      <header className="ci-header">
        <button className="ci-icon" aria-label="Atividade" onClick={()=>{setError('');setView('activity');}}><Activity size={18}/></button>
        <button className="ci-icon" aria-label="Planejamento no Forge" onClick={()=>{setError('');setView('codex');}}><Terminal size={18}/></button>
        <strong>{view==='codex'?'Planejamento no Forge':'Atividade de IA'}</strong>
        <button className="ci-icon" aria-label={wide?'Reduzir painel':'Ampliar painel'} onClick={()=>setWide(!wide)}>{wide?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
        <button className="ci-icon" aria-label="Fechar" onClick={()=>setOpen(false)}><X size={18}/></button>
      </header>
      {view==='codex'&&<div className="ci-context">
        <select aria-label="Projeto do Codex" disabled={Boolean(session)||busy} value={session?.projectId||project} onChange={event=>setProject(event.target.value)}>
          <option value="">Selecione um projeto</option>
          {projects.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select aria-label="Conversa do Forge" disabled={busy} value={session?.id||''} onChange={event=>{
          setSession(sessions.find(item=>item.id===event.target.value)||null);setSnapshot(null);setError('');
        }}>
          <option value="">Nova conversa</option>
          {sessions.map(item=><option key={item.id} value={item.id}>{item.title} · {new Date(item.createdAt).toLocaleString('pt-BR')}</option>)}
        </select>
        {write&&<button className="ci-icon" disabled={busy} aria-label="Nova conversa" onClick={()=>{setSession(null);setSnapshot(null);setError('');}}><Plus size={16}/></button>}
      </div>}
      <div className="ci-conversation" aria-live="polite">
        {view==='activity'?<ActivityFeed/>:<>
          {error&&<p className="ci-activity-error" role="alert">{error}</p>}
          {snapshot?.thread.turns.map(turn=><div key={turn.id}>
            {turn.items.map(item=>item.type==='userMessage'
              ? <div key={item.id} className="ci-user">{item.content?.map((part,index)=><span key={index}>{part.text}</span>)}</div>
              : <div key={item.id} className="ci-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]} allowedElements={['p','em','strong','pre','code','ul','ol','li','blockquote','h2','h3','hr','table','thead','tbody','tr','th','td']} unwrapDisallowed>{item.text||''}</ReactMarkdown></div>)}
            {turn.status==='failed'&&<p role="status">A solicitação de planejamento falhou.</p>}
          </div>)}
          {snapshot?.partials?.map(item=><p key={item.id}>{item.text}</p>)}
          {active&&<p role="status">Planejando…</p>}
        </>}
      </div>
      {view==='codex'&&write&&<form className="ci-composer" onSubmit={event=>{event.preventDefault();void submit();}}>
        <textarea aria-label="Solicitação de planejamento" placeholder="Descreva o que deseja planejar" value={text} maxLength={40_000} onChange={event=>setText(event.target.value)}/>
        {active?<button className="ci-icon" type="button" disabled={busy} aria-label="Interromper" onClick={()=>void interrupt()}><Square size={16}/></button>:
          <button className="ci-icon" type="submit" disabled={busy||!text.trim()||(!session&&!project)} aria-label="Enviar"><ArrowUp size={18}/></button>}
      </form>}
    </aside>}
  </div>,document.body);
}
