'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Activity,ArrowUp,Maximize2,Minimize2,Terminal,X} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api, send } from '@/lib/api-client';
import { getToken } from '@/lib/session';
import type { CardFacets } from '@/lib/api-contract';
import {usePluginAvailability} from '@/lib/plugin-availability';
import {ActivityFeed} from './ActivityFeed';
import {createPostRunReconciler,reconciliationExecutionTarget,reconciliationRunRequest,type ReconciliationExecutionTarget,type PostRunResult} from './reconciliation-execution';
import {Modal} from '@/components/ui';
import './sidebar.css';

type Selection={model:string;effort:string};
type ReconciliationOptions={models:Array<{id:string;label:string;efforts:string[];defaultEffort:string;isDefault:boolean}>;selection:Selection|null};
function reconciliationOptionsPath(environment:string){
  return `/codex-ide/reconciliation-models?environmentId=${encodeURIComponent(environment)}`;
}
type ReconciliationTarget={id:string;name:string;boardId:string;boardTitle:string;planningAvailable:boolean;projectName?:string};
type PlanningSession={id:string;projectId:string;title:string;createdAt:string;environmentId:string;boardId:string};
type PlanningRead={thread:{id:string;turns:Array<{id:string;status:string;items:Array<{id:string;type:string;text?:string;content?:Array<{text?:string}>}>}>};activeTurnId:string|null;partials:Array<{id:string;text:string}>};
type ReconciliationResult={environment:{id:string;name:string};boardId:string;boardTitle:string;summary:string;truncated:boolean;reconciliationStatus?:'applying'|'completed'|'partial'|'failed';reconciliationId?:string;context?:{algorithm:string;candidateCount:number;indexedCount:number;expanded:boolean;reviewed:boolean;manifestHash:string};cards:Array<{id:string;title:string;state:'changed'|'created'|'reconciled'|'archived'|'kept'|'failed';reason:string;href:string;version?:{from:number|null;to:number|null};facetVersion?:{facet:string;from:number|null;to:number|null};excerpt?:{before:string|null;after:string|null}}>};
type ReconciliationHistoryItem = (ReconciliationResult | {state:'complete';impact:'no-impact';boardId:string;cards:[]}) & {
  id:string;requestKey:string;prompt:string|null;executeRequested:boolean;
  status:'applying'|'completed'|'partial'|'failed';updatedAt:string;
  runs?:Array<{runId:string;cardId:string;status:string;stage:string}>;
};
type ReconciliationMemory=Array<{role:'user';text:string}|{role:'assistant';summary:string;cards:Array<{id:string;title:string;state:string;version?:{from:number|null;to:number|null}}>} >;
type EvidenceFile={path:string;status:string;before:{sha256?:string;binary?:boolean}|null;after:{sha256?:string;binary?:boolean}|null;content_status?:string;content?:{before:string|null;after:string|null;redacted:boolean}};
type FileScopeEvidence={version:number;status:string;reason?:string;observation?:string;truncated?:boolean;files?:EvidenceFile[]};
type RunStatus='queued'|'running'|'success'|'failed'|'cancelled';
type RunDecision={schemaVersion:number;cardRevision:number;developmentFacet:{revision:number};principalAgent:{id:string|null;status:string;strategy?:string};executor:string;action:string;context:{manifestId:string};sources:Array<{availability:string;id?:string;type?:string;version?:string|null}>;model:{id:string|null;status:string;receipt?:{strategy:string}}};
type RunUsage={status:string;observed:{input:number;output:number;cachedInput:number;total:number}|null;budgetStatus:string};
type RunRecovery={status:'queued'|'intervention';strategy?:string;childRunId?:string;reason?:string;attempt?:number};
type RunRecoveryAttempt={strategy:string;attempt:number;principalAgent:string;agent:string};
const recoveryLabels:Record<string,string>={same_agent_retry:'Correção pelo mesmo agente',model_escalation:'Escalonamento do modelo',specialist_recovery:'Colaborador especializado'};
type RunDetail={card_id?:string;status:string;stage:string;error?:string|null;logs:Array<{stage:string;message:string;created_at?:string}>;logsCursor?:string;logsHasMore?:boolean;input?:{execution_decision?:RunDecision;recovery_policy?:{maxAttempts:number};execution_recovery?:RunRecoveryAttempt};metadata?:{recovery?:RunRecovery};output?:{fileScopeEvidence?:FileScopeEvidence|null;aiUsage?:RunUsage}|null};
function runStatus(status:string):RunStatus{return status==='success'||status==='failed'||status==='cancelled'||status==='running'?status:'queued';}
type ConsoleExecution={existing?:boolean;recovery?:RunRecovery;recoveryAttempt?:RunRecoveryAttempt;recoveryPending?:boolean;status:'preparing'|'choose'|'blocked'|RunStatus;stage?:string;decision?:RunDecision;usage?:RunUsage;observationPaused?:boolean;observationError?:string;candidates?:ReconciliationExecutionTarget[];cardId?:string;runId?:string;detail?:string;evidence?:FileScopeEvidence|null;postRun?:PostRunResult;postRunError?:string;logsCursor?:string;logs?:Array<{stage:string;message:string;created_at?:string}>};
type Message={id:string;role:'user'|'assistant';text:string;environmentId:string;result?:ReconciliationResult;execute?:boolean;execution?:ConsoleExecution};

type TrajectoryEvent={id:string;product:string;component:string;phase:string;status:string;observed_at:string;card_id:string|null;run_id:string|null};
type TrajectorySnapshot={status:'available'|'partial'|'unavailable';cardId:string|null;runId:string|null;events:TrajectoryEvent[]};
function ExecutionTelemetry({cardId,runId,running}:{cardId:string;runId:string;running:boolean}){
  const [open,setOpen]=useState(false),[snapshot,setSnapshot]=useState<TrajectorySnapshot|null>(null),[error,setError]=useState('');
  const path=`/architecture?${new URLSearchParams({cardId,runId,view:'execution'})}`;
  useEffect(()=>{
    if(!open)return;
    let active=true,inFlight=false;
    const load=async()=>{
      if(inFlight)return;
      inFlight=true;
      try{
        const result=await api<TrajectorySnapshot>(`/architecture-observability?${new URLSearchParams({cardId,runId,hours:'720'})}`);
        if(result.cardId!==cardId||result.runId!==runId)throw new Error('OAM retornou um recorte de execução diferente.');
        if(active){setSnapshot(result);setError('');}
      }catch(failure){if(active)setError((failure as Error).message);}
      finally{inFlight=false;}
    };
    void load();
    const timer=running?window.setInterval(()=>void load(),10000):undefined;
    return()=>{active=false;if(timer!==undefined)window.clearInterval(timer);};
  },[open,cardId,runId,running]);
  const events=snapshot?.events.filter(event=>event.card_id===cardId&&event.run_id===runId).sort((a,b)=>b.observed_at.localeCompare(a.observed_at))||[];
  return <div><details onToggle={event=>setOpen(event.currentTarget.open)}><summary>Eventos da execução</summary>
    <a className="break-all text-xs underline" href={path}>Card {cardId} · execução {runId}</a>{open&&<div aria-live="polite">
    {error?<p role="status">Observabilidade indisponível: {error}</p>:!snapshot?<p>Consultando OAM…</p>:<><p>{snapshot.status==='available'?'Telemetria disponível':snapshot.status==='partial'?'Telemetria parcial':'Telemetria indisponível'}</p>{events.length?<ul className="ci-trajectory-events">{events.map(event=><li key={event.id}>{event.product} · {event.component} · {event.phase} · {event.status} <time dateTime={event.observed_at}>{new Date(event.observed_at).toLocaleString('pt-BR')}</time></li>)}</ul>:<p>Sem eventos correlacionados neste período.</p>}</>}
  </div>}</details><a href={path}>Ver trajetória na observabilidade</a></div>;
}

function EvidenceEntry({file}:{file:EvidenceFile}){
  const [expanded,setExpanded]=useState(false);
  return <details onToggle={event=>setExpanded(event.currentTarget.open)}><summary><span>{file.path}</span> · {file.before?.binary||file.after?.binary?'Binário':({new:'Novo',modified:'Alterado',removed:'Removido',unavailable:'Indisponível'} as Record<string,string>)[file.status]||'Indisponível'}</summary>{expanded&&<div className="ci-evidence-file"><p>Hash antes: {file.before?.sha256||'—'}<br/>Hash depois: {file.after?.sha256||'—'}</p>{file.content?.redacted&&<p>Trechos sensíveis foram redigidos.</p>}{file.content_status==='truncated'&&<p>Conteúdo omitido por limite de tamanho.</p>}{file.content_status!=='available'&&file.content_status!=='truncated'&&<p>Conteúdo indisponível.</p>}{file.content_status==='available'&&file.content&&(['before','after'] as const).map(side=><section key={side}><h3>{side==='before'?'Antes':'Depois'}</h3>{file.content![side]===null?<p>Sem conteúdo nesta versão.</p>:<pre tabIndex={0}>{file.content![side]}</pre>}</section>)}</div>}</details>;
}
function EvidenceReview({evidence,onClose}:{evidence:FileScopeEvidence;onClose:()=>void}){
  const [count,setCount]=useState(50);
  const files=evidence.files||[];
  return <Modal title="Revisar diff da execução" wide onClose={onClose}><div className="ci-evidence"><p>Captura observada em checkout compartilhado; alterações externas não são excluídas. A evidência não comprova autoria exclusiva nem integração.</p>{evidence.truncated&&<p>Captura truncada: arquivos ou conteúdos foram omitidos por limites ou proteção.</p>}{files.length===0&&<p>Nenhum arquivo alterado disponível na captura.</p>}{files.slice(0,count).map((file,index)=><EvidenceEntry key={`${file.path}-${index}`} file={file}/>)}{count<files.length&&<button type="button" onClick={()=>setCount(value=>value+50)}>Mostrar mais arquivos ({files.length-count} restantes)</button>}</div></Modal>;
}

export function CodexIdeSidebar(){
  const availability=usePluginAvailability();
  const allowed=availability.enabled('codex-ide','codex.ide.read');
  const write=availability.enabled('codex-ide','codex.ide.write');
  const canObserve=availability.enabled('platform-operations','environments.read')&&availability.enabled('platform-operations','monitoring.read');
  const [open,setOpen]=useState(false),[wide,setWide]=useState(false);
  const restoreTabFocus=useRef(false);
  const attachTab=(tab:HTMLButtonElement|null)=>{
    if(tab&&restoreTabFocus.current){
      restoreTabFocus.current=false;
      tab.focus({preventScroll:true});
    }
  };
  useEffect(()=>{
    if(!allowed)return;
    const show=()=>{if(getToken())setOpen(true)};
    window.addEventListener('orbit:open-codex',show);
    return ()=>window.removeEventListener('orbit:open-codex',show);
  },[allowed]);
  const [view,setView]=useState<'activity'|'codex'|'planning'>('activity');
  const [existingRunId,setExistingRunId]=useState<string|null>(null);
  const [targets,setTargets]=useState<ReconciliationTarget[]>([]),[environment,setEnvironment]=useState('');
  const [messages,setMessages]=useState<Message[]>([]),[text,setText]=useState('');
  const [planningSessions,setPlanningSessions]=useState<PlanningSession[]>([]),[planningSession,setPlanningSession]=useState(''),[planningRefresh,setPlanningRefresh]=useState(0);
  const [planningRead,setPlanningRead]=useState<PlanningRead|null>(null),[planningText,setPlanningText]=useState(''),[planningBusy,setPlanningBusy]=useState(false);
  const [executeAfterReconcile,setExecuteAfterReconcile]=useState(false),[executionTargets,setExecutionTargets]=useState<Record<string,string>>({});
  const [review,setReview]=useState<FileScopeEvidence|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');

  const [options,setOptions]=useState<(ReconciliationOptions&{environment:string})|null>(null);
  const [optionsError,setOptionsError]=useState(''),[optionsReload,setOptionsReload]=useState(0);
  const [savingSelection,setSavingSelection]=useState(false);
  const pendingRequest=useRef<{signature:string;key:string;history:ReconciliationMemory}|null>(null);
  const currentOptions=options?.environment===environment?options:null;
  const selection=currentOptions?.selection;
  const selectedModel=currentOptions?.models.find(model=>model.id===selection?.model);
  const validSelection=!selection||Boolean(selectedModel?.efforts.includes(selection.effort));

  const clearReconciliationOptions=()=>{
    setOptions(null);
    setOptionsError('');
  };

  useEffect(()=>{
    if(existingRunId||!open||!write||view!=='codex'||!environment)return;
    let active=true;
    void api<ReconciliationOptions>(reconciliationOptionsPath(environment))
      .then(result=>{if(active){setOptions({...result,environment});setOptionsError('');}})
      .catch(()=>{if(active)setOptionsError('Não foi possível carregar as opções do Forge.');});
    return()=>{active=false;};
  },[existingRunId,open,write,view,environment,optionsReload]);

  const saveSelection=async(value:Selection|null)=>{
    if(!currentOptions||savingSelection)return;
    setSavingSelection(true);setOptionsError('');
    try{
      const saved=await send<{selection:Selection|null}>(reconciliationOptionsPath(environment),'PUT',value??{});
      setOptions(current=>current===currentOptions?{...current,selection:saved.selection}:current);
    }catch(failure){setOptionsError((failure as Error).message);}
    finally{setSavingSelection(false);}
  };

  const reconcileRun=useRef(createPostRunReconciler(runId=>api<PostRunResult>(`/codex-ide/reconcile-run/${encodeURIComponent(runId)}`),runId=>send<PostRunResult>('/codex-ide/reconcile-run','POST',{runId}))).current;
  const updateExecution=useCallback((messageId:string,execution:ConsoleExecution)=>setMessages(items=>items.map(message=>message.id===messageId?{...message,execution}:message)),[]);
  const watchers=useRef(new Map<string,()=>boolean>());
  const followExecution=useCallback(async(messageId:string,cardId:string,queued:{id:string;status:string},isActive:()=>boolean=()=>true,existing=false)=>{
    const key=`${messageId}:${queued.id}`;
    if(watchers.current.get(key)?.())return;
    const active=()=>isActive()&&watchers.current.get(key)===active;
    watchers.current.set(key,active);
    let last:ConsoleExecution={existing,status:runStatus(queued.status),cardId,runId:queued.id,logs:[],logsCursor:'0'};
    let activeRunId=queued.id;const followed=new Set([queued.id]);
    try{
      updateExecution(messageId,last);
      for(let attempt=0;attempt<600;attempt++){
        if(attempt)await new Promise(resolve=>window.setTimeout(resolve,1500));
        if(!active())return;
        const detail=await api<RunDetail>(`/execution/runs/${encodeURIComponent(activeRunId)}?after=${encodeURIComponent(last.logsCursor||'0')}`);
        if(!active())return;
        const status=runStatus(detail.status);
        const recovery=detail.metadata?.recovery,recoveryPending=status==='failed'&&!!detail.input?.recovery_policy&&!recovery;
        last={...last,status,stage:detail.stage,detail:detail.error||undefined,decision:detail.input?.execution_decision||last.decision,usage:detail.output?.aiUsage||last.usage,evidence:detail.output?.fileScopeEvidence||last.evidence,recovery,recoveryPending,recoveryAttempt:detail.input?.execution_recovery,logs:[...(last.logs||[]),...(detail.logs||[])],logsCursor:detail.logsCursor||last.logsCursor};
        updateExecution(messageId,last);
        if((status==='success'||status==='failed'||status==='cancelled')&&!detail.logsHasMore){
          if(!existing&&recoveryPending)continue;
          if(!existing&&recovery?.status==='queued'&&recovery.childRunId&&!followed.has(recovery.childRunId)){
            followed.add(recovery.childRunId);activeRunId=recovery.childRunId;
            last={...last,runId:activeRunId,status:'queued',stage:'recovery',detail:undefined,decision:undefined,usage:undefined,evidence:undefined,recoveryPending:false,logsCursor:'0'};updateExecution(messageId,last);continue;
          }
          if(status==='success'){
            try{
              let postRun:PostRunResult|undefined;
              if(existing){try{postRun=await api<PostRunResult>(`/codex-ide/reconcile-run/${encodeURIComponent(activeRunId)}`);}catch(failure){if((failure as {status?:number}).status!==404)throw failure;}}
              else postRun=await reconcileRun(activeRunId,active);
              for(let poll=0;postRun?.state==='pending'&&poll<40&&active();poll++){
                updateExecution(messageId,{...last,postRun});
                await new Promise(resolve=>window.setTimeout(resolve,1500));
                if(!active())return;
                postRun=await api<PostRunResult>(`/codex-ide/reconcile-run/${encodeURIComponent(activeRunId)}`);
              }
              if(active()&&postRun)updateExecution(messageId,{...last,postRun});
            }catch(failure){if(active())updateExecution(messageId,{...last,postRunError:(failure as Error).message});}
          }
          return;
        }
      }
      if(active())updateExecution(messageId,{...last,observationPaused:true,observationError:'Acompanhamento pausado após 15 minutos.'});
    }catch(failure){if(active())updateExecution(messageId,{...last,observationPaused:true,observationError:(failure as Error).message});}
    finally{if(watchers.current.get(key)===active)watchers.current.delete(key);}
  },[updateExecution,reconcileRun]);
  useEffect(()=>{
    if(!allowed||!getToken())return;
    const runId=new URLSearchParams(window.location.search).get('consoleRun');
    if(!runId||!(/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i).test(runId))return;
    let active=true;
    void api<RunDetail>(`/execution/runs/${encodeURIComponent(runId)}`).then(detail=>{
      if(!active)return;
      if(!detail.card_id)throw new Error('A identidade do Card da execução está indisponível.');
      setExistingRunId(runId);setOpen(true);setView('codex');
      const messageId=`existing-run:${runId}`;
      setMessages(items=>items.some(item=>item.id===messageId)?items:[...items,{id:messageId,role:'assistant',text:'Acompanhamento da execução registrada.',environmentId:'',execute:true,execution:{existing:true,cardId:detail.card_id,runId,status:runStatus(detail.status)}}]);
      void followExecution(messageId,detail.card_id,{id:runId,status:detail.status},()=>active,true);
    }).catch(failure=>{if(active){setExistingRunId(runId);setOpen(true);setView('codex');setError((failure as Error).message);}});
    return()=>{active=false;};
  },[allowed,followExecution]);

  const startExecution=async(messageId:string,target:ReconciliationExecutionTarget,reconciliationId:string|undefined)=>{
    const cardId=target.id;
    updateExecution(messageId,{status:'preparing',cardId});
    try{
      const queued=await send<{id:string;status:string}>(`/cards/${cardId}/runs`,'POST',reconciliationRunRequest(reconciliationId,target));
      await followExecution(messageId,cardId,queued);
    }catch(failure){updateExecution(messageId,{status:'failed',cardId,detail:(failure as Error).message});}
  };
  const prepareDirectExecution=async(messageId:string,result:ReconciliationResult)=>{
    updateExecution(messageId,{status:'preparing'});
    const changed=result.cards.filter(card=>['changed','created','reconciled'].includes(card.state));
    const eligible:ReconciliationExecutionTarget[]=[];
    const blocked:string[]=[];
    for(const card of changed.slice(0,30)){
      try{
        const [facets,settings]=await Promise.all([
          api<CardFacets>(`/cards/${card.id}/facets`),
          api<{execution:{enabled:boolean}}>(`/cards/${card.id}/execution`),
        ]);
        eligible.push(reconciliationExecutionTarget(card,facets.development,settings.execution.enabled));
      }catch(failure){blocked.push(`${card.title}: ${(failure as Error).message}`);}
    }
    if(eligible.length===1){await startExecution(messageId,eligible[0]!,result.reconciliationId);return;}
    if(eligible.length>1){setExecutionTargets(current=>({...current,[messageId]:eligible[0]!.id}));updateExecution(messageId,{status:'choose',candidates:eligible,detail:'Mais de um cartão executável foi alterado. Escolha qual representa a demanda principal.'});return;}
    updateExecution(messageId,{status:'blocked',detail:blocked[0]||'A reconciliação não produziu um cartão com faceta Desenvolvimento preenchida e execução habilitada.'});
  };

  useEffect(()=>{
    if(existingRunId||!open||!allowed||(view!=='codex'&&view!=='planning'))return;
    let mounted=true;
    void api<{environments:ReconciliationTarget[]}>('/codex-ide/catalog')
      .then(catalog=>{if(mounted){setTargets(catalog.environments);setEnvironment(current=>catalog.environments.some(item=>item.id===current)?current:catalog.environments[0]?.id||'');}})
      .catch((failure:Error)=>{if(mounted)setError(failure.message);});
    return ()=>{mounted=false;};
  },[existingRunId,allowed,open,view]);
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
    if(existingRunId||!open||!allowed||view!=='codex'||!environment)return;
    let mounted=true;
    void api<{reconciliations:ReconciliationHistoryItem[]}>(`/codex-ide/reconciliations?environmentId=${encodeURIComponent(environment)}`)
      .then(({reconciliations})=>{if(!mounted)return;setMessages(current=>{
        const live=current.filter(message=>message.environmentId===environment);
        const restored:Message[]=reconciliations.flatMap<Message>(item=>{
          if('impact' in item && item.impact==='no-impact'){
            return [{id:item.id,role:'assistant',text:'Execução concluída sem alterações nos arquivos.',environmentId:environment}];
          }
          if(!('environment' in item)||!item.environment?.name||typeof item.summary!=='string'||!Array.isArray(item.cards)){
            return [{id:item.id,role:'assistant',text:'Registro de reconciliação incompleto. Revise o quadro antes de executar.',environmentId:environment}];
          }
          const run=item.runs?.[0];
          return [
            ...(item.prompt?[{id:item.requestKey,role:'user' as const,text:item.prompt,environmentId:environment,execute:item.executeRequested}]:[]),
            {id:item.id,role:'assistant',text:item.summary,environmentId:environment,execute:item.executeRequested,
              result:{...item,reconciliationStatus:item.status,reconciliationId:item.id},
              ...(run?{execution:{status:runStatus(run.status),cardId:run.cardId,runId:run.runId}}:{})},
          ];
        });
        const restoredIds=new Set(restored.map(item=>item.id));
        return [...restored.map(item=>live.find(message=>message.id===item.id&&message.execution)||item),...live.filter(message=>!restoredIds.has(message.id))].slice(-80);
      });
      for(const item of reconciliations){const run=item.runs?.[0];if(run)void followExecution(item.id,run.cardId,{id:run.runId,status:run.status},()=>mounted);}
      })
      .catch((failure:Error)=>{if(mounted)setError(failure.message);});
    return()=>{mounted=false};
  },[existingRunId,allowed,open,view,environment,followExecution]);
  const submit=async()=>{
    const prompt=text.trim(),execute=executeAfterReconcile;if(!prompt||busy||!write||!environment||!currentOptions||!validSelection||savingSelection)return;
    const history:ReconciliationMemory=messages.filter(message=>message.environmentId===environment).slice(-8).flatMap<ReconciliationMemory[number]>(message=>message.role==='user'?[{role:'user',text:message.text.slice(0,1200)}]:message.result?[{role:'assistant',summary:message.result.summary.slice(0,800),cards:message.result.cards.slice(0,8).map(card=>({id:card.id,title:card.title,state:card.state,...(card.version?{version:card.version}:{})}))}]:[]);
    const signature=JSON.stringify([environment,prompt,execute,selection]);
    if(pendingRequest.current?.signature!==signature)pendingRequest.current={signature,key:crypto.randomUUID(),history};
    const attempt=pendingRequest.current;
    setBusy(true);setError('');
    try{
      const result=await send<ReconciliationResult>('/codex-ide/reconcile-cards','POST',{environmentId:environment,prompt,history:attempt.history,requestKey:attempt.key,execute,...selection});
      pendingRequest.current=null;
      setText('');
      setMessages(items=>items.some(item=>item.id===attempt.key)?items:[...items,{id:attempt.key,role:'user',text:prompt,environmentId:environment,execute}]);
      const responseId=result.reconciliationId||crypto.randomUUID();
      setMessages(items=>[...items,{id:responseId,role:'assistant',text:result.summary,result,environmentId:environment,execute}]);
      if(execute&&result.reconciliationStatus==='completed')void prepareDirectExecution(responseId,result);
      else if(execute)updateExecution(responseId,{status:'blocked',detail:'A reconciliação não foi concluída por inteiro. Revise os cartões antes de executar qualquer demanda.'});
    }catch(failure){setError((failure as Error).message);}
    finally{setBusy(false);}
  };
  if(!allowed||!getToken())return null;

  return createPortal(<div className="codex-ide-root">
    {!open?<button ref={attachTab} type="button" className="ci-ear" onClick={()=>setOpen(true)} aria-label="Abrir atividade de IA" title="Atividade de IA e Codex"><Terminal size={18}/><span>IA</span></button>:
    <aside className={`ci-panel ${wide?'ci-wide':''}`} aria-label="Assistente e atividade de IA">
      <header className="ci-header">
        <button className="ci-icon" aria-label="Atividade" onClick={()=>{setExistingRunId(null);setError('');clearReconciliationOptions();setView('activity');}}><Activity size={18}/></button>
        <button className="ci-icon" aria-label="Reconciliar demandas com Codex" onClick={()=>{setExistingRunId(null);setError('');setView('codex');}}><Terminal size={18}/></button>
        <button className="ci-icon" aria-label="Conversar com Codex no Forge" onClick={()=>{setExistingRunId(null);setError('');clearReconciliationOptions();setView('planning');}}><span aria-hidden>◌</span></button>
        <strong>{existingRunId?'Execução registrada':view==='codex'?'Contexto das demandas':view==='planning'?'Conversa Codex no Forge':'Atividade de IA'}</strong>
        <button className="ci-icon" aria-label={wide?'Reduzir painel':'Ampliar painel'} onClick={()=>setWide(!wide)}>{wide?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
        <button className="ci-icon" aria-label="Fechar" onClick={()=>{clearReconciliationOptions();restoreTabFocus.current=true;setOpen(false);}}><X size={18}/></button>
      </header>
      {!existingRunId&&(view==='codex'||view==='planning')&&<div className="ci-context">
        <label className="ci-target-label" htmlFor="codex-context-environment">Ambiente e quadro</label>
        <select id="codex-context-environment" aria-label="Ambiente das demandas" disabled={busy||planningBusy||savingSelection} value={environment} onChange={event=>{clearReconciliationOptions();setPlanningRead(null);setPlanningSession('');setEnvironment(event.target.value);}}>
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
              </div>}
                {message.execute&&message.execution&&<section className="ci-console-execution" aria-label="Execução no Forge">
                  <strong>{message.execution.status==='preparing'?'Preparando execução no Forge…':message.execution.status==='choose'?'Escolha a demanda principal':message.execution.status==='queued'?'Na fila do Forge':message.execution.status==='running'?'Executando no Forge':message.execution.status==='success'?'Execução concluída no Forge':message.execution.status==='blocked'?'Execução não iniciada':message.execution.status==='cancelled'?'Execução cancelada':'Falha na execução'}</strong>
                  {message.execution.detail&&<p>{message.execution.detail}</p>}
                  {message.execution.stage&&<p>Etapa: {message.execution.stage}</p>}
                  {message.execution.decision?.schemaVersion===1&&<dl className="ci-run-trajectory" aria-label="Decisões registradas da execução">
                    <dt>Revisão do cartão</dt><dd>{message.execution.decision.cardRevision} · Desenvolvimento {message.execution.decision.developmentFacet.revision}</dd>
                    <dt>Agente</dt><dd>{message.execution.decision.principalAgent.id||'Sem agente'} {message.execution.decision.principalAgent.strategy&&`(${message.execution.decision.principalAgent.strategy})`}</dd>
                    <dt>Executor</dt><dd>{message.execution.decision.executor} · {message.execution.decision.action}</dd>
                    <dt>Modelo</dt><dd>{message.execution.decision.model.id||message.execution.decision.model.status}</dd>
                    <dt>Contexto</dt><dd>{message.execution.decision.sources.length} fontes · {message.execution.decision.context.manifestId}</dd>
                  </dl>}
                  {message.execution.decision?.sources.some(source=>source.type==='knowledge_record')&&<details><summary>Registros de conhecimento do contexto</summary><ul aria-label="Registros de conhecimento utilizados">{message.execution.decision.sources.filter(source=>source.type==='knowledge_record').map(source=><li key={source.id}>{source.id} · {source.availability}</li>)}</ul></details>}
                  {message.execution.usage&&<p>Tokens observados: {message.execution.usage.observed?.total.toLocaleString('pt-BR')??'indisponíveis'} · {message.execution.usage.status} · orçamento {message.execution.usage.budgetStatus}</p>}
                  {canObserve&&message.execution.cardId&&message.execution.runId&&<ExecutionTelemetry key={message.execution.runId} cardId={message.execution.cardId} runId={message.execution.runId} running={message.execution.status==='queued'||message.execution.status==='running'}/>}
                  {message.execution.observationPaused&&message.execution.cardId&&message.execution.runId&&<><p role="status">{message.execution.observationError}</p><button type="button" onClick={()=>void followExecution(message.id,message.execution!.cardId!,{id:message.execution!.runId!,status:message.execution!.status},()=>true,Boolean(message.execution!.existing))}>Retomar acompanhamento</button></>}

                  {message.execution.status==='choose'&&message.execution.candidates&&<div className="ci-console-run-choice"><select aria-label="Cartão de desenvolvimento para executar" value={executionTargets[message.id]||''} onChange={event=>setExecutionTargets(current=>({...current,[message.id]:event.target.value}))}>{message.execution.candidates.map(card=><option key={card.id} value={card.id}>{card.title}</option>)}</select><button type="button" disabled={!executionTargets[message.id]} onClick={()=>{const target=message.execution?.candidates?.find(card=>card.id===executionTargets[message.id]);if(target)void startExecution(message.id,target,message.result?.reconciliationId);}}>Executar no Forge</button></div>}
                  {message.execution.recoveryPending&&<p role="status">Recuperação em análise pelo Forge.</p>}
                  {message.execution.recoveryAttempt&&<p>Tentativa {message.execution.recoveryAttempt.attempt} · {recoveryLabels[message.execution.recoveryAttempt.strategy]??message.execution.recoveryAttempt.strategy} · {message.execution.recoveryAttempt.agent}</p>}
                  {message.execution.recovery?.status==='intervention'&&<p role="status">Recuperação requer intervenção. Consulte os recibos e a demanda.</p>}
                  {!message.execution.existing&&write&&(message.execution.status==='queued'||message.execution.status==='running')&&message.execution.runId&&<button type="button" className="ci-console-cancel" onClick={()=>void send(`/execution/runs/${message.execution!.runId}/cancel`,'POST',{}).then(()=>updateExecution(message.id,{...message.execution!,detail:'Cancelamento solicitado ao Forge.'})).catch(failure=>updateExecution(message.id,{...message.execution!,detail:(failure as Error).message}))}>Cancelar execução</button>}
                  {(message.execution.status==='success'||message.execution.status==='failed'||message.execution.status==='cancelled')&&message.execution.runId&&<div className="ci-evidence-status">{message.execution.evidence?.status==='available'?<><span>Diff disponível{message.execution.evidence.truncated?' · truncado':''}</span> <button type="button" onClick={()=>setReview(message.execution!.evidence!)}>Revisar diff</button></>:<span>{message.execution.evidence?.status==='unavailable'?`Diff indisponível: ${({result_limit:'limite do resultado',write_scope_missing:'escopo de escrita ausente',capture_failed:'falha na captura'} as Record<string,string>)[message.execution.evidence.reason||'']||'motivo não informado'}.`:'Diff indisponível: execução legada ou sem artefato de captura.'}</span>}</div>}
                  {(message.execution.status==='queued'||message.execution.status==='running'||message.execution.status==='success'||message.execution.status==='failed'||message.execution.status==='cancelled')&&<pre className="ci-console-run-log">{(message.execution.logs||[]).map(log=>`[${log.stage}] ${log.message}`).join('\n')}{message.execution.detail?`\n${message.execution.detail}`:''}</pre>}
                  {message.execution.postRunError&&<p role="alert">Reconciliação pós-run indisponível: {message.execution.postRunError}</p>}
                  {message.execution.postRun&&<div className="ci-card-balloons" aria-label="Reconciliação pós-run">
                    <p>Reconciliação pós-run: {message.execution.postRun.state==='pending'?'em andamento':message.execution.postRun.state==='blocked'||(message.execution.postRun.reconciliationStatus&&message.execution.postRun.reconciliationStatus!=='completed')?'bloqueada':message.execution.postRun.impact==='no-impact'?'sem impacto':'concluída'}</p>
                    {message.execution.postRun.reason&&<p>{message.execution.postRun.reason}</p>}
                    {message.execution.postRun.summary&&<p>{message.execution.postRun.summary}</p>}
                    {(message.execution.postRun.cards||[]).map(card=><a key={card.id} href={card.href} className={`ci-card-balloon ci-card-${card.state}`}>
                      <span className="ci-card-balloon-title">{card.title}</span><span className="ci-card-balloon-state">{card.state==='changed'?'Alterado':card.state==='created'?'Novo card':card.state==='reconciled'?'Reconciliado':card.state==='archived'?'Excluído · arquivado':card.state==='kept'?'Mantido':'Revisar'}</span>
                      {card.version&&<span className="ci-card-balloon-version">{card.version.from===null?'Novo':`v${card.version.from}`} → {card.version.to===null?'—':`v${card.version.to}`}</span>}
                      {(card.excerpt?.before||card.excerpt?.after)&&<span className="ci-card-balloon-excerpt">{card.excerpt.before&&<><b>Antes:</b> {card.excerpt.before}</>}{card.excerpt.before&&card.excerpt.after?' · ':null}{card.excerpt.after&&<><b>Depois:</b> {card.excerpt.after}</>}</span>}
                      <span className="ci-card-balloon-reason">{card.reason}</span>
                    </a>)}
                  </div>}

                </section>}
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
      {!existingRunId&&view==='codex'&&write&&<form className="ci-composer" onSubmit={event=>{event.preventDefault();void submit();}}>
        <div className="ci-reconciliation-options">
          <label>Modelo
            <select value={selection?.model??''} disabled={!currentOptions||busy||savingSelection} onChange={event=>{
              const model=currentOptions?.models.find(option=>option.id===event.target.value);
              void saveSelection(model?{model:model.id,effort:model.defaultEffort}:null);
            }}>
              <option value="">Padrão do Forge</option>
              {selection&&!selectedModel&&<option disabled value={selection.model}>Modelo indisponível</option>}
              {currentOptions?.models.map(model=><option key={model.id} value={model.id}>{model.label}</option>)}
            </select>
          </label>
          <label>Esforço
            <select value={selection?.effort??''} disabled={!selectedModel||busy||savingSelection} onChange={event=>{
              if(selection)void saveSelection({...selection,effort:event.target.value});
            }}>
              {!selection&&<option value="">Padrão do Forge</option>}
              {selection&&!validSelection&&<option disabled value={selection.effort}>Esforço indisponível</option>}
              {selectedModel?.efforts.map(effort=><option key={effort} value={effort}>{effort}</option>)}
            </select>
          </label>
          <button type="button" disabled={busy||savingSelection||!environment} onClick={()=>{clearReconciliationOptions();setOptionsReload(count=>count+1);}}>Atualizar opções</button>
        </div>
        {optionsError&&<p role="alert">{optionsError}</p>}
        {!optionsError&&!currentOptions&&environment&&<p role="status">Carregando opções do Forge…</p>}
        {!validSelection&&<p role="alert">A preferência salva está indisponível. Escolha outra combinação ou selecione Padrão do Forge.</p>}
        <label className="ci-direct-execution"><input type="checkbox" checked={executeAfterReconcile} disabled={busy} onChange={event=>setExecuteAfterReconcile(event.target.checked)}/> Atualizar cartões e executar a demanda no Forge</label>
        <textarea aria-label="Contexto para reconciliar nas demandas" placeholder="Descreva a mudança de contexto que deve refletir nos cards" value={text} disabled={busy} maxLength={20_000} onChange={event=>setText(event.target.value)}/>
        <button className="ci-icon" type="submit" disabled={busy||savingSelection||!text.trim()||!currentOptions||!validSelection} aria-label="Reconciliar demandas"><ArrowUp size={18}/></button>
      </form>}
    </aside>}
    {review&&<EvidenceReview evidence={review} onClose={()=>setReview(null)}/>}
  </div>,document.body);
}
