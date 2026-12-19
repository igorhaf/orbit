"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { api, send } from "@/lib/api-client";
import { cardUrl } from "@/lib/view-helpers";
import { getProfileSimulation } from "@/lib/session";
import { usePluginAvailability } from "@/lib/plugin-availability";
import type { ExtensionDetail } from "./ExtensionPageBase";

type EncounterRow = {
  id: string;
  kind: string;
  title: string;
  state: string;
  revision: number;
  payload: Record<string, unknown>;
};

type ProfessionalRow = { id: string; kind: string; state: string; payload: { display_name?: string; code?: string } };
type WorkspaceAccess = { write?: boolean; writeKinds?: string[] };

type TabId = "history" | "followups" | "prescriptions";

const tabs: Array<{ id: TabId; label: string }> = [
  { id: "history", label: "Histórico de Consulta" },
  { id: "followups", label: "Tabela de acompanhamentos" },
  { id: "prescriptions", label: "Prescrições" },
];

const encounterStateLabel: Record<string, string> = {
  in_progress: "Em andamento",
  completed: "Finalizado sem assinatura",
};

export default function GastroPatientChart({
  detail,
  workspaceId,
}: {
  detail: ExtensionDetail;
  workspaceId: string;
}) {
  const router=useRouter();
  const availability=usePluginAvailability();
  const [tab, setTab] = useState<TabId>("history");
  const [encounters, setEncounters] = useState<EncounterRow[]>([]);
  const [professionals, setProfessionals] = useState<ProfessionalRow[]>([]);
  const [professionalId, setProfessionalId] = useState("");
  const [canStartEncounter, setCanStartEncounter] = useState(false);
  const [startingEncounter, setStartingEncounter] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cardBusy,setCardBusy]=useState(false);
  const [cardError,setCardError]=useState("");
  const canOpenFollowupCard=detail.record_permissions?.write===true&&availability.enabled('record-cards','plugin.record-cards.read')&&availability.enabled('record-cards','plugin.record-cards.write')&&!getProfileSimulation();

  async function openFollowupCard(){
    if(cardBusy||!canOpenFollowupCard)return;
    setCardBusy(true);setCardError('');
    try{
      const card=await send<{board_id:string;card_id:string}>(`/record-cards/gastro-clinic/records/${encodeURIComponent(detail.id)}`,'POST',{});
      router.push(cardUrl(card.board_id,card.card_id));
    }catch(cause){setCardError(cause instanceof Error?cause.message:'Não foi possível abrir o cartão de acompanhamento.');}
    finally{setCardBusy(false);}
  }

  useEffect(() => {
    let active = true;
    const root = `/extensions/gastro-clinic/workspaces/${encodeURIComponent(workspaceId)}`;
    Promise.all([
      api<EncounterRow[]>(`${root}/records?kind=encounter`),
      api<ProfessionalRow[]>(`${root}/records?kind=professional`),
      api<WorkspaceAccess>(`/extensions/gastro-clinic/workspaces/${encodeURIComponent(workspaceId)}/access`),
      api<{ is_root?: boolean; permissions?: string[] }>("/auth/me"),
    ])
      .then(([rows, staff, access, account]) => {
        if (!active) return;
        setError("");
        const activeStaff = staff.filter((row) => row.kind === "professional" && row.state === "active");
        setEncounters(rows.filter((row) => row.kind === "encounter" && row.payload.patient_id === detail.id));
        setProfessionals(activeStaff);
        setProfessionalId((current) => activeStaff.some((row) => row.id === current) ? current : activeStaff[0]?.id || "");
        const mayWrite = access.writeKinds?.includes("encounter") || account.is_root
          || account.permissions?.includes("plugin.gastro-clinic.encounter.write")
          || account.permissions?.includes("plugin.gastro-clinic.write");
        setCanStartEncounter(Boolean(mayWrite && !getProfileSimulation()));
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar os atendimentos autorizados.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [detail.id, workspaceId]);

  async function startEncounter() {
    if (!canStartEncounter || !professionalId || startingEncounter) return;
    setStartingEncounter(true);
    setError("");
    try {
      const created = await send<EncounterRow>(
        `/extensions/gastro-clinic/workspaces/${encodeURIComponent(workspaceId)}/records`,
        "POST",
        {
          kind: "encounter",
          title: "Atendimento",
          payload: { patient_id: detail.id, professional_id: professionalId },
          operation_key: crypto.randomUUID(),
        },
      );
      setEncounters((current) => [created, ...current.filter((row) => row.id !== created.id)]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível iniciar o atendimento.");
    } finally {
      setStartingEncounter(false);
    }
  }

  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const currentIndex = tabs.findIndex((item) => item.id === tab);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (currentIndex + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setTab(nextTab.id);
    document.getElementById(`gastro-chart-tab-${nextTab.id}`)?.focus();
  }

  return (
    <section className="space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4" aria-label="Prontuário da pessoa atendida">
      <div>
        <h3 className="text-lg font-semibold">Prontuário</h3>
        <p className="mt-1 text-sm text-[#9aa7b5]">Histórico e áreas documentadas no mapeamento iClinic. Os dados exibidos seguem o acesso concedido pela unidade/filial.</p>
      </div>
      <div role="tablist" aria-label="Áreas do prontuário" onKeyDown={handleTabKey} className="flex min-w-0 gap-2 overflow-x-auto border-b border-white/10">
        {tabs.map((item) => (
          <button
            key={item.id}
            id={`gastro-chart-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`gastro-chart-panel-${item.id}`}
            onClick={() => setTab(item.id)}
            className={`min-h-11 shrink-0 border-b-2 px-3 text-sm ${tab === item.id ? "border-cyan-400 text-white" : "border-transparent text-[#9aa7b5] hover:text-white"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "history" ? (
        <div id="gastro-chart-panel-history" role="tabpanel" aria-labelledby="gastro-chart-tab-history" className="space-y-3">
          {canOpenFollowupCard&&<div className="rounded-lg border border-white/10 bg-white/[0.02] p-3"><p className="text-sm font-medium">Cartão de acompanhamento</p><p className="mt-1 text-xs text-[#9aa7b5]">Use listas, tarefas, comentários, anexos e checklist para rotinas administrativas. O conteúdo clínico continua no prontuário e segue as permissões da unidade.</p>{cardError&&<p role="alert" className="mt-2 text-sm text-rose-300">{cardError}</p>}<button type="button" onClick={()=>void openFollowupCard()} disabled={cardBusy} className="mt-3 min-h-10 rounded bg-cyan-500 px-3 text-sm font-semibold text-[#071216] disabled:opacity-50">{cardBusy?'Preparando cartão…':'Abrir cartão de acompanhamento'}</button></div>}
          <div>
            <h4 className="font-medium">Atendimentos registrados</h4>
            <p className="text-sm text-[#9aa7b5]">O mapeamento confirma o início e a finalização sem assinatura. Esta lista não representa evoluções ou conteúdo clínico.</p>
          </div>
          {canStartEncounter && <div className="flex flex-wrap items-end gap-2 rounded-lg border border-white/10 bg-white/[0.02] p-3">
            <label className="min-w-56 flex-1 text-sm">Profissional ativo
              <select aria-label="Profissional para iniciar atendimento" value={professionalId} onChange={(event) => setProfessionalId(event.target.value)} disabled={startingEncounter || professionals.length === 0} className="mt-1 min-h-11 w-full rounded border border-white/15 bg-[#141b20] px-3 text-sm text-white">
                {professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.payload.display_name || professional.payload.code || "Profissional"}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => void startEncounter()} disabled={!professionalId || startingEncounter} className="min-h-11 rounded bg-cyan-500 px-4 text-sm font-semibold text-[#071216] disabled:cursor-not-allowed disabled:opacity-50">{startingEncounter ? "Iniciando…" : "Iniciar atendimento"}</button>
          </div>}
          {loading ? <p role="status" className="text-sm">Carregando registros autorizados…</p>
            : error ? <p role="alert" className="rounded border border-rose-400/40 bg-rose-400/10 p-3 text-sm">{error}</p>
              : encounters.length ? <ul className="space-y-2">
                {encounters.map((encounter) => (
                  <li key={encounter.id} className="rounded-lg border border-white/10 p-3">
                    <p className="font-medium">{encounterStateLabel[encounter.state] || encounter.state}</p>
                    <p className="mt-1 text-xs text-[#9aa7b5]">Registro versionado · versão {encounter.revision}</p>
                  </li>
                ))}
              </ul>
                : <p className="rounded-lg border border-white/10 p-3 text-sm text-[#9aa7b5]">Nenhum atendimento registrado para esta pessoa nesta unidade/filial.</p>}
        </div>
      ) : (
        <div
          id={`gastro-chart-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`gastro-chart-tab-${tab}`}
          className="rounded-lg border border-amber-300/20 bg-amber-300/[0.04] p-4"
        >
          <h4 className="font-medium">{tabs.find((item) => item.id === tab)?.label}</h4>
          <p className="mt-2 text-sm text-[#c4cbd2]">
            O mapeamento iClinic registrou esta área, mas não confirmou um fluxo funcional, seus campos ou regras de persistência. Ela permanece visível como parte do prontuário; não exibimos registros fictícios nem criamos ações clínicas por inferência.
          </p>
        </div>
      )}
    </section>
  );
}
