'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bot, LoaderCircle, MessageSquare, Plus, Send, Sparkles } from 'lucide-react';
import { api, streamEvents } from '@/lib/api-client';
import type { Board, User } from '@/lib/api-contract';
import { getToken } from '@/lib/session';
import { AppHeader, WorkspaceSidebar } from '@/components/ui';
import { AuthScreen } from '@/components/auth-screen';
import { OrbitLoadingState } from '@/components/orbit-loading-state';
import { assistantSessionFailureState, type AssistantAuthState } from './session-state';
import { AgentConfigurator, type AgentCatalog, type AgentKind, type OperationalAgent } from './agent-configurator';

type Conversation={id:string;title:string;agent_id:AgentKind;agent_key?:string|null;updated_at:string;message_count:number};
type Message={id:string;role:'user'|'assistant';status:'running'|'success'|'error';content:string;model?:string;effort?:string;tools?:Array<{pluginId:string;id:string;name:string}>;created_at:string;provider_input_tokens?:number|null;provider_output_tokens?:number|null};
type ConversationDetail={conversation:Conversation;messages:Message[]};
type AssistantStreamEvent={type:'status';status:'running'}|{type:'delta';text:string}|{type:'done';result:{conversation_id:string;user_message:Message;assistant_message:Message}}|{type:'error';message:string};

export default function RumoAssistantPage(){
  const router=useRouter();
  const scrollRef=useRef<HTMLDivElement>(null);
  const [user,setUser]=useState<User|null>(null),[boards,setBoards]=useState<Board[]>([]),[conversations,setConversations]=useState<Conversation[]>([]),[catalog,setCatalog]=useState<AgentCatalog|null>(null),[activeId,setActiveId]=useState<string|null>(null),[agentId,setAgentId]=useState<AgentKind>('general'),[agentKey,setAgentKey]=useState<string|null>(null),[composeStarted,setComposeStarted]=useState(false),[messages,setMessages]=useState<Message[]>([]),[draft,setDraft]=useState(''),[loading,setLoading]=useState(true),[authState,setAuthState]=useState<AssistantAuthState>('checking'),[sending,setSending]=useState(false),[error,setError]=useState('');

  const load=useCallback(async()=>{
    setLoading(true);
    if(!getToken()){setUser(null);setAuthState('unauthenticated');setLoading(false);return;}
    try{
      const account=await api<User>('/auth/me');
      setUser(account);setAuthState('authenticated');
      const [boardResult,conversationResult,agentResult]=await Promise.allSettled([api<Board[]>('/boards'),api<Conversation[]>('/assistant/conversations'),api<AgentCatalog>('/assistant/agents')]);
      const failures:string[]=[];
      if(boardResult.status==='fulfilled')setBoards(boardResult.value);else{setBoards([]);failures.push((boardResult.reason as Error)?.message||'Não foi possível carregar os quadros.');}
      if(conversationResult.status==='fulfilled')setConversations(conversationResult.value);else{setConversations([]);failures.push((conversationResult.reason as Error)?.message||'Não foi possível carregar o histórico.');}
      if(agentResult.status==='fulfilled')setCatalog(agentResult.value);else{setCatalog(null);failures.push((agentResult.reason as Error)?.message||'Não foi possível carregar os agentes.');}
      setError(failures.join(' '));
    }catch(reason){
      const state=assistantSessionFailureState(reason);
      if(state==='unauthenticated'){setUser(null);setAuthState(state);setError('');}
      else{setAuthState(state);setError((reason as Error)?.message||'Não foi possível verificar a sessão na API.');}
    }finally{setLoading(false)}
  },[]);
  useEffect(()=>{const timer=window.setTimeout(()=>{setAgentId(new URLSearchParams(window.location.search).get('agent')==='nutrition'?'nutrition':new URLSearchParams(window.location.search).get('agent')==='finance'?'finance':'general');setAgentKey(null);void load()},0);return()=>window.clearTimeout(timer)},[load]);
  useEffect(()=>{scrollRef.current?.scrollTo({top:scrollRef.current.scrollHeight,behavior:'smooth'})},[messages,sending]);

  async function openConversation(id:string){
    setActiveId(id);setComposeStarted(true);setError('');
    try{const detail=await api<ConversationDetail>(`/assistant/conversations/${id}`);setAgentId(detail.conversation.agent_id||'general');setAgentKey(detail.conversation.agent_key||null);setMessages(detail.messages)}catch(reason){setError((reason as Error).message)}
  }
  function startConversation(){setActiveId(null);setComposeStarted(true);setMessages([]);setDraft('');setError('')}
  function selectAgent(agent:OperationalAgent|null){if(agent)setAgentId(agent.kind);setAgentKey(agent?.key||null);startConversation()}
  function savedAgent(agent:OperationalAgent){setCatalog(current=>current?{...current,agents:[...current.agents.filter(item=>item.key!==agent.key),agent]}:current)}
  async function submit(event:FormEvent){
    event.preventDefault();const message=draft.trim();if(!message||sending)return;
    setSending(true);setError('');setDraft('');
    const optimistic:Message={id:`local-${Date.now()}`,role:'user',status:'success',content:message,created_at:new Date().toISOString()};
    setMessages(current=>[...current,optimistic]);
    try{
      const outcome:{result:Extract<AssistantStreamEvent,{type:'done'}>['result']|null}={result:null};
      await streamEvents<AssistantStreamEvent>('/assistant/stream',{conversationId:activeId,message,agentId,...(agentKey?{agentKey}:{})},event=>{
        if(event.type==='delta'&&event.text)setMessages(current=>{
          const partial=current.find(item=>item.id==='local-assistant');
          return partial?current.map(item=>item.id==='local-assistant'?{...item,content:item.content+event.text}:item):[...current,{id:'local-assistant',role:'assistant',status:'running',content:event.text,created_at:new Date().toISOString()}];
        });
        if(event.type==='done')outcome.result=event.result;
        if(event.type==='error')throw new Error(event.message);
      });
      const result=outcome.result;
      if(!result)throw new Error('A conexão foi encerrada antes da resposta final.');
      setActiveId(result.conversation_id);setMessages(current=>[...current.filter(item=>!item.id.startsWith('local-')),result.user_message,result.assistant_message]);
      if(result.assistant_message.status==='error')setError(result.assistant_message.content);
      const items=await api<Conversation[]>('/assistant/conversations');setConversations(items);
    }catch(reason){setError((reason as Error).message);setMessages(current=>current.filter(item=>!item.id.startsWith('local-')));setDraft(message)}finally{setSending(false)}
  }

  const selectedAgent=catalog?.agents.find(agent=>agent.key===agentKey);
  if(loading)return <OrbitLoadingState/>;
  if(authState==='unavailable'&&!user)return <main className="flex min-h-screen items-center justify-center bg-[var(--orbit-product-surface)] p-5"><div className="max-w-lg rounded-xl border border-[#dfe1e6] bg-white p-6 text-center shadow-sm"><h1 className="text-lg font-bold">Não foi possível verificar sua sessão</h1><p role="alert" className="mt-2 text-sm text-[#626f86]">{error}</p><button type="button" onClick={()=>void load()} className="mt-4 min-h-11 rounded-lg bg-[var(--orbit-brand)] px-4 text-sm font-semibold text-white">Tentar novamente</button></div></main>;
  if(authState==='unauthenticated'||!user)return <AuthScreen onDone={account=>{setUser(account);setAuthState('authenticated');void load()}}/>;
  return <div className="flex min-h-screen flex-col bg-[var(--orbit-product-surface)]">
    <AppHeader user={user} boards={boards}/>
    <div className="flex min-h-0 flex-1">
      <WorkspaceSidebar boards={boards} onCreate={()=>router.push('/boards?create=1')} onChoose={id=>router.push(`/board/${id}`)}/>
      <main className="flex min-w-0 flex-1 flex-col p-2 sm:p-5">
        <div className="mx-auto flex min-h-[calc(100dvh-8rem)] w-full max-w-[1500px] flex-1 overflow-hidden rounded-xl border border-[#dfe1e6] bg-white shadow-sm">
          <aside className={`${composeStarted?'hidden md:flex':'flex'} w-full shrink-0 flex-col border-r border-[#dfe1e6] bg-[#f7f8fa] md:w-64`}>
            <div className="flex items-center justify-between gap-2 border-b border-[#dfe1e6] px-4 py-4"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-[#626f86]">Rumo</p><h1 className="truncate text-lg font-bold">Assistente</h1></div><button onClick={startConversation} aria-label="Nova conversa" title="Nova conversa" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--orbit-brand)] text-white hover:opacity-90"><Plus size={19}/></button></div>
            <div className="min-h-0 flex-1 overflow-y-auto p-2" aria-label="Histórico de conversas">
              {conversations.map(item=><button key={item.id} onClick={()=>void openConversation(item.id)} className={`mb-1 flex min-h-12 w-full items-start gap-2 rounded-lg px-3 py-2.5 text-left text-sm ${activeId===item.id?'bg-[#e9f2ff] font-semibold text-[#0c66e4]':'hover:bg-[#eceff3]'}`}><MessageSquare size={16} className="mt-0.5 shrink-0"/><span className="min-w-0 flex-1"><span className="block break-words">{catalog?.agents.find(agent=>agent.key===(item.agent_key||item.agent_id))?.name|| (item.agent_id==='nutrition'?'Nutrição':item.agent_id==='finance'?'Finanças':'Geral')} · {item.title}</span><span className="mt-1 block text-[11px] font-normal text-[#626f86]">{new Date(item.updated_at).toLocaleDateString('pt-BR')}</span></span></button>)}
              {!conversations.length&&<p className="px-3 py-8 text-center text-sm text-[#626f86]">Suas conversas aparecerão aqui.</p>}
            </div>
          </aside>
          <section className={`${composeStarted?'flex':'hidden md:flex'} min-w-0 flex-1 flex-col`} aria-label="Conversa com o assistente">
            <header className="flex min-h-16 flex-wrap items-center gap-3 border-b border-[#dfe1e6] px-3 py-3 sm:px-5"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e9f2ff] text-[var(--orbit-brand)]"><Bot size={21}/></div><div className="min-w-0 flex-1"><h2 className="font-bold">{selectedAgent?.name|| (agentId==='nutrition'?'Agente de inteligência nutricional':agentId==='finance'?'Agente de inteligência financeira':'Assistente do Rumo')}</h2><p className="text-xs text-[#626f86]">{selectedAgent?`${selectedAgent.purpose} · ${catalog?.models.find(model=>model.id===selectedAgent.model)?.name||'modelo padrão'}`:`Luna · raciocínio baixo · ${agentId==='nutrition'?'contexto nutricional autorizado':agentId==='finance'?'contexto financeiro pessoal autorizado':'consultas somente leitura'}`}</p></div><AgentConfigurator catalog={catalog} selectedKey={agentKey} currentKind={agentId} onSelect={selectAgent} onSaved={savedAgent}/><button type="button" onClick={()=>{const next=agentId==='general'?'nutrition':agentId==='nutrition'?'finance':'general';setAgentId(next);setAgentKey(null);startConversation()}} className="min-h-10 rounded-lg border border-[#dfe1e6] px-3 text-xs font-semibold text-[#344563] hover:bg-[#f7f8fa]">{agentId==='general'?'Agente nutricional':agentId==='nutrition'?'Agente financeiro':'Assistente geral'}</button><button onClick={()=>setComposeStarted(false)} className="rounded px-3 py-2 text-sm font-semibold text-[var(--orbit-brand-strong)] hover:bg-[#f1f2f4] md:hidden">Conversas</button></header>
            <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-6 sm:py-6" aria-live="polite">
              {!messages.length&&!sending&&<div className="mx-auto mt-10 max-w-xl text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e9f2ff] text-[var(--orbit-brand)]"><Sparkles size={25}/></span><h3 className="mt-4 text-xl font-bold">{agentId==='nutrition'?'Converse sobre alimentação e seu contexto':agentId==='finance'?'Converse sobre suas finanças pessoais':'O que você precisa consultar?'}</h3><p className="mt-2 text-sm leading-6 text-[#626f86]">{agentId==='nutrition'?'O agente usa apenas os dados do painel autorizados por você. Se uma informação ou fonte de composição estiver ausente, ele deverá pedir esclarecimento em vez de estimar como fato.':agentId==='finance'?'O agente consulta dados do Meu Pluggy já sincronizados, não movimenta dinheiro e informa quando a atualização estiver indisponível.':'Pergunte sobre suas tarefas, compromissos ou anúncios e conversas da OLX. O assistente consulta somente módulos ativos e dados que sua conta pode acessar.'}</p><div className="mt-5 flex flex-wrap justify-center gap-2">{agentId==='nutrition'?<><button onClick={()=>setDraft('Quais informações do meu perfil nutricional ainda faltam?')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Lacunas do perfil</button><button onClick={()=>setDraft('Analise uma refeição, mas pergunte o que faltar antes de estimar nutrientes.')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Analisar uma refeição</button><button onClick={()=>router.push('/nutrition')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Abrir painel nutricional</button></>:agentId==='finance'?<><button onClick={()=>setDraft('Quanto tenho disponível em minhas contas?')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Saldos por conta</button><button onClick={()=>setDraft('Quanto gastei este mês e quais são meus gastos recorrentes?')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Gastos deste mês</button><button onClick={()=>router.push('/finance')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Abrir painel financeiro</button></>:<><button onClick={()=>setDraft('Quais tarefas pendentes tenho para esta semana?')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Tarefas desta semana</button><button onClick={()=>setDraft('Quais compromissos tenho amanhã?')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Compromissos de amanhã</button><button onClick={()=>setDraft('Tenho contatos pendentes na OLX?')} className="rounded-full border border-[#dfe1e6] px-3 py-2 text-xs hover:bg-[#f7f8fa]">Contatos pendentes na OLX</button></>}</div></div>}
              {messages.map(item=><article key={item.id} className={`flex ${item.role==='user'?'justify-end':'justify-start'}`}><div className={`max-w-[min(90%,52rem)] min-w-0 rounded-2xl px-4 py-3 text-sm leading-6 ${item.role==='user'?'bg-[var(--orbit-brand)] text-white':'border border-[#dfe1e6] bg-[#f7f8fa] text-[#172b4d]'}`}><p className="whitespace-pre-wrap break-words">{item.content}</p>{item.role==='assistant'&&item.tools&&item.tools.length>0&&<p className="mt-2 border-t border-[#dfe1e6] pt-2 text-[11px] text-[#626f86]">Consultado: {item.tools.map(tool=>tool.name).join(', ')}</p>}{item.role==='assistant'&&item.status==='error'&&<p className="mt-2 text-xs font-semibold text-[#ae2a19]">A consulta não foi concluída.</p>}</div></article>)}
              {sending&&<div className="flex justify-start"><div role="status" className="flex items-center gap-2 rounded-2xl border border-[#dfe1e6] bg-[#f7f8fa] px-4 py-3 text-sm text-[#626f86]"><LoaderCircle size={16} className="animate-spin"/>Consultando os módulos autorizados…</div></div>}
              {error&&<p role="alert" className="mx-auto max-w-2xl rounded-lg bg-[#ffebe6] px-3 py-2 text-sm text-[#ae2a19]">{error}</p>}
            </div>
            <form onSubmit={submit} className="border-t border-[#dfe1e6] bg-white p-3 sm:p-4"><label htmlFor="assistant-message" className="sr-only">Mensagem para o assistente</label><div className="mx-auto flex max-w-5xl items-end gap-2 rounded-2xl border border-[#8590a2] bg-white p-2 focus-within:border-[var(--orbit-brand)] focus-within:ring-2 focus-within:ring-[var(--orbit-focus)]"><textarea id="assistant-message" value={draft} onChange={event=>setDraft(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();event.currentTarget.form?.requestSubmit()}}} maxLength={4000} rows={1} placeholder={agentId==='nutrition'?'Pergunte sobre alimentação e seu perfil…':'Pergunte sobre tarefas, compromissos ou OLX…'} className="max-h-36 min-h-10 min-w-0 flex-1 resize-y bg-transparent px-2 py-2 text-sm outline-none"/><button type="submit" disabled={!draft.trim()||sending} aria-label="Enviar mensagem" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--orbit-brand)] text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">{sending?<LoaderCircle size={17} className="animate-spin"/>:<Send size={17}/>}</button></div><p className="mx-auto mt-2 max-w-5xl text-[11px] text-[#626f86]">{agentId==='nutrition'?'O agente consulta dados autorizados e não altera seu perfil ou registra refeições.':'Respostas baseadas em dados consultados. O assistente não altera dados, executa código ou envia mensagens.'}</p></form>
          </section>
        </div>
      </main>
    </div>
  </div>;
}
