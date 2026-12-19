"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api-client";
import type { ExtensionDetail } from "./ExtensionPageBase";

type RecordRow = {
  id: string;
  kind: string;
  title: string;
  state: string;
  payload: Record<string, unknown>;
};

type PatientLink = { id: string; name: string; coverageState: string };

export default function GastroInsuranceProviderPatients({ provider, workspaceId }: {
  provider: ExtensionDetail;
  workspaceId: string;
}) {
  const [result, setResult] = useState<PatientLink[] | "unavailable" | null>(null);

  useEffect(() => {
    let active = true;
    const root = `/extensions/gastro-clinic/workspaces/${encodeURIComponent(workspaceId)}/records`;
    Promise.all([
      api<RecordRow[]>(`${root}?kind=patient_coverage`),
      api<RecordRow[]>(`${root}?kind=patient`),
    ]).then(([coverages, patients]) => {
      if (!active) return;
      const patientLinks = coverages
        .filter(row => row.kind === "patient_coverage" && row.payload.provider_id === provider.id
          && typeof row.payload.patient_id === "string")
        .flatMap(coverage => {
          const patientId = String(coverage.payload.patient_id);
          const patient = patients.find(row => row.id === patientId && row.kind === "patient");
          return patient ? [{ id: patient.id, name: String(patient.payload.display_name || patient.title), coverageState: coverage.state }] : [];
        });
      setResult(patientLinks);
    }).catch(() => { if (active) setResult("unavailable"); });
    return () => { active = false; };
  }, [provider.id, workspaceId]);

  return <section aria-label="Pacientes vinculados ao convênio" className="space-y-3 rounded-xl border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-surface,#fff)] p-4 text-[var(--orbit-text,#172b4d)]">
    <div>
      <h3 className="font-semibold">Pacientes vinculados</h3>
      <p className="mt-1 text-sm text-[var(--orbit-muted,#626f86)]">Pessoas com cobertura registrada para esta operadora na unidade selecionada.</p>
    </div>
    {result === null ? <p role="status" className="text-sm text-[var(--orbit-muted,#626f86)]">Carregando vínculos…</p>
      : result === "unavailable" ? <p role="status" className="text-sm text-[var(--orbit-muted,#626f86)]">Não foi possível consultar os pacientes vinculados.</p>
        : result.length ? <ul className="space-y-2">{result.map(patient => <li key={patient.id}>
          <Link href={`/extensions/gastro-clinic?${new URLSearchParams({ workspace: workspaceId, kind: "patient", view: "people", record: patient.id }).toString()}`} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-[var(--orbit-border,#dfe1e6)] px-3 py-2 text-sm hover:bg-[var(--orbit-surface-hover,var(--orbit-product-surface,#f5f8f6))]">
            <span className="font-medium">{patient.name}</span>
            <span className="shrink-0 text-[var(--orbit-muted,#626f86)]">{patient.coverageState === "active" ? "Cobertura ativa" : patient.coverageState === "inactive" ? "Cobertura inativa" : patient.coverageState}</span>
          </Link>
        </li>)}</ul>
          : <p className="rounded-lg border border-dashed border-[var(--orbit-border,#dfe1e6)] p-3 text-sm text-[var(--orbit-muted,#626f86)]">Nenhum paciente possui cobertura vinculada a esta operadora nesta unidade.</p>}
  </section>;
}
