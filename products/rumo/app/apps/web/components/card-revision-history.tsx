'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, History, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { compareCardRevisionSnapshots, type CardRevisionSnapshot } from '@/lib/card-revision-history';

type CardRevision = { revision: number; snapshot: CardRevisionSnapshot; created_at: string };

export function CardRevisionHistory({ cardId, currentRevision }: { cardId: string; currentRevision?: number }) {
  const [open, setOpen] = useState(false);
  const [requestRevision, setRequestRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; items?: CardRevision[]; error?: string } | null>(null);
  const requestKey = `${cardId}:${requestRevision}`;
  const isCurrentResult = result?.key === requestKey;
  const items = isCurrentResult ? result.items ?? null : null;
  const error = isCurrentResult ? result.error ?? '' : '';
  const loading = open && !isCurrentResult;

  useEffect(() => {
    if (!open) return;
    let active = true;
    void api<CardRevision[]>(`/cards/${cardId}/revisions`)
      .then(rows => { if (active) setResult({ key: requestKey, items: Array.isArray(rows) ? rows : [] }); })
      .catch(cause => { if (active) setResult({ key: requestKey, error: (cause as Error).message || 'Não foi possível carregar o histórico.' }); });
    return () => { active = false; };
  }, [cardId, open, requestKey]);

  function reload() {
    setOpen(true);
    setRequestRevision(value => value + 1);
  }

  return <section className="rounded-lg border border-[#dfe1e6] bg-white p-3 dark:border-[#80909d] dark:bg-[#22272b]">
    <button type="button" aria-expanded={open} aria-controls={`card-revision-history-${cardId}`} onClick={() => { if (!open) setRequestRevision(value => value + 1); setOpen(value => !value); }} className="flex min-h-11 w-full items-center gap-2 text-left text-sm font-semibold">
      <History size={16} aria-hidden="true"/><span className="flex-1">Histórico de alterações</span>{open ? <ChevronUp size={16} aria-hidden="true"/> : <ChevronDown size={16} aria-hidden="true"/>}
    </button>
    {open && <div id={`card-revision-history-${cardId}`} className="mt-2 border-t border-[#dfe1e6] pt-3 dark:border-[#80909d]">
      <p className="mb-3 text-xs leading-5 text-[#626f86] dark:text-[#b6c2cf]">Registra diferenças dos campos-base do cartão. Comentários, anexos, responsáveis, etiquetas, checklists e contexto têm seus próprios fluxos e não aparecem aqui.</p>
      {loading && <p role="status" className="text-sm">Carregando histórico…</p>}
      {error && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-[#ae2a19]"><span>{error}</span><button type="button" onClick={reload} className="inline-flex min-h-11 items-center gap-1 underline"><RefreshCw size={14}/> Tentar novamente</button></div>}
      {!loading && !error && items?.length === 0 && <p className="text-sm text-[#626f86]">Nenhuma revisão disponível.</p>}
      {!loading && !error && items && items.length > 0 && <ol className="space-y-3">
        {items.map((item, index) => {
          const previous = items[index + 1]?.snapshot;
          const changes = compareCardRevisionSnapshots(item.snapshot, previous);
          const date = new Date(item.created_at);
          return <li key={`${item.revision}:${item.created_at}`} className="border-l-2 border-[var(--orbit-accent)] pl-3 dark:border-[var(--orbit-accent-dark)]">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><strong className="text-sm">Revisão r{item.revision}</strong>{item.revision === currentRevision && <span className="rounded bg-[var(--orbit-accent-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--orbit-accent-deep)] dark:bg-[#2c333a] dark:text-[var(--orbit-accent-dark)]">Atual</span>}<time className="text-xs text-[#626f86] dark:text-[#b6c2cf]" dateTime={item.created_at}>{Number.isNaN(date.getTime()) ? item.created_at : date.toLocaleString('pt-BR')}</time></div>
            {previous ? changes.length > 0 ? <ul className="mt-2 space-y-2">{changes.map(change => <li key={change.key} className="text-xs"><span className="font-semibold">{change.label}</span><div className="mt-1 grid gap-1 sm:grid-cols-2"><p className="min-w-0 whitespace-pre-wrap break-words rounded bg-[#f1f2f4] p-2 dark:bg-[#2c333a]"><span className="font-semibold">Antes: </span>{change.before}</p><p className="min-w-0 whitespace-pre-wrap break-words rounded bg-[var(--orbit-accent-soft)] p-2 dark:bg-[#2c333a]"><span className="font-semibold">Depois: </span>{change.after}</p></div></li>)}</ul> : <p className="mt-1 text-xs text-[#626f86] dark:text-[#b6c2cf]">Sem diferença nos campos exibidos.</p> : <p className="mt-1 text-xs text-[#626f86] dark:text-[#b6c2cf]">Revisão-base ou anterior ao limite das 100 versões exibidas; não há snapshot anterior para comparação.</p>}
          </li>;
        })}
      </ol>}
    </div>}
  </section>;
}
