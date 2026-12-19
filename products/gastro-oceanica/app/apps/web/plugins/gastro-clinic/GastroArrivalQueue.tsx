"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api-client";

type QueueResult = {
  date: string;
  total: number;
  rows: Array<{ id: string; workspaceId: string; startsAt: string; endsAt: string; unitName: string }>;
};

const pageSize = 20;
const timeFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Recife", hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Recife", weekday: "long", day: "2-digit", month: "long", year: "numeric" });

export function GastroArrivalQueue({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [response, setResponse] = useState<{ key: string; result?: QueueResult; error?: string } | null>(null);
  const [offset, setOffset] = useState(0);
  const requestKey = `${workspaceId}:${offset}`;

  useEffect(() => {
    let active = true;
    api<QueueResult>(`/gastro/sidebar/arrival-queue?unit=${encodeURIComponent(workspaceId)}&limit=${pageSize}&offset=${offset}`)
      .then(value => { if (active) setResponse({ key: requestKey, result: value }); })
      .catch(reason => { if (active) setResponse({ key: requestKey, error: (reason as Error).message }); });
    return () => { active = false; };
  }, [offset, requestKey, workspaceId]);

  const currentResponse = response?.key === requestKey ? response : null;
  const result = currentResponse?.result || null;
  const error = currentResponse?.error || "";
  const loading = !currentResponse;
  const dayLabel = result ? dateFormat.format(new Date(`${result.date}T12:00:00-03:00`)) : "";
  return <section aria-label="Fila administrativa de chegadas" className="space-y-3 rounded-xl border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-surface,#fff)] p-4 text-[var(--orbit-text,#172b4d)]">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--orbit-brand-strong,#124e50)]">Recepção</p>
        <h2 className="mt-1 text-lg font-semibold">Chegadas de hoje</h2>
        {result && <p className="text-sm text-[var(--orbit-muted,#626f86)]">{dayLabel} · ordenadas pelo horário agendado</p>}
      </div>
      {result && <span className="rounded-full bg-[var(--orbit-product-surface,#f5f8f6)] px-3 py-1 text-sm font-semibold">{result.total} aguardando</span>}
    </div>
    <p className="text-xs text-[var(--orbit-muted,#626f86)]">A ordem é apenas pelo horário marcado; não representa prioridade clínica.</p>
    {loading ? <p role="status" className="text-sm">Carregando chegadas…</p>
      : error ? <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>
      : !result?.rows.length ? <p className="rounded border border-dashed p-3 text-sm text-[var(--orbit-muted,#626f86)]">Nenhum agendamento está aguardando atendimento nesta unidade hoje.</p>
      : <ul className="divide-y divide-[var(--orbit-border,#dfe1e6)]">
        {result.rows.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <p className="font-semibold">{timeFormat.format(new Date(item.startsAt))}–{timeFormat.format(new Date(item.endsAt))}</p>
            <p className="text-xs text-[var(--orbit-muted,#626f86)]">Agendamento aguardando · {item.unitName}</p>
          </div>
          <button type="button" className="min-h-10 rounded-lg border border-[var(--orbit-border,#dfe1e6)] px-3 text-sm font-semibold text-[var(--orbit-brand-strong,#124e50)] hover:bg-[var(--orbit-product-surface,#f5f8f6)]"
            onClick={() => router.push(`/extensions/gastro-clinic?${new URLSearchParams({ workspace: item.workspaceId, kind: "appointment", record: item.id }).toString()}`)}>
            Abrir agendamento
          </button>
        </li>)}
      </ul>}
    {result && result.total > pageSize && <nav aria-label="Paginação da fila" className="flex items-center justify-between border-t border-[var(--orbit-border,#dfe1e6)] pt-3 text-sm">
      <span>{offset + 1}–{Math.min(offset + pageSize, result.total)} de {result.total}</span>
      <div className="flex gap-2">
        <button type="button" disabled={offset === 0 || loading} onClick={() => setOffset(value => Math.max(0, value - pageSize))} className="min-h-10 rounded-lg border px-3 disabled:opacity-50">Anterior</button>
        <button type="button" disabled={offset + pageSize >= result.total || loading} onClick={() => setOffset(value => value + pageSize)} className="min-h-10 rounded-lg border px-3 disabled:opacity-50">Próxima</button>
      </div>
    </nav>}
  </section>;
}
