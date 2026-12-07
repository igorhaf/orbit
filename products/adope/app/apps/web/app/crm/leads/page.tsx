'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Inbox, Mail, MapPin, RefreshCw } from 'lucide-react';
import { api, send } from '@/lib/api';
import { AppHeader } from '@/components/ui';

type Lead = { id: string; name: string; email: string; city: string; subject: string; message: string; status: 'new' | 'reviewed'; created_at: string; reviewed_at: string | null };
const subjectLabels: Record<string, string> = { 'encontrar-doula': 'Encontrar uma doula', associacao: 'Associação', formacao: 'Formação', contato: 'Contato' };

export default function CrmLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try { setLeads(await api<Lead[]>('/crm/leads')); setError(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os contatos.'); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  async function markReviewed(item: Lead) {
    setBusy(item.id);
    try { await send(`/crm/leads/${item.id}/review`, 'PATCH', {}); await load(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível atualizar o contato.'); }
    finally { setBusy(''); }
  }

  return <main className="min-h-screen bg-[#f7f8fa] text-[#172b4d]"><AppHeader user={null}/>
    <header className="border-b border-[#dfe1e6] bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-4">
      <div><Link href="/" className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[#626f86]"><ArrowLeft size={14}/>Voltar ao site</Link><h1 className="text-2xl font-bold">Contatos da ADOPE</h1><p className="text-sm text-[#626f86]">Pedidos enviados pelos formulários do site público.</p></div>
      <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-[#dfe1e6] bg-white px-3 py-2 text-sm font-semibold"><RefreshCw size={15}/>Atualizar</button>
    </div></header>
    <section className="mx-auto max-w-5xl space-y-3 px-5 py-6">
      <p className="rounded-lg border border-[#dfe1e6] bg-white p-3 text-xs text-[#626f86]">Os registros ficam no banco isolado do Adope e não disparam mensagens para a associação. Evite compartilhar dados pessoais fora dos fluxos autorizados.</p>
      {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
      {!error && leads.length === 0 && <div className="rounded-xl border border-dashed border-[#c1c7d0] bg-white px-6 py-12 text-center"><Inbox className="mx-auto mb-3 text-[#626f86]"/><h2 className="font-bold">Nenhum contato recebido</h2><p className="mt-1 text-sm text-[#626f86]">Novos pedidos enviados pelo site aparecerão aqui.</p></div>}
      {leads.map(item => <article key={item.id} className="rounded-xl border border-[#dfe1e6] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="text-xs font-bold uppercase tracking-wide text-[#626f86]">{subjectLabels[item.subject] || item.subject}</span><h2 className="mt-1 text-lg font-bold">{item.name}</h2></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.status === 'new' ? 'bg-[#e9f2ff] text-[#0747a6]' : 'bg-[#e3fcef] text-[#216e4e]'}`}>{item.status === 'new' ? 'Novo' : 'Revisado'}</span></div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#626f86]"><a className="inline-flex items-center gap-1.5" href={`mailto:${item.email}`}><Mail size={14}/>{item.email}</a><span className="inline-flex items-center gap-1.5"><MapPin size={14}/>{item.city}</span><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('pt-BR')}</time></div>
        <p className="mt-4 whitespace-pre-wrap text-sm leading-6">{item.message}</p>
        {item.status === 'new' && <button disabled={busy === item.id} onClick={() => void markReviewed(item)} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#dfe1e6] px-3 py-2 text-sm font-semibold disabled:opacity-60"><Check size={15}/>{busy === item.id ? 'Salvando…' : 'Marcar como revisado'}</button>}
      </article>)}
    </section>
  </main>;
}
