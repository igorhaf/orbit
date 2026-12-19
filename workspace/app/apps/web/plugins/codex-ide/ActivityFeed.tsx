'use client';

import {useEffect,useState} from 'react';
import {Activity,AlertCircle,CheckCircle2,LoaderCircle} from 'lucide-react';
import {api} from '@/lib/api-client';

type Entry={id:string;kind:string;title:string;status:string;updatedAt:string};
const labels:Record<string,string>={
  queued:'Na fila',running:'Executando',waiting_answer:'Aguardando resposta',success:'Concluído',
  captured:'Capturado',failed:'Falhou',error:'Erro',cancelled:'Cancelado',denied:'Negado',
  request_received:'Recebido',authorized:'Autorizado',response_prepared:'Resposta preparada',
  response_emitted:'Resposta emitida',delivery_unverified:'Entrega pendente',bridge_created:'Conexão criada',
  closed:'Encerrado',revoked:'Revogado',
};

export function ActivityFeed(){
  const [items,setItems]=useState<Entry[]|null>(null),[error,setError]=useState('');
  useEffect(()=>{
    let mounted=true,inFlight=false;
    const refresh=async()=>{
      if(inFlight)return;
      inFlight=true;
      try{
        const result=await api<Entry[]>('/codex-ide/activity');
        if(mounted){setItems(result);setError('');}
      }catch(failure){if(mounted)setError((failure as Error).message);}
      finally{inFlight=false;}
    };
    void refresh();
    const timer=window.setInterval(()=>void refresh(),2000);
    return ()=>{mounted=false;window.clearInterval(timer);};
  },[]);
  return <div className="ci-activity-feed">
    <div className="ci-activity-summary"><div><Activity size={17}/><span>Trânsito de IA</span></div></div>
    {error&&<p className="ci-activity-error" role="alert">{error}</p>}
    {!items&&!error&&<p className="ci-activity-empty">Carregando atividade…</p>}
    {items?.length===0&&!error&&<p className="ci-activity-empty">Nenhuma atividade recente de IA.</p>}
    <div className="ci-activity-list">{items?.map(item=>{
      const active=item.status==='running',failed=['error','failed','denied'].includes(item.status);
      const Icon=active?LoaderCircle:failed?AlertCircle:CheckCircle2;
      return <article key={item.id} className="ci-activity-item">
        <span className={`ci-activity-icon ${active?'is-active':failed?'is-error':'is-done'}`}><Icon size={15}/></span>
        <div className="ci-activity-copy">
          <div className="ci-activity-title"><strong>{item.title}</strong><span>{labels[item.status]||'Estado registrado'}</span></div>
          <time className="ci-activity-meta" dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleString('pt-BR')}</time>
        </div>
      </article>;
    })}</div>
  </div>;
}
