'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, History, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api-client';
import { compareCardRevisionSnapshots, type CardRevisionSnapshot } from '@/lib/card-revision-history';
import { Modal } from './modal';
import { JsonTreeComparison } from './json-tree-comparison';
import type { JsonValue } from '@/lib/json-tree-diff';

type CardRevision = { revision: number; snapshot: CardRevisionSnapshot; created_at: string };

export function CardRevisionHistory({ cardId, currentRevision }: { cardId: string; currentRevision?: number }) {
  const [open, setOpen] = useState(false);
  const [selectedDiff, setSelectedDiff] = useState<{ current: CardRevision; previous: CardRevision } | null>(null);
  const [requestRevision, setRequestRevision] = useState(0);
  const [beforeRevision, setBeforeRevision] = useState<number | null>(null);
  const [afterRevision, setAfterRevision] = useState<number | null>(null);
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
      {!loading && !error && items && items.length > 1 && <div className="mb-4 flex flex-wrap gap-2">
        <label className="text-sm">Anterior <select value={beforeRevision ?? items[1].revision} onChange={event => setBeforeRevision(Number(event.target.value))} className="ml-1 rounded border p-1">{items.map(item => <option key={item.revision} value={item.revision}>r{item.revision}</option>)}</select></label>
        <label className="text-sm">Atual <select value={afterRevision ?? items[0].revision} onChange={event => setAfterRevision(Number(event.target.value))} className="ml-1 rounded border p-1">{items.map(item => <option key={item.revision} value={item.revision}>r{item.revision}</option>)}</select></label>
        <button type="button" className="rounded border px-2 text-sm" onClick={() => {
          const before = beforeRevision ?? items[1].revision;
          const after = afterRevision ?? items[0].revision;
          const previous = items.find(item => item.revision === before);
          const current = items.find(item => item.revision === after);
          if (previous && current) setSelectedDiff({ previous, current });
        }}>Comparar versões</button>
      </div>}
      {!loading && !error && items && items.length > 0 && <ol className="space-y-3">
        {items.map((item, index) => {
          const previous = items[index + 1]?.snapshot;
          const changes = compareCardRevisionSnapshots(item.snapshot, previous);
          const date = new Date(item.created_at);
          return <li key={`${item.revision}:${item.created_at}`} className="border-l-2 border-[var(--orbit-accent)] pl-3 dark:border-[var(--orbit-accent-dark)]">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><strong className="text-sm">Revisão r{item.revision} · V{String(item.revision).padStart(3,'0')}</strong>{item.revision === currentRevision && <span className="rounded bg-[var(--orbit-accent-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--orbit-accent-deep)] dark:bg-[#2c333a] dark:text-[var(--orbit-accent-dark)]">Atual</span>}<time className="text-xs text-[#626f86] dark:text-[#b6c2cf]" dateTime={item.created_at}>{Number.isNaN(date.getTime()) ? item.created_at : date.toLocaleString('pt-BR')}</time></div>
            {previous ? changes.length > 0 ? <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-xs text-[#626f86] dark:text-[#b6c2cf]">{changes.length} campo(s) alterado(s)</span><button type="button" onClick={() => setSelectedDiff({ current: item, previous: items[index + 1]! })} className="min-h-9 rounded border border-[var(--orbit-accent)] px-2.5 text-xs font-semibold text-[var(--orbit-accent-deep)] dark:text-[var(--orbit-accent-dark)]">Ver diff completo</button></div> : <p className="mt-1 text-xs text-[#626f86] dark:text-[#b6c2cf]">Sem diferença nos campos exibidos.</p> : <p className="mt-1 text-xs text-[#626f86] dark:text-[#b6c2cf]">Revisão-base ou anterior ao limite das 100 versões exibidas; não há snapshot anterior para comparação.</p>}
          </li>;
        })}
      </ol>}
    </div>}
    {selectedDiff && <Modal wide title={`Diff · r${selectedDiff.previous.revision} → r${selectedDiff.current.revision}`} onClose={() => setSelectedDiff(null)}>
      <div className="max-h-[75vh] overflow-y-auto p-4 sm:p-6">
        <JsonTreeComparison before={selectedDiff.previous.snapshot as JsonValue} after={selectedDiff.current.snapshot as JsonValue}
          beforeLabel={`r${selectedDiff.previous.revision} · ${new Date(selectedDiff.previous.created_at).toLocaleString('pt-BR')}`}
          afterLabel={`r${selectedDiff.current.revision} · ${new Date(selectedDiff.current.created_at).toLocaleString('pt-BR')}`} />
      </div>
    </Modal>}
  </section>;
}
