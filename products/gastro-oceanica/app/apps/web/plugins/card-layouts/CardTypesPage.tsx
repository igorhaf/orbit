'use client';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppHeader } from '@/components/ui';
import { api, send } from '@/lib/api-client';
import type { User } from '@/lib/api-contract';

type PluginCardType = { id: string; name: string; description?: string; pluginId: string; enabled: boolean };
type Setting = { type_id: string; scope_key: string; enabled: boolean };
type Config = { types: PluginCardType[]; settings: Setting[]; boards: Array<{ id: string; title: string }> };

export default function CardTypesPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [boardId, setBoardId] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(() => Promise.all([api<User>('/auth/me'), api<Config>('/card-types/config')]).then(([account, settings]) => {
    if (!account.is_root) { router.replace('/plugins'); return; }
    setUser(account); setConfig(settings); setError('');
  }).catch(reason => setError((reason as Error).message)), [router]);
  useEffect(() => { void load(); }, [load]);
  function setting(typeId: string) { return config?.settings.find(item => item.type_id === typeId && item.scope_key === (boardId || '*')); }
  async function save(typeId: string, enabled: boolean | null) {
    const key = `${boardId}:${typeId}`; setBusy(key); setError('');
    try {
      const next = await send<Config>('/card-types/config', 'PATCH', { typeId, enabled, ...(boardId ? { boardId } : {}) });
      setConfig(current => current ? { ...next, boards: current.boards } : next);
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(''); }
  }
  return <div className="min-h-screen bg-[#f7f8fa]">{user && <AppHeader user={user}/>}<main className="mx-auto w-full max-w-5xl space-y-5 p-4 sm:p-7">
    <header><button type="button" onClick={() => router.push('/plugins')} className="mb-3 min-h-11 text-sm font-semibold text-[#0c66e4] underline">← Plugins</button><h1 className="text-2xl font-bold">Recursos de cartão</h1><p className="mt-1 max-w-3xl text-sm text-[#626f86]">Disponibilidade de layouts contribuídos por plugins. Isso não classifica o cartão: Gestão e Desenvolvimento são facetas simultâneas e independentes.</p></header>
    {error && <p role="alert" className="rounded bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    {!config && !error && <p>Carregando recursos…</p>}
    {config && <>
      <label className="block rounded-lg border bg-white p-4 text-sm font-semibold">Aplicar disponibilidade em<select aria-label="Escopo dos recursos de cartão" value={boardId} onChange={event => setBoardId(event.target.value)} className="mt-2 min-h-11 w-full rounded border px-3 font-normal"><option value="">Todos os quadros</option>{config.boards.map(board => <option key={board.id} value={board.id}>{board.title}</option>)}</select></label>
      <div className="space-y-3">{config.types.map(type => { const override = boardId ? setting(type.id) : undefined; const enabled = override?.enabled ?? type.enabled; const key = `${boardId}:${type.id}`; return <section key={type.id} className="rounded-xl border bg-white p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-semibold">{type.name}</h2><p className="mt-1 font-mono text-xs text-[#626f86]">{type.pluginId} · {type.id}</p>{type.description && <p className="mt-2 text-sm text-[#626f86]">{type.description}</p>}{!type.enabled && <p role="status" className="mt-2 text-xs text-amber-700">Plugin ou dependência desativado; recurso indisponível até reativação.</p>}</div><label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" aria-label={`${enabled ? 'Desativar' : 'Ativar'} recurso ${type.name}${boardId ? ' neste quadro' : ' globalmente'}`} checked={enabled} disabled={busy === key || !type.enabled} onChange={event => void save(type.id, event.target.checked)}/>{enabled ? 'Disponível' : 'Indisponível'}{boardId && <span className="text-xs text-[#626f86]">{override ? '· específico deste quadro' : '· herdado'}</span>}</label></div>{boardId && override && <button type="button" disabled={busy === key} onClick={() => void save(type.id, null)} className="mt-3 min-h-11 text-sm font-semibold text-[#0c66e4] underline disabled:opacity-50">Usar disponibilidade global ({type.enabled ? 'disponível' : 'indisponível'})</button>}</section>; })}{!config.types.length && <p className="rounded-lg border border-dashed p-6 text-sm text-[#626f86]">Nenhum plugin habilitado contribui com layouts de cartão.</p>}</div>
    </>}
  </main></div>;
}
