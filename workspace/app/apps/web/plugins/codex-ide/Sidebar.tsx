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

type ReconciliationTarget={id:string;name:string;boardId:string;boardTitle:string;planningAvailable:boolean;projectName?:string};
type PlanningSession={id:string;projectId:string;title:string;createdAt:string;environmentId:string;boardId:string};
type PlanningRead={thread:{id:string;turns:Array<{id:string;status:string;items:Array<{id:string;type:string;text?:string;content?:Array<{text?:string}>}>}>};activeTurnId:string|null;partials:Array<{id:string;text:string}>};
type ReconciliationResult={environment:{id:string;name:string};boardId:string;boardTitle:string;summary:string;truncated:boolean;reconciliationStatus?:'applying'|'completed'|'partial'|'failed';reconciliationId?:string;context?:{algorithm:string;candidateCount:number;indexedCount:number;expanded:boolean;reviewed:boolean;manifestHash:string};cards:Array<{id:string;title:string;state:'changed'|'created'|'reconciled'|'archived'|'kept'|'failed';reason:string;href:string;version?:{from:number|null;to:number|null};excerpt?:{before:string|null;after:string|null}}>};
type ReconciliationMemory=Array<{role:'user';text:string}|{role:'assistant';summary:string;cards:Array<{id:string;title:string;state:string;version?:{from:number|null;to:number|null}}>} >;
type ConsoleExecution={status:'preparing'|'choose'|'queued'|'running'|'success'|'failed'|'blocked';candidates?:Array<{id:string;title:string}>;cardId?:string;runId?:string;detail?:string;logsCursor?:string;logs?:Array<{stage:string;message:string;created_at?:string}>};
type Message={id:string;role:'user'|'assistant';text:string;environmentId:string;result?:ReconciliationResult;execute?:boolean;execution?:ConsoleExecution};

export function CodexIdeSidebar(){
  const availability=usePluginAvailability();
  const allowed=availability.enabled('codex-ide','codex.ide.read');
  const write=availability.enabled('codex-ide','codex.ide.write');
  const [open,setOpen]=useState(false),[wide,setWide]=useState(false);
  const [view,setView]=useState<'activity'|'codex'|'planning'>('activity');
  const [targets,setTargets]=useState<ReconciliationTarget[]>([]),[environment,setEnvironment]=useState('');
  const [messages,setMessages]=useState<Message[]>([]),[text,setText]=useState('');
  const [planningSessions,setPlanningSessions]=useState<PlanningSession[]>([]),[planningSession,setPlanningSession]=useState(''),[planningRefresh,setPlanningRefresh]=useState(0);
  const [planningRead,setPlanningRead]=useState<PlanningRead|null>(null),[planningText,setPlanningText]=useState(''),[planningBusy,setPlanningBusy]=useState(false);
  const [executeAfterReconcile,setExecuteAfterReconcile]=useState(false),[executionTargets,setExecutionTargets]=useState<Record<string,string>>({});
  const [busy,setBusy]=useState(false),[error,setError]=useState('');

  const updateExecution=(messageId:string,execution:ConsoleExecution)=>setMessages(items=>items.map(message=>message.id===messageId?{...message,execution}:message));
  const startExecution=async(messageId:string,cardId:string)=>{
    try{
      const message=messages.find(item=>item.id===messageId);
      const stableRequestId=message?.result?.reconciliationId||messageId;
      const queued=await send<{id:string;status:string}>(`/cards/${cardId}/runs`,'POST',{request_key:`codex-console:${stableRequestId}:${cardId}`});
      let logCursor='0';const logs:Array<{stage:string;message:string;created_at?:string}>=[];
      updateExecution(messageId,{status:queued.status==='success'?'success':'queued',cardId,runId:queued.id,logs,logsCursor:logCursor});
      for(let attempt=0;attempt<600;attempt++){
        await new Promise(resolve=>window.setTimeout(resolve,1500));
        const detail=await api<{status:string;stage:string;error?:string|null;logs:Array<{stage:string;message:string;created_at?:string}>;logsCursor?:string;logsHasMore?:boolean}>(`/execution/runs/${queued.id}?after=${encodeURIComponent(logCursor)}`);
        logs.push(...(detail.logs||[]));logCursor=detail.logsCursor||logCursor;
        const status=detail.status==='success'?'success':detail.status==='failed'||detail.status==='cancelled'?'failed':detail.status==='running'?'running':'queued';
        updateExecution(messageId,{status,cardId,runId:queued.id,detail:detail.error||undefined,logs:[...logs],logsCursor:logCursor});
        if((status==='success'||status==='failed')&&!detail.logsHasMore)return;
      }
      updateExecution(messageId,{status:'failed',cardId,runId:queued.id,logs:[...logs],logsCursor:logCursor,detail:'A execução continua ativa após 15 minutos; consulte a atividade do cartão.'});
    }catch(failure){updateExecution(messageId,{status:'failed',cardId,detail:(failure as Error).message});}
  };
  const prepareDirectExecution=async(messageId:string,result:ReconciliationResult)=>{
    updateExecution(messageId,{status:'preparing'});
    const changed=result.cards.filter(card=>['changed','created','reconciled'].includes(card.state));
    const eligible:Array<{id:string;title:string}>=[];
    const blocked:string[]=[];
    for(const card of changed.slice(0,30)){
      try{
        const [type,settings]=await Promise.all([
          api<{currentTypeId:string|null}>(`/cards/${card.id}/type`),
          api<{execution:{enabled:boolean}}>(`/cards/${card.id}/execution`),
        ]);
        if(type.currentTypeId!=='software-development'){blocked.push(`${card.title}: cartão não classificado como desenvolvimento`);continue;}
        if(!settings.execution.enabled){blocked.push(`${card.title}: execução não habilitada no cartão`);continue;}
        eligible.push({id:card.id,title:card.title});
      }catch(failure){blocked.push(`${card.title}: ${(failure as Error).message}`);}
    }
    if(eligible.length===1){await startExecution(messageId,eligible[0]!.id);return;}
    if(eligible.length>1){setExecutionTargets(current=>({...current,[messageId]:eligible[0]!.id}));updateExecution(messageId,{status:'choose',candidates:eligible,detail:'Mais de um cartão executável foi alterado. Escolha qual representa a demanda principal.'});return;}
    updateExecution(messageId,{status:'blocked',detail:blocked[0]||'A reconciliação não produziu um cartão de desenvolvimento executável.'});
  };

  useEffect(()=>{
    if(!open||!allowed||(view!=='codex'&&view!=='planning'))return;
    let mounted=true;
    void api<{environments:ReconciliationTarget[]}>('/codex-ide/catalog')
      .then(catalog=>{if(mounted){setTargets(catalog.environments);setEnvironment(current=>catalog.environments.some(item=>item.id===current)?current:catalog.environments[0]?.id||'');}})
      .catch((failure:Error)=>{if(mounted)setError(failure.message);});
    return ()=>{mounted=false;};
  },[allowed,open,view]);
  useEffect(()=>{
    if(!open||!allowed||view!=='planning'||!environment)return;
    let mounted=true;
    void api<PlanningSession[]>(`/codex-ide/sessions?environmentId=${encodeURIComponent(environment)}`)
      .then(sessions=>{if(mounted){setPlanningSessions(sessions);setPlanningSession(sessions[0]?.id||'');}})
      .catch((failure:Error)=>{if(mounted){setPlanningSessions([]);setError(failure.message);}});
    return()=>{mounted=false;};
  },[allowed,open,view,environment]);
  useEffect(()=>{
    if(!open||!allowed||view!=='planning'||!planningSession)return;
    let mounted=true;
    let timer:number|undefined;
    const refresh=async()=>{
      try{const result=await api<PlanningRead>(`/codex-ide/sessions/${encodeURIComponent(planningSession)}`);if(!mounted)return;setPlanningRead(result);if(result.activeTurnId)timer=window.setTimeout(()=>void refresh(),1500);}
      catch(failure){if(mounted)setError((failure as Error).message);}
    };
    void refresh();
    return()=>{mounted=false;if(timer!==undefined)window.clearTimeout(timer);};
  },[allowed,open,view,planningSession,planningRefresh]);
  const createPlanningSession=async()=>{
    if(!environment||planningBusy)return;
    setPlanningBusy(true);setError('');
    try{
      const session=await send<PlanningSession>('/codex-ide/sessions','POST',{environmentId:environment});
      setPlanningSessions(current=>[session,...current]);setPlanningSession(session.id);setPlanningRead(null);
    }catch(failure){setError((failure as Error).message);}
    finally{setPlanningBusy(false);}
  };
  const sendPlanningTurn=async()=>{
    const prompt=planningText.trim();if(!prompt||!planningSession||planningBusy)return;
    setPlanningText('');setPlanningBusy(true);setError('');
    try{
      await send(`/codex-ide/sessions/${encodeURIComponent(planningSession)}/turn`,'POST',{text:prompt});
      setPlanningRefresh(current=>current+1);
    }catch(failure){setError((failure as Error).message);}
    finally{setPlanningBusy(false);}
  };
  const interruptPlanningTurn=async()=>{
    if(!planningSession||planningBusy)return;
    setPlanningBusy(true);
    try{await send(`/codex-ide/sessions/${encodeURIComponent(planningSession)}/action`,'POST',{action:'interrupt'});setPlanningRefresh(current=>current+1);}
    catch(failure){setError((failure as Error).message);}
    finally{setPlanningBusy(false);}
  };
  useEffect(()=>{
    if(!open||!allowed||view!=='codex'||!environment)return;
    let mounted=true;
    void api<{reconciliations:Array<ReconciliationResult&{id:string;requestKey:string;prompt:string|null;executeRequested:boolean;status:'applying'|'completed'|'partial'|'failed';updatedAt:string}>}>(`/codex-ide/reconciliations?environmentId=${encodeURIComponent(environment)}`)
      .then(({reconciliations})=>{if(mounted)setMessages(current=>{
        const live=current.filter(message=>message.environmentId===environment&&message.role==='user');
        const restored:Message[]=reconciliations.flatMap(item=>[
          ...(item.prompt?[{id:item.requestKey,role:'user' as const,text:item.prompt,environmentId:environment,execute:item.executeRequested}]:[]),
          {id:item.id,role:'assistant' as const,text:item.summary,environmentId:environment,execute:item.executeRequested,result:{...item,reconciliationStatus:item.status,reconciliationId:item.id}},
        ]);
        const liveAssistant=current.filter(message=>message.environmentId===environment&&message.role==='assistant'&&message.execution);
        return [...live,...restored.filter(item=>!current.some(message=>message.id===item.id)),...liveAssistant].slice(-80);
      });})
      .catch((failure:Error)=>{if(mounted)setError(failure.message);});
    return()=>{mounted=false};
  },[allowed,open,view,environment]);
  const submit=async()=>{
    const prompt=text.trim(),execute=executeAfterReconcile;if(!prompt||busy||!write||!environment)return;
    const history:ReconciliationMemory=messages.filter(message=>message.environmentId===environment).slice(-8).flatMap<ReconciliationMemory[number]>(message=>message.role==='user'?[{role:'user',text:message.text.slice(0,1200)}]:message.result?[{role:'assistant',summary:message.result.summary.slice(0,800),cards:message.result.cards.slice(0,8).map(card=>({id:card.id,title:card.title,state:card.state,...(card.version?{version:card.version}:{})}))}]:[]);
    const messageId=crypto.randomUUID();
    setMessages(items=>[...items,{id:messageId,role:'user',text:prompt,environmentId:environment,execute}]);
    setBusy(true);setError('');setText('');
    try{
      const result=await send<ReconciliationResult>('/codex-ide/reconcile-cards','POST',{environmentId:environment,prompt,history,requestKey:messageId,execute});
      const responseId=crypto.randomUUID();
      setMessages(items=>[...items,{id:responseId,role:'assistant',text:result.summary,result,environmentId:environment,execute}]);
      if(execute&&result.reconciliationStatus==='completed')void prepareDirectExecution(responseId,result);
      else if(execute)updateExecution(responseId,{status:'blocked',detail:'A reconciliação não foi concluída por inteiro. Revise os cartões antes de executar qualquer demanda.'});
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
        <button className="ci-icon" aria-label="Conversar com Codex no Forge" onClick={()=>{setError('');setView('planning');}}><span aria-hidden>◌</span></button>
        <strong>{view==='codex'?'Contexto das demandas':view==='planning'?'Conversa Codex no Forge':'Atividade de IA'}</strong>
        <button className="ci-icon" aria-label={wide?'Reduzir painel':'Ampliar painel'} onClick={()=>setWide(!wide)}>{wide?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
        <button className="ci-icon" aria-label="Fechar" onClick={()=>setOpen(false)}><X size={18}/></button>
      </header>
      {(view==='codex'||view==='planning')&&<div className="ci-context">
        <label className="ci-target-label" htmlFor="codex-context-environment">Ambiente e quadro</label>
        <select id="codex-context-environment" aria-label="Ambiente das demandas" disabled={busy||planningBusy} value={environment} onChange={event=>{setPlanningRead(null);setPlanningSession('');setEnvironment(event.target.value);}}>
          <option value="">{targets.length?'Selecione um ambiente':'Nenhum quadro disponível'}</option>
          {targets.map(item=><option key={item.id} value={item.id}>{item.name} · {item.boardTitle}{view==='planning'&&!item.planningAvailable?' · projeto de IA não configurado':''}</option>)}
        </select>
        {view==='codex'?<button className="ci-icon" aria-label="Limpar conversa de contexto" disabled={busy} onClick={()=>{setMessages([]);setError('');setText('');}}><span aria-hidden>↻</span></button>:<>
          <select aria-label="Conversa de planejamento" value={planningSession} disabled={planningBusy||planningSessions.length===0} onChange={event=>setPlanningSession(event.target.value)}>
            {planningSessions.length===0?<option value="">Nenhuma conversa</option>:planningSessions.map(item=><option key={item.id} value={item.id}>{item.title} · {new Date(item.createdAt).toLocaleString('pt-BR')}</option>)}
          </select>
          <button className="ci-icon" aria-label="Nova conversa de planejamento" disabled={planningBusy||Boolean(planningRead?.activeTurnId)||!targets.find(item=>item.id===environment)?.planningAvailable} onClick={()=>void createPlanningSession()}><span aria-hidden>＋</span></button>
        </>}
      </div>}
      <div className="ci-conversation" aria-live="polite">
        {view==='activity'?<ActivityFeed/>:view==='planning'?<>
          {error&&<p className="ci-activity-error" role="alert">{error}</p>}
          {!planningSession&&<div className="ci-welcome"><Terminal size={28}/><h2>Conversa de planejamento</h2><p>As mensagens são encaminhadas ao Forge. O projeto selecionado precisa estar associado ao quadro do ambiente.</p><button type="button" disabled={!targets.find(item=>item.id===environment)?.planningAvailable||planningBusy} onClick={()=>void createPlanningSession()}>Iniciar conversa</button></div>}
          {planningRead?.thread.turns.map(turn=><section className="ci-turn" key={turn.id}>{turn.items.map(item=>{
            const content=item.text||item.content?.map(part=>part.text||'').join('')||'';
            if(!content)return null;
            return <div key={item.id} className={item.type==='userMessage'?'ci-user':'ci-markdown'}><ReactMarkdown remarkPlugins={[remarkGfm]} allowedElements={['p','em','strong','ul','ol','li','h2','h3','hr','code','pre']} unwrapDisallowed>{content}</ReactMarkdown></div>;
          })}</section>)}
          {planningRead?.partials.map(part=><div className="ci-markdown" key={part.id}><ReactMarkdown remarkPlugins={[remarkGfm]} allowedElements={['p','em','strong','ul','ol','li','h2','h3','hr','code','pre']} unwrapDisallowed>{part.text}</ReactMarkdown></div>)}
          {(planningBusy||planningRead?.activeTurnId)&&<p className="ci-working" role="status"><span/>{planningBusy?'Enviando ao Forge…':'Acompanhando o turno no Forge…'}</p>}
        </>:<>
          {error&&<p className="ci-activity-error" role="alert">{error}</p>}
          {messages.map(message=><div key={message.id} className={message.role==='user'?'ci-user':'ci-markdown'}>
            {message.role==='user'?<p>{message.text}</p>:<>
              <ReactMarkdown remarkPlugins={[remarkGfm]} allowedElements={['p','em','strong','ul','ol','li','h2','h3','hr']} unwrapDisallowed>{message.text}</ReactMarkdown>
              {message.result&&<div className="ci-card-balloons" aria-label="Cards reconciliados">
                <p className="ci-result-board">{message.result.environment.name} · {message.result.boardTitle}</p>
                {message.result.reconciliationStatus&&message.result.reconciliationStatus!=='completed'&&<p className="ci-result-warning">Reconciliação {message.result.reconciliationStatus==='partial'?'parcial':message.result.reconciliationStatus==='applying'?'interrompida ou ainda em andamento':'não concluída'}. A execução de código está bloqueada até a revisão manual.</p>}
                {message.result.context&&<p className="ci-result-board">Contexto: {message.result.context.candidateCount} cards · {message.result.context.reviewed?'revisão automática aprovada':'revisão por risco não acionada'} · manifesto {message.result.context.manifestHash.slice(0,12)}</p>}
                {message.result.truncated&&<p className="ci-result-warning">A análise considerou os 40 cards mais relevantes. Revise o quadro para identificar outras demandas relacionadas.</p>}
                {message.result.cards.map(card=><a key={`${message.id}-${card.id}`} href={card.href} className={`ci-card-balloon ci-card-${card.state}`}>
                  <span className="ci-card-balloon-title">{card.title}</span><span className="ci-card-balloon-state">{card.state==='changed'?'Alterado':card.state==='created'?'Novo card':card.state==='reconciled'?'Reconciliado':card.state==='archived'?'Excluído · arquivado':card.state==='kept'?'Mantido':'Revisar'}</span>
                  {card.version&&<span className="ci-card-balloon-version">{card.version.from===null?'Novo':`v${card.version.from}`} → {card.version.to===null?'—':`v${card.version.to}`}</span>}
                  {(card.excerpt?.before||card.excerpt?.after)&&<span className="ci-card-balloon-excerpt">{card.excerpt.before&&<><b>Antes:</b> {card.excerpt.before}</>}{card.excerpt.before&&card.excerpt.after?' · ':null}{card.excerpt.after&&<><b>Depois:</b> {card.excerpt.after}</>}</span>}
                  <span className="ci-card-balloon-reason">{card.reason}</span>
                </a>)}
                {message.execute&&!message.execution&&message.result?.reconciliationStatus==='completed'&&<button className="ci-resume-execution" type="button" onClick={()=>void prepareDirectExecution(message.id,message.result!)}>Retomar execução no Forge</button>}
                {message.execute&&message.execution&&<section className="ci-console-execution" aria-label="Execução no Forge">
                  <strong>{message.execution.status==='preparing'?'Preparando execução no Forge…':message.execution.status==='choose'?'Escolha a demanda principal':message.execution.status==='queued'?'Na fila do Forge':message.execution.status==='running'?'Executando no Forge':message.execution.status==='success'?'Execução concluída no Forge':message.execution.status==='blocked'?'Execução não iniciada':'Falha na execução'}</strong>
                  {message.execution.detail&&<p>{message.execution.detail}</p>}
                  {message.execution.status==='choose'&&message.execution.candidates&&<div className="ci-console-run-choice"><select aria-label="Cartão de desenvolvimento para executar" value={executionTargets[message.id]||''} onChange={event=>setExecutionTargets(current=>({...current,[message.id]:event.target.value}))}>{message.execution.candidates.map(card=><option key={card.id} value={card.id}>{card.title}</option>)}</select><button type="button" disabled={!executionTargets[message.id]} onClick={()=>void startExecution(message.id,executionTargets[message.id]!)}>Executar no Forge</button></div>}
                  {(message.execution.status==='queued'||message.execution.status==='running')&&message.execution.runId&&<button type="button" className="ci-console-cancel" onClick={()=>void send(`/execution/runs/${message.execution!.runId}/cancel`,'POST',{}).then(()=>updateExecution(message.id,{...message.execution!,detail:'Cancelamento solicitado ao Forge.'})).catch(failure=>updateExecution(message.id,{...message.execution!,detail:(failure as Error).message}))}>Cancelar execução</button>}
                  {(message.execution.status==='queued'||message.execution.status==='running'||message.execution.status==='success'||message.execution.status==='failed')&&<pre className="ci-console-run-log">{(message.execution.logs||[]).map(log=>`[${log.stage}] ${log.message}`).join('\n')}{message.execution.detail?`\n${message.execution.detail}`:''}</pre>}
                </section>}
              </div>}
            </>}
          </div>)}
          {busy&&<p role="status">Analisando o quadro e reconciliando as demandas…</p>}
        </>}
      </div>
      {view==='planning'&&write&&<form className="ci-composer" onSubmit={event=>{event.preventDefault();void sendPlanningTurn();}}>
        <textarea aria-label="Mensagem para o Codex" placeholder="Converse com o Codex em modo de planejamento somente leitura" value={planningText} maxLength={40_000} disabled={!planningSession||planningBusy||Boolean(planningRead?.activeTurnId)} onChange={event=>setPlanningText(event.target.value)}/>
        {planningRead?.activeTurnId&&<button className="ci-icon" type="button" aria-label="Interromper turno" disabled={planningBusy} onClick={()=>void interruptPlanningTurn()}>■</button>}
        <button className="ci-icon" type="submit" disabled={planningBusy||!planningSession||!planningText.trim()} aria-label="Enviar mensagem ao Forge"><ArrowUp size={18}/></button>
      </form>}
      {view==='codex'&&write&&<form className="ci-composer" onSubmit={event=>{event.preventDefault();void submit();}}>
        <label className="ci-direct-execution"><input type="checkbox" checked={executeAfterReconcile} disabled={busy} onChange={event=>setExecuteAfterReconcile(event.target.checked)}/> Atualizar cartões e executar a demanda no Forge</label>
        <textarea aria-label="Contexto para reconciliar nas demandas" placeholder="Descreva a mudança de contexto que deve refletir nos cards" value={text} maxLength={20_000} onChange={event=>setText(event.target.value)}/>
        <button className="ci-icon" type="submit" disabled={busy||!text.trim()||!environment} aria-label="Reconciliar demandas"><ArrowUp size={18}/></button>
      </form>}
    </aside>}
  </div>,document.body);
}
