"use client";

import { useEffect, useState } from "react";
import type { ExtensionDetail } from "./ExtensionPageBase";
import { encounterElapsedMs, formatEncounterElapsed } from "./encounter-timer";

export default function EncounterTimer({ detail }: { detail: ExtensionDetail }) {
  const running = detail.state === "in_progress";
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running, detail.id]);

  const elapsed = encounterElapsedMs(detail.versions, detail.state, now);
  return (
    <section aria-label="Tempo do atendimento" className="rounded-xl border border-[var(--gastro-border,#d8e2e5)] bg-[var(--gastro-surface,#ffffff)] p-4">
      <p className="text-sm text-[var(--gastro-muted,#52646b)]">Tempo desde o início registrado</p>
      {elapsed === null ? (
        <p role="status" className="mt-1 text-sm">Temporizador indisponível para este registro.</p>
      ) : (
        <output aria-label={`Tempo desde o início: ${formatEncounterElapsed(elapsed)}`} className="mt-1 block font-mono text-2xl font-semibold tabular-nums">
          {formatEncounterElapsed(elapsed)}
        </output>
      )}
      <p className="mt-1 text-xs text-[var(--gastro-muted,#52646b)]">Indicador administrativo local; não representa duração clínica, cobrança ou produtividade.</p>
    </section>
  );
}
