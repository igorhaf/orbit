'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Files, LoaderCircle, Terminal, Trash2, XCircle } from 'lucide-react';
import { Modal } from './modal';
import { io } from 'socket.io-client';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Board, Card, PromptActivity, PromptFileChange, PromptRun } from '@/lib/api-contract';
import { runRevisionFreshness, runRevisionLabel } from '@/lib/view-helpers';
import { api } from '@/lib/api-client';
import { orbitSocketAuth, watchOrbitProfileSimulation } from '@/lib/session';

type ProgressEvent={runId:string;cardId:string;status:'queued'|'running'|'waiting_answer'|'success'|'error'|'cancelled';message:string;output?:boolean;replace?:boolean;files?:PromptFileChange[];activity?:PromptActivity;at:string};
const withoutSummary=(value:string)=>value.replace(/\[\[ORBIT_SUMMARY\]\][\s\S]*(?:\[\[\/ORBIT_SUMMARY\]\]|$)/i,'').trimEnd();

function LiveMarkdown({text}:{text:string}) {
  return <div className="min-w-0 break-words text-sm leading-6 text-[#d0d9e8]">
    <Markdown remarkPlugins={[remarkGfm]} components={{
      p:({children})=><p className="my-2 whitespace-pre-wrap">{children}</p>,
      h1:({children})=><h1 className="mb-3 mt-5 text-xl font-semibold">{children}</h1>,
      h2:({children})=><h2 className="mb-2 mt-4 text-lg font-semibold">{children}</h2>,
      h3:({children})=><h3 className="mb-2 mt-4 text-base font-semibold">{children}</h3>,
      ul:({children})=><ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
      ol:({children})=><ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
      li:({children})=><li className="pl-1">{children}</li>,
      a:({children,href})=><a href={href} target="_blank" rel="noreferrer" className="text-[#579dff] underline decoration-[#579dff]/40 underline-offset-2">{children}</a>,
      code:({children,className})=><code className={`rounded bg-[#263244] px-1 py-0.5 font-mono text-[0.9em] ${className||''}`}>{children}</code>,
      pre:({children})=><pre className="my-3 max-w-full overflow-x-auto rounded-lg border border-white/10 bg-[#0b1220] p-3 text-xs leading-5">{children}</pre>,
      blockquote:({children})=><blockquote className="my-3 border-l-2 border-[#579dff] pl-3 text-[#a9b8ca]">{children}</blockquote>,
      table:({children})=><div className="my-3 overflow-x-auto"><table className="w-full border-collapse text-left text-xs">{children}</table></div>,
      th:({children})=><th className="border border-white/15 px-2 py-1">{children}</th>,
      td:({children})=><td className="border border-white/15 px-2 py-1">{children}</td>,
      hr:()=><hr className="my-4 border-white/10"/>,
    }}>{text}</Markdown>
  </div>;
}

function FileChangeReview({files}:{files:PromptFileChange[]}) {
  const [showAll,setShowAll]=useState(false);
  const [selectedPath,setSelectedPath]=useState<string|null>(null);
  if(!files.length)return null;
  const additions=files.reduce((total,file)=>total+(file.additions||0),0);
  const deletions=files.reduce((total,file)=>total+(file.deletions||0),0);
  const hasStats=files.some(file=>file.additions!==undefined||file.deletions!==undefined);
  const visible=showAll?files:files.slice(0,4);
  const selected=files.find(file=>file.path===selectedPath);
  return <section className="my-4 overflow-hidden rounded-xl border border-white/10 bg-[#171d26] text-[#d0d9e8]" aria-label="Arquivos editados">
    <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-white/15"><Files size={16}/></span>
      <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{files.length===1?'1 arquivo editado':`${files.length} arquivos editados`}</p>{hasStats&&<p className="mt-0.5 text-xs"><span className="text-[#4fd49a]">+{additions}</span><span className="ml-1 text-[#ff776f]">-{deletions}</span></p>}</div>
      {files.some(file=>file.diff)&&<button type="button" onClick={()=>setSelectedPath(selectedPath?null:files.find(file=>file.diff)?.path||null)} className="rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/5">{selectedPath?'Fechar revisão':'Revisar'}</button>}
    </header>
    <div className="divide-y divide-white/10">
      {visible.map(file=><button key={file.path} type="button" onClick={()=>setSelectedPath(current=>current===file.path?null:file.path)} className={`flex w-full min-w-0 items-center gap-3 px-4 py-2.5 text-left text-xs hover:bg-white/5 ${selectedPath===file.path?'bg-white/5':''}`}>
        <span className="min-w-0 flex-1 truncate font-mono" title={file.path}>{file.path}</span>{(file.additions!==undefined||file.deletions!==undefined)&&<><span className="shrink-0 text-[#4fd49a]">+{file.additions??0}</span><span className="shrink-0 text-[#ff776f]">-{file.deletions??0}</span></>}
      </button>)}
    </div>
    {files.length>4&&<button type="button" onClick={()=>setShowAll(!showAll)} className="px-4 py-2 text-xs text-[#a9b8ca] hover:text-white">{showAll?'Mostrar menos arquivos':`Mostrar mais ${files.length-4} arquivos`}</button>}
    {selected&&<div className="border-t border-white/10 p-3">
      <div className="mb-2 truncate font-mono text-xs text-[#a9b8ca]">{selected.path}</div>
      {selected.diff?<pre className="max-h-72 overflow-auto rounded-md bg-[#0b1220] p-2 font-mono text-[11px] leading-5"><code>{selected.diff.split('\n').map((line,index)=><span key={index} className={`block whitespace-pre ${line.startsWith('+')&&!line.startsWith('+++')?'text-[#4fd49a]':line.startsWith('-')&&!line.startsWith('---')?'text-[#ff776f]':line.startsWith('@@')?'text-[#79c0ff]':'text-[#c4cbd4]'}`}><span className="mr-3 inline-block w-8 select-none text-right text-[#718096]">{index+1}</span>{line||' '}</span>)}</code></pre>:<p className="text-xs text-[#a9b8ca]">O Codex informou o arquivo alterado, mas não há diff Git disponível para prévia.</p>}
    </div>}
  </section>;
}

type EvidenceFile={path:string;status:string;before?:{sha256?:string;binary?:boolean}|null;after?:{sha256?:string;binary?:boolean}|null;content_status?:string;content?:{before:string|null;after:string|null;redacted?:boolean}};
type DevelopmentRun={id:string;status:string;card_revision:number|null;created_at:string};
type Evidence={version:number;status:string;reason?:string;truncated?:boolean;files?:EvidenceFile[]};
export function DevelopmentHistory({cardId}:{cardId:string}){
  const [runs,setRuns]=useState<DevelopmentRun[]>([]);
  const [review,setReview]=useState<{run:DevelopmentRun;evidence:Evidence;hash?:string}|null>(null);
  const [error,setError]=useState('');
  useEffect(()=>{let active=true;api<{runs:DevelopmentRun[]}>(`/cards/${cardId}/execution`).then(result=>{if(active)setRuns(result.runs||[])}).catch(()=>undefined);return()=>{active=false}},[cardId]);
  const open=async(run:DevelopmentRun)=>{setError('');try{
    const result=await api<{output?:{fileScopeEvidence?:Evidence;fileScopeEvidenceHash?:string}}>(`/execution/runs/${run.id}`);
    setReview({run,evidence:result.output?.fileScopeEvidenceHash&&result.output.fileScopeEvidence?result.output.fileScopeEvidence:{version:1,status:'unavailable',reason:result.output?.fileScopeEvidence?'integrity_unverified':'legacy'},hash:result.output?.fileScopeEvidenceHash});
  }catch{setError('Não foi possível obter a evidência autorizada desta execução.')}};
  if(!runs.length&&!error)return null;
  return <section className="mt-4"><h4 className="mb-2 text-sm font-semibold">Histórico de desenvolvimento</h4>{error&&<p role="alert">{error}</p>}{runs.map(run=><div key={run.id} className="flex flex-wrap items-center gap-2 border-b py-2 text-xs"><span>{new Date(run.created_at).toLocaleString('pt-BR')} · {run.status} · {run.card_revision?`r${run.card_revision}`:'revisão não versionada'}</span><button type="button" className="rounded border px-2 py-1" onClick={()=>void open(run)}>Revisar diff</button></div>)}
    {review&&<Modal title="Revisar diff da execução" wide onClose={()=>setReview(null)}><div className="space-y-3 text-sm"><p>Run {review.run.id} · revisão {review.run.card_revision??'não versionada'} · evidência v{review.evidence.version}</p><p>Captura observada em checkout compartilhado; alterações externas não são excluídas e a autoria exclusiva não é garantida. A revisão não integra nem publica mudanças.</p><p>Limites da captura: até 50 arquivos e 32.000 bytes, sujeitos ao espaço disponível no resultado.</p><p>Hash SHA-256 da evidência: {review.hash||'não disponível'}</p>{review.evidence.status!=='available'?<p>Diff indisponível: {review.evidence.reason==='legacy'?'execução legada ou sem captura':review.evidence.reason==='integrity_unverified'?'integridade não verificada':review.evidence.reason||'captura indisponível'}.</p>:<>{review.evidence.truncated&&<p>Captura truncada por limites ou proteção.</p>}{!review.evidence.files?.length&&<p>Nenhum arquivo alterado disponível.</p>}{review.evidence.files?.map((file,index)=><details key={`${file.path}-${index}`}><summary>{file.path} · {file.before?.binary||file.after?.binary?'binário':file.status}</summary><p>Hash antes: {file.before?.sha256||'—'}<br/>Hash depois: {file.after?.sha256||'—'}</p>{file.content?.redacted&&<p>Trechos sensíveis redigidos.</p>}{file.content_status==='available'&&file.content?(['before','after'] as const).map(side=><section key={side}><h5>{side==='before'?'Antes':'Depois'}</h5><pre tabIndex={0} className="max-h-72 overflow-auto whitespace-pre-wrap">{file.content![side]??'Sem conteúdo nesta versão.'}</pre></section>):<p>{file.content_status==='truncated'?'Conteúdo truncado por limite.':'Conteúdo indisponível.'}</p>}</details>)}</>}</div></Modal>}
  </section>;
}

function CommandActivities({activities}:{activities:PromptActivity[]}) {
  if(!activities.length)return null;
  return <section className="my-4 space-y-2" aria-label="Comandos executados">
    {activities.map(activity=><details key={activity.id} open={activity.status==='running'} className="overflow-hidden rounded-lg border border-white/10 bg-[#151b24]">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-xs">
        {activity.status==='running'?<LoaderCircle size={14} className="animate-spin text-[#79c0ff]"/>:activity.status==='failed'?<XCircle size={14} className="text-[#ff776f]"/>:<Terminal size={14} className="text-[#a9b8ca] dark:text-[#626f86]"/>}
        <code className="min-w-0 flex-1 truncate font-mono text-[#d0d9e8]" title={activity.command}>{activity.command}</code>
        <span className={`shrink-0 ${activity.status==='failed'?'text-[#ff776f]':activity.status==='completed'?'text-[#4fd49a]':'text-[#79c0ff]'}`}>{activity.status==='running'?'Executando':activity.status==='failed'?'Falhou':'Concluído'}</span>
      </summary>
      {activity.output&&<pre className="max-h-60 overflow-auto border-t border-white/10 bg-[#0b1220] p-3 font-mono text-[11px] leading-5 text-[#c4cbd4]">{activity.output}</pre>}
    </details>)}
  </section>;
}

export function PromptExecution({card,board,active}:{card:Card;board:Board;active:boolean}) {
  const [answer,setAnswer]=useState('');
  const [answerBusy,setAnswerBusy]=useState(false);
  const [answerError,setAnswerError]=useState('');
  const [runs,setRuns]=useState<PromptRun[]>([]);
  const [events,setEvents]=useState<ProgressEvent[]>([]);
  const [streamedOutput,setStreamedOutput]=useState<Record<string,string>>({});
  const [liveFiles,setLiveFiles]=useState<Record<string,PromptFileChange[]>>({});
  const [liveActivities,setLiveActivities]=useState<Record<string,PromptActivity[]>>({});
  const [runId,setRunId]=useState<string|null>(null);
  const [historyRunId,setHistoryRunId]=useState<string|null>(null);
  const [clearedTrafficRunId,setClearedTrafficRunId]=useState<string|null>(null);
  const loadRuns=useCallback(()=>api<PromptRun[]>(`/cards/${card.id}/prompt-runs`).then(value=>{setRuns(value);setRunId(current=>current||value.find(item=>['queued','running','waiting_answer'].includes(item.status))?.id||null);}).catch(()=>undefined),[card.id]);
  useEffect(()=>{
    let mounted=true;
    void api<PromptRun[]>(`/cards/${card.id}/prompt-runs`).then(value=>{if(mounted){setRuns(value);setRunId(value.find(item=>['queued','running','waiting_answer'].includes(item.status))?.id||null);}}).catch(()=>undefined);
    const socket=io({path:'/socket.io',auth:orbitSocketAuth()});const unwatchProfileSimulation=watchOrbitProfileSimulation(socket);
    socket.on('connect',()=>socket.emit('board:join',board.id));
    socket.on('prompt:progress',(event:ProgressEvent)=>{
      if(event.cardId!==card.id)return;
      setRunId(event.runId);
      setHistoryRunId(null);
      setClearedTrafficRunId(null);
      if(event.output)setStreamedOutput(current=>({...current,[event.runId]:event.replace?event.message:(current[event.runId]||'')+event.message}));
      else if(event.message)setEvents(current=>[...current,event].slice(-200));
      const changed=event.files;
      if(changed)setLiveFiles(current=>({...current,[event.runId]:[...(current[event.runId]||[]).filter(file=>!changed.some(change=>change.path===file.path)),...changed]}));
      const activity=event.activity;
      if(activity)setLiveActivities(current=>({...current,[event.runId]:[...(current[event.runId]||[]).filter(item=>item.id!==activity.id),activity]}));
      if(event.status!=='running')void api<PromptRun[]>(`/cards/${card.id}/prompt-runs`).then(value=>{if(mounted)setRuns(value);}).catch(()=>undefined);
    });
    return()=>{mounted=false;socket.emit('board:leave',board.id);unwatchProfileSimulation();socket.disconnect();};
  },[board.id,card.id,card.card_revision]);
  useEffect(()=>{
    if(!runs.some(run=>['queued','running','waiting_answer'].includes(run.status)))return;
    const timer=window.setInterval(()=>void loadRuns(),900);
    return()=>window.clearInterval(timer);
  },[runs,loadRuns]);
  const displayedRunId=historyRunId||runId||runs[0]?.id||null;
  const displayedRun=runs.find(run=>run.id===displayedRunId)||null;
  const revisionFreshness=displayedRun?runRevisionFreshness(displayedRun,card.card_revision):null;
  const cancel=async()=>{if(!displayedRun||!['queued','waiting_answer'].includes(displayedRun.status))return;await api(`/cards/${card.id}/prompt-runs/${displayedRun.id}/cancel`,{method:'POST'});await loadRuns();};
  const respond=async()=>{
    if(!displayedRun||!answer.trim()||answerBusy)return;
    setAnswerBusy(true);setAnswerError('');
    try{await api(`/cards/${card.id}/prompt-runs/${displayedRun.id}/answer`,{method:'POST',body:JSON.stringify({answer})});setAnswer('');setStreamedOutput(current=>({...current,[displayedRun.id]:''}));await loadRuns();}
    catch(error){setAnswerError(error instanceof Error?error.message:'Não foi possível enviar a resposta.')}
    finally{setAnswerBusy(false)}
  };
  const trafficCleared=Boolean(displayedRunId&&clearedTrafficRunId===displayedRunId);
  const current=trafficCleared?[]:events.filter(event=>event.runId===displayedRunId),last=current.at(-1);
  const dot=last?.status==='error'||last?.status==='success'?'':runId?'animate-pulse bg-[#579dff]':'bg-[#8590a2]';
  const dotStyle=last?.status==='error'?{backgroundColor:'var(--orbit-status-danger-strong, #ff8f73)'}:last?.status==='success'?{backgroundColor:'var(--orbit-status-success-strong, #7ee2b8)'}:undefined;
  const rawOutput=displayedRun?.status==='waiting_answer'?displayedRun.output:streamedOutput[displayedRunId||'']??displayedRun?.output;
  const output=trafficCleared?'':rawOutput?withoutSummary(rawOutput):rawOutput;
  const changedFiles=trafficCleared?[]:displayedRun?.file_changes?.length?displayedRun.file_changes:liveFiles[displayedRunId||'']||[];
  const activities=trafficCleared?[]:displayedRun?.activities?.length?displayedRun.activities:liveActivities[displayedRunId||'']||[];
  const clearTraffic=()=>{if(!displayedRunId)return;setEvents([]);setStreamedOutput(current=>({...current,[displayedRunId]:''}));setLiveFiles(current=>({...current,[displayedRunId]:[]}));setLiveActivities(current=>({...current,[displayedRunId]:[]}));setClearedTrafficRunId(displayedRunId);};
  const outputRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const container=outputRef.current;
    if(container)container.scrollTop=container.scrollHeight;
  },[current.length,output,activities.length,changedFiles.length,displayedRunId]);
  return <section className={active?'':'hidden'} aria-label="Execução de prompt">
    <div className="mb-3 flex items-center gap-2 font-semibold"><Terminal size={21}/> Execução<button type="button" disabled={!displayedRunId} onClick={clearTraffic} aria-label="Limpar trânsito de IA" title="Limpar trânsito de IA desta sessão" className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded border border-[#dfe1e6] bg-white px-3 text-xs font-medium text-[#44546f] hover:bg-[#f1f2f4] disabled:cursor-not-allowed disabled:opacity-50"><Trash2 size={14}/>Limpar trânsito de IA</button></div>
    <div className="overflow-hidden rounded-lg border border-white/10 bg-[#171d26] text-[#d0d9e8]">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2 text-xs"><span className={`h-2 w-2 rounded-full ${dot}`} style={dotStyle}/>{(last?.status==='running'||displayedRun?.status==='running')&&<LoaderCircle size={14} className="animate-spin text-[#79c0ff]"/>}<span>{displayedRun?.status==='waiting_answer'?'Aguardando resposta':last?.status==='error'||displayedRun?.status==='error'?'Falhou':displayedRun?.status==='cancelled'?'Cancelada':last?.status==='success'||displayedRun?.status==='success'?'Concluída':last?.status==='queued'||displayedRun?.status==='queued'?'Na fila':runId?'Em execução':'Aguardando execução'}</span>{displayedRun&&['queued','waiting_answer'].includes(displayedRun.status)&&<button type="button" onClick={()=>void cancel()} className="ml-auto rounded border border-[#ff8f73] px-2 py-1 font-semibold text-[#ff8f73]">Cancelar</button>}</div>
      <div ref={outputRef} className="min-h-48 max-h-[44vh] overflow-y-auto p-3 font-mono text-xs leading-5">
        {current.map((event,index)=><p key={`${event.at}:${index}`} className={event.status==='error'?'text-[#ff8f73]':event.status==='success'?'text-[#7ee2b8]':'text-[#d0d9e8]'} style={event.status==='error'?{color:'var(--orbit-status-danger-strong, #ff8f73)'}:event.status==='success'?{color:'var(--orbit-status-success-strong, #7ee2b8)'}:undefined}><span className="mr-2 text-[#738496]">{new Date(event.at).toLocaleTimeString('pt-BR')}</span>{event.message}</p>)}
        {displayedRun?<div className={current.length?'mt-3 border-t border-white/10 pt-3':''}>
          <p className="flex flex-wrap items-center gap-2 text-[#d0d9e8]">{displayedRun.status==='success'?<span className="h-2 w-2 rounded-full" style={{backgroundColor:'var(--orbit-status-success-strong, #7ee2b8)'}}/>:displayedRun.status==='error'?<XCircle size={15} className="text-[#ff8f73]" style={{color:'var(--orbit-status-danger-strong, #ff8f73)'}}/>:displayedRun.status==='cancelled'?<XCircle size={15}/>:<LoaderCircle size={15} className="animate-spin text-[#579dff]"/>}<span>Execução: {displayedRun.status==='waiting_answer'?'aguardando resposta':displayedRun.status==='success'?'concluída':displayedRun.status==='error'?'falhou':displayedRun.status==='cancelled'?'cancelada':displayedRun.status==='queued'?'na fila':'em andamento'}.</span><span className="rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-[#a9b8ca]">{displayedRun.multiple_agents?'Colaboração solicitada':'Agente único'}</span></p>
          <p role="status" className={`mt-2 text-xs leading-5 ${revisionFreshness==='stale'?'font-semibold text-[#f5cd47]':'text-[#a9b8ca]'}`}>{runRevisionLabel(displayedRun,card.card_revision)}</p>
          {displayedRun.error&&<p className="mt-3 text-[#ff8f73]" style={{color:'var(--orbit-status-danger-strong, #ff8f73)'}}>{displayedRun.error}</p>}
        </div>:null}
        {output&&<LiveMarkdown text={output}/>}
        <CommandActivities activities={activities}/>
        <FileChangeReview files={changedFiles}/>
        {!displayedRun&&current.length===0&&!output?<p className="text-[#9fadbc]">Inicie uma execução na sessão de prompt para acompanhar o Codex aqui.</p>:trafficCleared?<p role="status" className="text-[#9fadbc]">Trânsito desta sessão limpo. O registro da execução continua no histórico.</p>:null}
      </div>
    </div>
    {displayedRun?.status==='waiting_answer'&&<form onSubmit={event=>{event.preventDefault();void respond()}} className="mt-3 space-y-2 rounded-lg border border-[#c3b6f7] p-3">
      <label className="block text-sm font-semibold" htmlFor={`prompt-answer-${card.id}`}>Fila de perguntas · Sua resposta</label>
      <textarea id={`prompt-answer-${card.id}`} required maxLength={4000} value={answer} onChange={event=>setAnswer(event.target.value)} disabled={answerBusy} rows={3} className="w-full min-w-0 rounded border border-[#dfe1e6] p-2 text-sm"/>
      {answerError&&<p role="alert" className="text-sm text-[#ae2a19]">{answerError}</p>}
      <button disabled={answerBusy||!answer.trim()} type="submit" className="rounded bg-[#0c66e4] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{answerBusy?'Enviando…':'Responder e voltar à fila'}</button>
    </form>}
    {runs.some(run=>run.status==='waiting_answer')&&<div className="mt-3"><h4 className="text-sm font-semibold">Fila de perguntas</h4>{runs.filter(run=>run.status==='waiting_answer').map(run=><button key={run.id} type="button" onClick={()=>setHistoryRunId(run.id)} className="block w-full truncate rounded border px-3 py-2 text-left text-sm">{run.output}</button>)}</div>}
    <DevelopmentHistory cardId={card.id}/>
    {runs.length>0&&<div className="mt-4"><h4 className="mb-2 text-sm font-semibold">Histórico de execuções</h4><div className="space-y-1">{runs.map(run=><button key={run.id} type="button" onClick={()=>{setHistoryRunId(run.id);setClearedTrafficRunId(null)}} title={run.id} className={`flex w-full items-center justify-between rounded border px-3 py-2 text-left text-xs ${displayedRunId===run.id?'border-[#0c66e4] bg-[#e9f2ff]':'border-[#dfe1e6] bg-white'}`}><span className="min-w-0 truncate"><span className={`mr-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${run.source==='comment'?'bg-[#e9ddff] text-[#403294]':'bg-[#dfeeff] text-[#0747a6]'}`}>{run.source==='comment'?'Comentário':'Descrição'}</span>{card.card_code && <code>{card.card_code} · {run.id} · </code>}{new Date(run.started_at).toLocaleString('pt-BR')} · {run.model} · {run.effort} · {run.multiple_agents?'Colaboração solicitada':'Agente único'} · {run.card_revision?`r${run.card_revision}`:'sem revisão'}{runRevisionFreshness(run,card.card_revision)==='stale'?' · revisão anterior':''}</span><span className={run.status==='error'?'text-[#ae2a19]':run.status==='success'?'text-[#0c66e4]':'text-[#626f86]'}>{run.write_coordination?.phase==='waiting_workspace'&&run.status==='queued'?'Aguardando workspace':run.status==='waiting_answer'?'Aguardando resposta':run.status==='success'?'Concluída':run.status==='error'?'Falhou':run.status==='cancelled'?'Cancelada':run.status==='queued'?'Na fila':'Executando'}</span></button>)}</div></div>}
  </section>;
}
