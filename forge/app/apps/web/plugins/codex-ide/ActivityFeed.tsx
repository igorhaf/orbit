'use client';

import {useEffect,useState} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {Activity,AlertCircle,CheckCircle2,Clock3,FileDiff,LoaderCircle,Terminal} from 'lucide-react';
import {api,send} from '@/lib/api-client';

type ToolActivity={id:string;command:string;output:string;status:string;exitCode?:number};
type ChangedFile={path:string;kind?:string;diff?:string};
type Entry={id:string;kind:string;title:string;status:string;detail:string|null;project:string|null;card:string|null;updatedAt:string;content?:string|null;error?:string|null;command?:string|null;files?:unknown;activities?:unknown;itemStatus?:string|null};
type AutoRun={available:boolean;enabled:boolean};
type QueuedCard={id:string;card_id:string;status:string;source:string;card_revision:number|null;current_card_revision:number;card_title:string;board_title:string;list_title:string;freshness:string};
const categories:Record<string,string>={development:'Execução',card:'Cartão',comment:'Comentário',context:'Contexto',rag:'RAG',planning:'Planejamento',assistant:'Assistente',plugin:'Plugin',codex:'Codex'};
const statusLabel=(status:string)=>({queued:'Na fila',running:'Executando',inProgress:'Executando',interpreting:'Interpretando',executing:'Executando',waiting_answer:'Aguardando resposta',success:'Concluído',completed:'Concluído',compatible:'Compatível',captured:'Capturado',accepted:'Aceito',rejected:'Recusado',failed:'Falhou',error:'Erro',denied:'Negado',cancelled:'Cancelado',revoked:'Revogado',closed:'Encerrado',unavailable:'Indisponível',unverified:'Não verificado',legacy:'Legado'} as Record<string,string>)[status]||status.replaceAll('_',' ');
const activeStatuses=new Set(['queued','running','inProgress','interpreting','executing','waiting_answer','request_received','authorized','response_prepared']);
function dateLabel(value:string){const date=new Date(value);return Number.isNaN(date.getTime())?'':new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'short'}).format(date)}
function asArray<T>(value:unknown):T[]{if(Array.isArray(value))return value as T[];if(typeof value==='string')try{const parsed=JSON.parse(value);return Array.isArray(parsed)?parsed as T[]:[]}catch{return []}return []}
function contentLabel(item:Entry){const title=item.title.toLocaleLowerCase();if(title.includes('coment'))return 'Comentário gerado';if(title.includes('comando'))return 'Comando e saída';if(title.includes('arquivo')||title.includes('alteraç'))return 'Alterações geradas';return 'Saída gerada pela IA'}

export function ActivityFeed({canWrite}:{canWrite:boolean}){
 const [items,setItems]=useState<Entry[]>([]),[error,setError]=useState(''),[loaded,setLoaded]=useState(false),[autoRun,setAutoRun]=useState<AutoRun|null>(null),[queuedCards,setQueuedCards]=useState<QueuedCard[]>([]),[autoRunBusy,setAutoRunBusy]=useState(false);
 useEffect(()=>{let active=true,inFlight=false;const refresh=async()=>{if(inFlight)return;inFlight=true;try{const [result,settings,queue]=await Promise.all([api<Entry[]>('/codex-ide/activity'),api<AutoRun>('/codex-ide/autorun'),api<{items:QueuedCard[]}>('/codex-ide/card-autorun-queue')]);if(active){setItems(result);setAutoRun(settings);setQueuedCards(queue.items||[]);setError('');setLoaded(true)}}catch(e){if(active){setError((e as Error).message);setLoaded(true)}}finally{inFlight=false}};void refresh();const timer=window.setInterval(()=>void refresh(),2000);return()=>{active=false;clearInterval(timer)}},[]);
 const toggleAutoRun=async()=>{if(!autoRun||autoRunBusy)return;setAutoRunBusy(true);setError('');try{setAutoRun(await send<AutoRun>('/codex-ide/autorun','PATCH',{enabled:!autoRun.enabled}))}catch(e){setError((e as Error).message)}finally{setAutoRunBusy(false)}};
 const running=items.filter(item=>activeStatuses.has(item.status)).length;
 return <div className="ci-activity-feed"><div className="ci-activity-summary"><div><Activity size={17}/><span>Trânsito de IA</span></div><div className="ci-activity-tools">{autoRun?.available&&<label className="ci-autorun-toggle"><span>Autorun</span><button type="button" role="switch" aria-checked={autoRun.enabled} aria-label="Autorun de cartões do Workspace" disabled={autoRunBusy||!canWrite} onClick={()=>void toggleAutoRun()} className={autoRun.enabled?'is-enabled':''}><i/></button><small>{autoRun.enabled?'Ligado':'Desligado'}</small></label>}<strong className={running?'ci-activity-running':''}>{running} em execução</strong></div></div>
  {error&&<p className="ci-activity-error" role="alert">{error}</p>}
  {!loaded&&<p className="ci-activity-empty"><LoaderCircle className="ci-activity-spin" size={18}/> Carregando atividade…</p>}
  {autoRun?.available&&<section className="ci-autorun-queue"><header><strong>Fila de cartões</strong><span>{queuedCards.length} pendentes</span></header><p className="ci-autorun-order">Ordem por quadro, hierarquia dos cartões, listas e posição.</p>{queuedCards.length?queuedCards.map(card=><article key={card.id}><span className={card.status==='running'?'is-running':''}/><div><strong>{card.card_title}</strong><small>{card.board_title} · {card.list_title} · r{card.card_revision??'—'}{card.freshness==='stale'?' · revisão mudou':''}</small></div><em>{statusLabel(card.status)}</em></article>):<p>Nenhum cartão aguardando execução.</p>}</section>}
  {loaded&&!error&&!items.length&&<p className="ci-activity-empty">Nenhuma atividade recente de IA.</p>}
  <div className="ci-activity-list">{items.map(item=>{const working=activeStatuses.has(item.status),failed=['failed','error','denied'].includes(item.status),Icon=working?Clock3:failed?AlertCircle:CheckCircle2,files=asArray<ChangedFile>(item.files),activities=asArray<ToolActivity>(item.activities);return <article key={item.id} className="ci-activity-item"><span className={`ci-activity-icon ${working?'is-active':failed?'is-error':'is-done'}`}>{working?<LoaderCircle className="ci-activity-spin" size={15}/>:<Icon size={15}/>}</span><div className="ci-activity-copy"><div className="ci-activity-title"><strong>{item.title}</strong><span>{categories[item.kind]||item.kind}</span></div><p className="ci-activity-meta">{[item.card,item.project,item.detail].filter(Boolean).join(' · ')||'Atividade do projeto'}</p>
   {item.command&&<div className="ci-activity-command"><Terminal size={14}/><code>{item.command}</code>{item.itemStatus&&<small>{statusLabel(item.itemStatus)}</small>}</div>}
   {item.content&&<section className="ci-activity-output"><header>{contentLabel(item)}</header><div className="ci-activity-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{item.content}</ReactMarkdown></div></section>}
   {item.error&&<section className="ci-activity-error-output"><strong>Falha</strong><p>{item.error}</p></section>}
   {files.length>0&&<section className="ci-activity-artifacts"><header><FileDiff size={14}/> Arquivos alterados <span>{files.length}</span></header>{files.map((file,index)=><div className="ci-activity-file" key={`${file.path}-${index}`}><strong>{file.path}</strong>{file.kind&&<small>{file.kind}</small>}{file.diff&&<pre>{file.diff}</pre>}</div>)}</section>}
   {activities.map(activity=><section className="ci-activity-artifacts" key={activity.id}><header><Terminal size={14}/> {activity.command}<span>{statusLabel(activity.status)}</span></header>{activity.output&&<pre>{activity.output}</pre>}</section>)}
   <small className="ci-activity-timestamp">{statusLabel(item.status)} · {dateLabel(item.updatedAt)}</small></div></article>})}</div>
  <p className="ci-activity-footnote">Atualização automática a cada 2 segundos · autorun enfileira a revisão do cartão quando o título ou a descrição mudam; as execuções continuam sujeitas às permissões e configurações de IA do cartão.</p>
 </div>
}
