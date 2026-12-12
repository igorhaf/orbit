"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

type ScheduleBlock = {
  id: string;
  state: string;
  payload: Record<string, unknown>;
};
type Professional = {
  id: string;
  title: string;
  state: string;
  payload: Record<string, unknown>;
};

function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function blockTime(block: ScheduleBlock) {
  if (block.payload.all_day === true) return "Dia inteiro";
  const start = typeof block.payload.starts_at === "string" ? new Date(block.payload.starts_at) : null;
  const end = typeof block.payload.ends_at === "string" ? new Date(block.payload.ends_at) : null;
  if (!start || !end || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return "Horário indisponível";
  const format = (value: Date) => value.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${format(start)}–${format(end)}`;
}

export default function GastroScheduleBlocksCalendar({
  blocks,
  professionals,
  canCreate,
  onCreateDay,
  onOpenBlock,
}: {
  blocks: ScheduleBlock[];
  professionals: Professional[];
  canCreate: boolean;
  onCreateDay: (date: Date) => void;
  onOpenBlock: (id: string) => void;
}) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const dates = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
    return Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
  }, [month]);
  const today = dayKey(new Date());
  const professionalName = (id: unknown) => {
    if (typeof id !== "string") return "Profissional";
    const record = professionals.find((item) => item.id === id);
    const name = record?.payload.display_name || record?.payload.name || record?.title;
    return typeof name === "string" && name.trim() ? name : "Profissional";
  };
  const blocksForDay = (day: Date) => {
    const from = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
    const until = from + 24 * 60 * 60 * 1000;
    return blocks.filter((block) => {
      const start = typeof block.payload.starts_at === "string" ? Date.parse(block.payload.starts_at) : NaN;
      const end = typeof block.payload.ends_at === "string" ? Date.parse(block.payload.ends_at) : NaN;
      return Number.isFinite(start) && Number.isFinite(end) && start < until && end > from;
    }).sort((a, b) => String(a.payload.starts_at).localeCompare(String(b.payload.starts_at)));
  };

  return (
    <section aria-label="Calendário de bloqueios de horário" className="space-y-4 rounded-xl border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-surface,#fff)] p-4 text-[var(--orbit-text,#172b4d)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Calendário de bloqueios</h2>
          <p className="mt-1 text-sm text-[var(--orbit-muted,#626f86)]">Escolha um dia para registrar uma indisponibilidade e informar o profissional e o horário.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Mês anterior" onClick={() => setMonth((value) => new Date(value.getFullYear(), value.getMonth() - 1, 1))} className="min-h-11 min-w-11 rounded-lg border border-[var(--orbit-border,#dfe1e6)] p-2"><ChevronLeft size={18} /></button>
          <strong aria-live="polite" className="min-w-36 text-center capitalize">{month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</strong>
          <button type="button" aria-label="Próximo mês" onClick={() => setMonth((value) => new Date(value.getFullYear(), value.getMonth() + 1, 1))} className="min-h-11 min-w-11 rounded-lg border border-[var(--orbit-border,#dfe1e6)] p-2"><ChevronRight size={18} /></button>
          <button type="button" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))} className="min-h-11 rounded-lg border border-[var(--orbit-border,#dfe1e6)] px-3 text-sm font-semibold">Hoje</button>
        </div>
      </div>

      <aside className="rounded-lg border border-dashed border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-product-surface,#f5f8f6)] p-3 text-sm">
        <strong>Exemplo ilustrativo · não registrado</strong>
        <p className="mt-1">Indisponibilidade administrativa · 09:00–12:00. O exemplo não cria um bloqueio; escolha uma data no calendário para preencher e salvar os dados reais.</p>
      </aside>

      {!canCreate && <p role="status" className="text-sm text-[var(--orbit-muted,#626f86)]">Seu perfil pode consultar os bloqueios, mas não tem permissão para criar novos.</p>}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[42rem]">
          <div className="grid grid-cols-7 border-b border-[var(--orbit-border,#dfe1e6)] text-center text-xs font-semibold text-[var(--orbit-muted,#626f86)]">
            {(["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]).map((day) => <div key={day} className="px-2 py-3">{day}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {dates.map((date) => {
              const key = dayKey(date);
              const entries = blocksForDay(date);
              return (
                <article key={key} aria-label={date.toLocaleDateString("pt-BR", { dateStyle: "full" })} className={`min-h-32 min-w-0 border-b border-r border-[var(--orbit-border,#dfe1e6)] p-1.5 sm:p-2 ${date.getMonth() === month.getMonth() ? "" : "opacity-50"}`}>
                  <div className="mb-1 flex items-center justify-between gap-1">
                    <span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full text-sm ${key === today ? "bg-[var(--orbit-brand,#176d70)] font-bold text-white" : ""}`}>{date.getDate()}</span>
                    {canCreate && <button type="button" aria-label={`Criar bloqueio em ${date.toLocaleDateString("pt-BR")}`} title="Criar bloqueio neste dia" onClick={() => onCreateDay(date)} className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-md text-[var(--orbit-brand-strong,#124e50)] hover:bg-[var(--orbit-product-surface,#f5f8f6)]"><Plus size={16} /></button>}
                  </div>
                  <div className="space-y-1">
                    {entries.map((block) => {
                      const description = typeof block.payload.description === "string" ? block.payload.description.trim() : "";
                      const name = professionalName(block.payload.professional_id);
                      const time = blockTime(block);
                      return (
                        <button key={block.id} type="button" onClick={() => onOpenBlock(block.id)} aria-label={`${time}, ${name}${description ? `, ${description}` : ""}${block.state === "cancelled" ? ", cancelado" : ""}`} className={`block w-full min-w-0 rounded px-1.5 py-1 text-left text-[11px] leading-tight ${block.state === "cancelled" ? "bg-[var(--orbit-product-surface,#f5f8f6)] text-[var(--orbit-muted,#626f86)] line-through" : "bg-[var(--orbit-brand,#176d70)]/10 text-[var(--orbit-brand-strong,#124e50)]"}`}>
                          <span className="block truncate font-semibold">{time}</span>
                          <span className="block truncate">{name}</span>
                          {description && <span className="block truncate">{description}</span>}
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
      <p className="text-xs text-[var(--orbit-muted,#626f86)]">Os bloqueios são conferidos contra a agenda antes de salvar. O calendário mostra horários já registrados nesta unidade.</p>
    </section>
  );
}
