"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api, send, authenticatedBlob } from "@/lib/api-client";
import type { User } from "@/lib/api-contract";
import {Modal} from "@/components/modal";
import {AccessShell} from "@/components/access-shell";
import {accessInput as input, accessButton as button, accessPanel as panel} from "@/lib/access-styles";
import SchemaFields, { Schema, fieldAccessPayload, fieldAccessState, fieldLabel } from "../records/SchemaFields";
import { editableRecordKindIds, writableRecordKindIds } from "../records/record-write-access";
import { useGastroUnits } from "@/components/gastro-units";
import { GastroArrivalQueue } from "./GastroArrivalQueue";

type Kind = {
  id: string;
  label: string;
  schema: Schema;
  initial: string;
  serverCreated?: boolean;
  stateLabels?: Record<string, string>;
  hiddenTransitions?: string[];
  searchableFields?: string[];
  titlePolicy?: { mode: "fixed"; value: string; displayField?: string };
  fieldAccess?: Record<string, { read: string; write: string }>;
  templatePreview?: { fields: string[]; tokens: Record<string, string> };
  relatedRecordKinds?: Array<{ pluginId: string; kind: string; label: string }>;
  personalOwnerField?: string;
  selfServiceCreate?: boolean;
  detailActions?: Array<{
    id: string;
    label: string;
    retryLabel?: string;
    description?: string;
    states: string[];
    permission: "write" | "publish";
    path?: string;
    ownsTransitions?: boolean;
    when?: Record<string, string | number | boolean | null>;
    transition?: {
      state: string;
      reason?: string;
      reasonChoices?: Array<{ value: string; label: string }>;
      noOpValue?: string;
      noOpLabel?: string;
      confirmation?: string;
    };
    download?: { recordIdField: string; revisionField: string; fileNameField: string; path: string };
  }>;
  immutable?: string[];
  example: Record<string, unknown>;
};
function recordsUrl(pluginId: string, workspaceId: string, search = "", kind = "", relationField = "", relationIds: string[] = []) {
  const query = new URLSearchParams();
  if (search.trim()) query.set("q", search.trim());
  if (kind) query.set("kind", kind);
  if (relationField && relationIds.length) {
    query.set("link_field", relationField);
    relationIds.forEach(value => query.append("link_id", value));
  }
  const suffix = query.toString();
  return `/extensions/${pluginId}/workspaces/${encodeURIComponent(workspaceId)}/records${suffix ? `?${suffix}` : ""}`;
}
function isValidCpfValue(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!/^\d{11}$/.test(digits) || /^([0-9])\1{10}$/.test(digits)) return false;
  const checkDigit = (base: string, weight: number) => {
    const sum = [...base].reduce((total, digit, index) => total + Number(digit) * (weight - index), 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return checkDigit(digits.slice(0, 9), 10) === Number(digits[9])
    && checkDigit(digits.slice(0, 10), 11) === Number(digits[10]);
}
function recordKindsInSchema(schema: Schema): string[] {
  const result = new Set<string>();
  const visit = (current: Schema) => {
    if (current.recordKind) result.add(current.recordKind);
    if (current.items) visit(current.items);
    Object.values(current.properties || {}).forEach(visit);
  };
  visit(schema);
  return [...result];
}
function pathValue(source: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined, source);
}
function previewTemplate(value: string, tokens: Record<string, string>) {
  return value.replace(/#[a-z_]+#/gi, token => tokens[token] ?? token);
}
function fillActionPath(path: string, values: Record<string, string | number>) {
  return path.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`A ação exige o valor ${key}.`);
    return encodeURIComponent(String(value));
  });
}
type Plugin = {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  kinds: Kind[];
};
export type ExtensionSummaryCard = { kind: string; label: string; states?: string[]; audience?: "staff" | "member" };
type Workspace = { id: string; name: string };
type RecordRow = {
  id: string;
  kind: string;
  workspace_id?: string;
  title: string;
  state: string;
  revision: number;
  created_at?: string;
  payload: Record<string, unknown>;
};

function RecordDetailSurface({modal,title,onClose,children}:{modal:boolean;title:string;onClose:()=>void;children:ReactNode}){
  const content=<section className={`${panel} min-w-0`}>{children}</section>;
  return modal?<Modal extraWide title={title} onClose={onClose}>{content}</Modal>:content;
}
function patientActivityDate(value: unknown, withTime: boolean) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    return withTime ? "Data e hora indisponíveis" : "Data de registro indisponível";
  }
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    ...(withTime ? { timeStyle: "short" } : {}),
  });
}

function PatientProfessionals({ workspace, patientId }: { workspace: string; patientId: string }) {
  const [result, setResult] = useState<Array<{ id: string; name: string }> | "unavailable" | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<RecordRow[]>(recordsUrl("gastro-clinic", workspace, "", "encounter")),
      api<RecordRow[]>(recordsUrl("gastro-clinic", workspace, "", "professional")),
    ]).then(([encounters, professionals]) => {
      if (!active) return;
      const professionalIds = [...new Set(encounters
        .filter(row => row.workspace_id === workspace && row.kind === "encounter"
          && row.state === "completed" && row.payload.patient_id === patientId
          && typeof row.payload.professional_id === "string")
        .map(row => String(row.payload.professional_id)))];
      const names = professionalIds.map(id => {
        const professional = professionals.find(row => row.id === id && row.kind === "professional");
        const name = typeof professional?.payload.display_name === "string" && professional.payload.display_name.trim()
          ? professional.payload.display_name
          : typeof professional?.payload.code === "string" ? professional.payload.code : "Profissional indisponível para este perfil";
        return { id, name };
      });
      setResult(names);
    }).catch(() => { if (active) setResult("unavailable"); });
    return () => { active = false; };
  }, [workspace, patientId]);

  return <section aria-label="Profissionais das consultas concluídas" className="rounded-lg border border-[var(--orbit-border,#dfe1e6)] p-3">
    <h4 className="font-semibold">Profissionais no histórico de consultas</h4>
    {result === null ? <p role="status" className="mt-1 text-sm text-[var(--orbit-muted,#626f86)]">Carregando profissionais…</p>
      : result === "unavailable" ? <p role="status" className="mt-1 text-sm text-[var(--orbit-muted,#626f86)]">Não foi possível consultar os vínculos do histórico.</p>
        : result.length ? <ul className="mt-2 flex flex-wrap gap-2">{result.map(professional => <li key={professional.id} className="rounded-full border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-product-surface,#f5f8f6)] px-3 py-1 text-sm">{professional.name}</li>)}</ul>
          : <p className="mt-1 text-sm text-[var(--orbit-muted,#626f86)]">Nenhum profissional identificado no histórico de consultas concluídas.</p>}
  </section>;
}

function PatientCoverages({ workspace, patientId }: { workspace: string; patientId: string }) {
  const [result, setResult] = useState<Array<{ id: string; providerId: string; providerName: string; planName: string; state: string }> | "unavailable" | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<RecordRow[]>(recordsUrl("gastro-clinic", workspace, "", "patient_coverage")),
      api<RecordRow[]>(recordsUrl("gastro-clinic", workspace, "", "insurance_provider")),
      api<RecordRow[]>(recordsUrl("gastro-clinic", workspace, "", "insurance_plan")),
    ]).then(([coverages, providers, plans]) => {
      if (!active) return;
      const items = coverages.filter(row => row.kind === "patient_coverage" && row.payload.patient_id === patientId)
        .flatMap(coverage => {
          const providerId = typeof coverage.payload.provider_id === "string" ? coverage.payload.provider_id : "";
          const provider = providers.find(row => row.id === providerId && row.kind === "insurance_provider");
          if (!provider) return [];
          const planId = typeof coverage.payload.plan_id === "string" ? coverage.payload.plan_id : "";
          const plan = plans.find(row => row.id === planId && row.kind === "insurance_plan");
          return [{ id: coverage.id, providerId, providerName: String(provider.payload.name || provider.title), planName: plan ? String(plan.payload.name || plan.title) : "", state: coverage.state }];
        });
      setResult(items);
    }).catch(() => { if (active) setResult("unavailable"); });
    return () => { active = false; };
  }, [workspace, patientId]);

  return <section aria-label="Convênios e coberturas do paciente" className="rounded-lg border border-[var(--orbit-border,#dfe1e6)] p-3">
    <h4 className="font-semibold">Convênios e coberturas</h4>
    {result === null ? <p role="status" className="mt-1 text-sm text-[var(--orbit-muted,#626f86)]">Carregando convênios…</p>
      : result === "unavailable" ? <p role="status" className="mt-1 text-sm text-[var(--orbit-muted,#626f86)]">Não foi possível consultar as coberturas.</p>
        : result.length ? <ul className="mt-2 space-y-2">{result.map(coverage => <li key={coverage.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--orbit-border,#dfe1e6)] px-3 py-2 text-sm">
          <span><Link href={`/extensions/gastro-clinic?${new URLSearchParams({ workspace, kind: "insurance_provider", record: coverage.providerId }).toString()}`} className="font-medium text-[var(--orbit-brand-strong,#124e50)] hover:underline">{coverage.providerName}</Link>{coverage.planName && <span className="block text-[var(--orbit-muted,#626f86)]">{coverage.planName}</span>}</span>
          <span className="text-[var(--orbit-muted,#626f86)]">{coverage.state === "active" ? "Ativa" : coverage.state === "inactive" ? "Inativa" : coverage.state}</span>
        </li>)}</ul>
          : <p className="mt-1 text-sm text-[var(--orbit-muted,#626f86)]">Nenhum convênio associado a este paciente.</p>}
  </section>;
}

function PatientActivity({ workspace, patientId, activityKinds, professionals, includeEncounterHistory = true }: {
  workspace: string;
  patientId: string;
  activityKinds: Kind[];
  professionals: RecordRow[];
  includeEncounterHistory?: boolean;
}) {
  return (
    <div className={includeEncounterHistory ? "grid gap-4 xl:grid-cols-2" : "space-y-4"}>
      {includeEncounterHistory && <PatientActivitySection workspace={workspace} patientId={patientId} kind="encounter"
        labels={activityKinds.find(item => item.id === "encounter")?.stateLabels} professionals={professionals} />}
      <PatientActivitySection workspace={workspace} patientId={patientId} kind="appointment"
        labels={activityKinds.find(item => item.id === "appointment")?.stateLabels} professionals={professionals} />
    </div>
  );
}

function PatientActivitySection({ workspace, patientId, kind, labels, professionals }: {
  workspace: string;
  patientId: string;
  kind: "encounter" | "appointment";
  labels?: Record<string, string>;
  professionals: RecordRow[];
}) {
  const [result, setResult] = useState<{ rows: RecordRow[]; limited: boolean } | "unavailable" | null>(null);
  const isHistory = kind === "encounter";

  useEffect(() => {
    let active = true;
    void api<RecordRow[]>(recordsUrl("gastro-clinic", workspace, "", kind))
      .then((rows) => {
        if (!active) return;
        setResult({
          rows: rows.filter(row =>
            row.workspace_id === workspace && row.kind === kind
            && row.payload.patient_id === patientId
            && (!isHistory || row.state === "completed")),
          limited: rows.length >= 100,
        });
      })
      .catch(() => { if (active) setResult("unavailable"); });
    return () => { active = false; };
  }, [workspace, patientId, kind, isHistory]);

  return (
    <section className="min-w-0 space-y-2 rounded-xl border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-surface,#fff)] text-[var(--orbit-text,#172b4d)] p-4">
      <h3 className="font-semibold">{isHistory ? "Histórico de consultas" : "Agendamentos"}</h3>
      {result === null ? (
        <p role="status" className="text-sm text-[var(--orbit-muted,#626f86)]">Carregando…</p>
      ) : result === "unavailable" ? (
        <p role="status" className="text-sm text-[var(--orbit-muted,#626f86)]">
          {isHistory ? "Não foi possível consultar o histórico." : "Não foi possível consultar os agendamentos."}
        </p>
      ) : (
        <>
          {result.rows.length > 0 ? (
            <>
              <p className="text-sm text-[var(--orbit-muted,#626f86)]">
                {result.rows.length} {isHistory
                  ? (result.rows.length === 1 ? "consulta concluída" : "consultas concluídas")
                  : (result.rows.length === 1 ? "agendamento" : "agendamentos")}
              </p>
              <ul className="space-y-2">
                {result.rows.map(row => {
                  const query = new URLSearchParams({ workspace, kind, record: row.id });
                  const professionalId = typeof row.payload.professional_id === "string" ? row.payload.professional_id : "";
                  const professional = professionals.find(item => item.id === professionalId);
                  return (
                    <li key={row.id}>
                      <Link href={`/extensions/gastro-clinic?${query}`} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-[var(--orbit-border,#dfe1e6)] px-3 py-2 text-sm hover:bg-[var(--orbit-surface-hover,var(--orbit-product-surface,#f5f8f6))]">
                        <span className="min-w-0">
                          <strong className="block truncate">{row.title || (isHistory ? "Consulta" : "Agendamento")}</strong>
                          <span className="block text-[var(--orbit-muted,#626f86)]">{patientActivityDate(isHistory ? row.created_at : row.payload.starts_at, !isHistory)}</span>
                          <span className="block text-[var(--orbit-muted,#626f86)]">Profissional: {professional?.title || "não vinculado"}</span>
                        </span>
                        <span className="text-[var(--orbit-muted,#626f86)]">
                          {labels?.[row.state] || "Estado indisponível"}{isHistory && ` · versão ${row.revision}`}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-[var(--orbit-border,#dfe1e6)] px-3 py-3 text-sm text-[var(--orbit-muted,#626f86)]">
              {isHistory ? "Nenhuma consulta concluída nos registros disponíveis." : "Nenhum agendamento nos registros disponíveis."}
            </p>
          )}
          {result.limited && <p className="text-xs text-[var(--orbit-muted,#626f86)]">A busca considera até 100 registros recentes deste tipo na unidade.</p>}
        </>
      )}
    </section>
  );
}
type RelatedRecordRow = RecordRow & { pluginId: string; targetLabel: string };
type RecordCount = { kind: string; state: string; count: number };
type Detail = RecordRow & {
  next_states: string[];
  validation_issues?: Array<{ severity: "error" | "warning"; code: string; path: string; message: string }>;
  record_permissions?: { write: boolean; publish: boolean };
  versions: Array<{
    revision: number;
    state: string;
    reason: string;
    created_at: string;
    payload: Record<string, unknown>;
  }>;
  links: Array<{
    target_record_id: string;
    target_revision: number;
    relation: string;
  }>;
};
export type ExtensionDetail = Detail;
type Integrity = {
  valid: boolean;
  events: number;
  protected_since: string | null;
  recent: Array<{
    sequence_number: number;
    action: string;
    created_at: string;
    event_hash: string;
  }>;
};
function operationKey() {
  const data = crypto.getRandomValues(new Uint8Array(16));
  data[6] = (data[6] & 15) | 64;
  data[8] = (data[8] & 63) | 128;
  const hex = Array.from(data, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
const stateLabel = (state: string, labels?: Record<string, string>) =>
  labels?.[state] ||
  ({
    draft: "Rascunho",
    published: "Publicado",
    received: "Recebido",
    identity_verification: "Verificar identidade",
    triage: "Triagem",
    in_review: "Em análise",
    response_ready: "Resposta pronta",
    completed: "Concluído",
    blocked: "Bloqueado",
    open: "Aberto",
    resolved: "Resolvido",
    dismissed: "Arquivado",
    submitted: "Enviado",
    active: "Ativo",
    responded: "Respondido",
    returned: "Devolvido",
    running: "Em contagem",
    paused: "Pausado",
  })[state] || state;
export default function ExtensionPage({ pluginId, workspaceId, recordId, embedded=false, onChanged, summaryCards=[], detailAdornment }: { pluginId: string; workspaceId?:string;recordId?:string;embedded?:boolean;onChanged?:()=>Promise<void>;summaryCards?:ExtensionSummaryCard[];detailAdornment?:(detail:Detail, workspaceId?:string)=>ReactNode }) {
  const unitContext = useGastroUnits();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<User | null>(null),
    [plugin, setPlugin] = useState<Plugin | null>(null),
    [spaces, setSpaces] = useState<Workspace[]>([]),
    [workspace, setWorkspace] = useState("");
  const [workspaceAccess, setWorkspaceAccess] = useState<{ write: boolean; publish: boolean; writeKinds?: string[] }>({
    write: false,
    publish: false,
    writeKinds: [],
  });
  const [accessWorkspace, setAccessWorkspace] = useState("");
  const [rows, setRows] = useState<RecordRow[]>([]),
    [referenceRowsSnapshot, setReferenceRowsSnapshot] = useState<{ key: string; rows: RecordRow[] }>({ key: "", rows: [] }),
    [recordCounts, setRecordCounts] = useState<RecordCount[]>([]),
    [detail, setDetail] = useState<Detail | null>(null),
    [patientChartView, setPatientChartView] = useState(false),
    [kind, setKind] = useState(""),
    [editing, setEditing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [encounterPage, setEncounterPage] = useState(1);
  const [relationValues, setRelationValues] = useState<Record<string, string[]>>({});
  const requestedKind = searchParams.get("kind") || "";
  const requestedCreate = searchParams.get("create") === "1";
  const requestedRecord = recordId || searchParams.get("record") || "";
  const requestedWorkspaceParam = searchParams.get("workspace") || "";
  const kindFilter = plugin?.kinds.some((item) => item.id === requestedKind) ? requestedKind : "";
  const patientDirectoryMode = pluginId === "gastro-clinic" && kindFilter === "patient" && searchParams.get("view") === "people";
  const gastroPageIdentity: Record<string, { title: string; subtitle: string }> = {
    patient: { title: "Prontuários", subtitle: "Consulte e mantenha os prontuários cadastrados na unidade ativa." },
    appointment: { title: "Agendamentos", subtitle: "Consulte os horários registrados e organize os agendamentos da unidade." },
    schedule_block: { title: "Bloqueios de horário", subtitle: "Registre dias e horários em que a agenda de um profissional ficará indisponível." },
    professional: { title: "Profissionais", subtitle: "Consulte e mantenha os cadastros dos profissionais vinculados à unidade." },
    team_catalog: { title: "Equipes", subtitle: "Consulte e organize os cadastros de equipes da unidade." },
    professional_schedule: { title: "Disponibilidade profissional", subtitle: "Configure os dias e horários de atendimento informados para cada profissional." },
    contact: { title: "Contatos auxiliares", subtitle: "Consulte os contatos cadastrados para uso administrativo nos registros." },
    specialty: { title: "Especialidades", subtitle: "Mantenha a lista de especialidades disponível para os cadastros da unidade." },
    service_catalog: { title: "Procedimentos e serviços", subtitle: "Consulte e mantenha o catálogo administrativo de procedimentos e serviços." },
    insurance_provider: { title: "Convênios e operadoras", subtitle: "Consulte e mantenha os convênios e operadoras cadastrados." },
    insurance_plan: { title: "Planos", subtitle: "Consulte e mantenha os planos vinculados às operadoras cadastradas." },
    patient_coverage: { title: "Coberturas", subtitle: "Consulte os registros de cobertura vinculados aos prontuários." },
    appointment_waitlist: { title: "Lista de espera", subtitle: "Consulte e atualize os registros de pessoas aguardando um horário." },
    encounter: { title: "Atendimentos", subtitle: "Consulte os registros de atendimento vinculados aos prontuários." },
    clinical_template: { title: "Modelos clínicos", subtitle: "Consulte os modelos cadastrados para os fluxos da unidade." },
    communication_template: { title: "Modelos de comunicação", subtitle: "Consulte e mantenha os modelos de mensagens cadastrados." },
    communication_setting_draft: { title: "Configurações de comunicação · rascunhos", subtitle: "Revise os rascunhos de configuração de comunicação da unidade." },
  };
  const pageIdentity = pluginId === "audit-history"
    ? { title: "Auditoria verificável", subtitle: plugin?.description || "Consulte a integridade e os eventos protegidos deste ambiente." }
    : pluginId === "gastro-clinic"
      ? patientDirectoryMode
        ? { title: "Pacientes", subtitle: "Consulte as pessoas atendidas cadastradas e abra o prontuário correspondente." }
        : kindFilter
        ? gastroPageIdentity[kindFilter] || {
            title: plugin?.kinds.find(item => item.id === kindFilter)?.label || "Cadastro",
            subtitle: "Consulte e mantenha os registros desta área na unidade ativa.",
          }
        : { title: "Todos os cadastros", subtitle: "Acesse os cadastros administrativos disponíveis na unidade ativa." }
      : { title: plugin?.name || "Extensões", subtitle: plugin?.description || "" };
  const recordCardMode = pluginId === "gastro-clinic" && kindFilter === "patient";
  const appointmentMode = pluginId === "gastro-clinic" && kindFilter === "appointment";
  const scheduleBlockMode = pluginId === "gastro-clinic" && kindFilter === "schedule_block";
  const encounterMode = pluginId === "gastro-clinic" && kindFilter === "encounter";
  const isPatientDetail = pluginId === "gastro-clinic" && detail?.kind === "patient";
  const referenceSourceKind = kindFilter || (editing ? kind : detail?.kind || "");
  const referenceRowsKey = `${workspace}:${pluginId}:${referenceSourceKind}`;
  const referenceRows = referenceRowsSnapshot.key === referenceRowsKey ? referenceRowsSnapshot.rows : [];
  const kindDefinition = plugin?.kinds.find(item => item.id === kindFilter);
  const relationFilter = kindDefinition
    ? Object.entries(kindDefinition.schema.properties || {}).map(([field, schema]) => ({ field, schema }))
      .find(item => item.schema.type === "array" && item.schema.items?.recordKind)
    : undefined;
  const [templateVersion, setTemplateVersion] = useState(0);
  const [title, setTitle] = useState(""),
    [payload, setPayload] = useState<Record<string, unknown>>({}),
    [reason, setReason] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [integrity, setIntegrity] = useState<Integrity | null>(null);
  const [extensionDays, setExtensionDays] = useState(1);
  const [file, setFile] = useState<File | null>(null),
    [variant, setVariant] = useState("original"),
    [source, setSource] = useState(""),
    [sourceRevision, setSourceRevision] = useState(1);
  const [relatedRecord, setRelatedRecord] = useState("");
  const [relatedRevision, setRelatedRevision] = useState(1);
  const [relatedRowsSnapshot, setRelatedRowsSnapshot] = useState<{ key: string; rows: RelatedRecordRow[] }>({ key: "", rows: [] });
  const [relatedRecordSearch, setRelatedRecordSearch] = useState("");
  const [activeRelatedSearch, setActiveRelatedSearch] = useState("");
  const [cpfDuplicateLookup, setCpfDuplicateLookup] = useState<{ query: string; matches?: Array<{ recordId: string; workspaceId: string; title: string }>; truncated?: boolean; error?: string } | null>(null);
  const allowedRelatedTargets = useMemo(() => pluginId === "documents" ? plugin?.kinds.find(item => item.id === "document")?.relatedRecordKinds || [] : [], [pluginId, plugin]);
  const relatedDocumentFilter = pluginId === "documents" && kindFilter === "document" && allowedRelatedTargets.length > 0;
  const activeRelationField = relationFilter?.field || (relatedDocumentFilter ? "related_record_id" : "");
  const relatedRowsKey = `${workspace}:${activeRelatedSearch}:${JSON.stringify(allowedRelatedTargets)}`;
  const relatedRows = relatedRowsSnapshot.key === relatedRowsKey ? relatedRowsSnapshot.rows : [];
  const cpfForDuplicateCheck = pluginId === "gastro-clinic" && editing && kind === "patient"
    ? String(payload.cpf || "").replace(/\D/g, "") : "";
  useEffect(() => {
    if (!isValidCpfValue(cpfForDuplicateCheck) || !workspace) return;
    let active = true;
    send<{ matches: Array<{ recordId: string; workspaceId: string; title: string }>; truncated: boolean }>(
      "/gastro/sidebar/patient-duplicates", "POST", { workspace_id: workspace, cpf: cpfForDuplicateCheck },
    ).then(result => { if (active) setCpfDuplicateLookup({ query: cpfForDuplicateCheck, ...result }); })
      .catch(error => { if (active) setCpfDuplicateLookup({ query: cpfForDuplicateCheck, error: (error as Error).message }); });
    return () => { active = false; };
  }, [cpfForDuplicateCheck, workspace]);
  const [detailActionValues, setDetailActionValues] = useState<Record<string, string>>({});
  const selection = useRef(0);
  const formSelection = useRef(0);
  const createRequestConsumed = useRef(false);
  const [formSchema, setFormSchema] = useState<Schema | null>(null);
  async function chooseForm(recordId: string, revision?: number, preserveAnswers = false) {
    const generation = ++formSelection.current;
    setFormSchema(null);
    if (!recordId) { setPayload({}); return; }
    try {
      const selected = rows.find((row) => row.id === recordId && row.kind === "form");
      const snapshot = await api<RecordRow>(`/extensions/forms/records/${encodeURIComponent(recordId)}/versions/${revision || selected?.revision || 1}/snapshot`);
      if (generation !== formSelection.current) return;
      if (snapshot.kind !== "form" || snapshot.state !== "published") throw new Error("Selecione uma versão publicada do formulário.");
      setFormSchema(snapshot.payload.schema as Schema);
      setPayload((current) => ({ ...current, form_id: recordId, form_revision: snapshot.revision, answers: preserveAnswers ? current.answers || {} : {} }));
    } catch (error) { if (generation === formSelection.current) setError((error as Error).message); }
  }
  const writableKindIds = writableRecordKindIds(workspaceAccess, (plugin?.kinds || []).map(item => item.id));
  const catalogEditableKinds = (plugin?.kinds || []).filter((item) => !item.serverCreated);
  const editableKinds = catalogEditableKinds.filter((item) => writableKindIds.includes(item.id));
  const matchingRows = kindFilter ? rows.filter((row) => row.kind === kindFilter) : rows;
  const visibleRows = encounterMode
    ? [...matchingRows].sort((a, b) => (Date.parse(b.created_at || "") || 0) - (Date.parse(a.created_at || "") || 0))
    : matchingRows;
  const encounterPageCount = Math.max(1, Math.ceil(visibleRows.length / 10));
  const currentEncounterPage = Math.min(encounterPage, encounterPageCount);
  const listedRows = encounterMode
    ? visibleRows.slice((currentEncounterPage - 1) * 10, currentEncounterPage * 10)
    : visibleRows;
  const definition = plugin?.kinds.find(
    (item) => item.id === (editing ? kind : detail?.kind || kind || kindFilter),
  );
  const titleInstruction = definition?.titlePolicy
    ? definition.titlePolicy.displayField
      ? `Na lista, o título será o valor informado em “${definition.schema.properties?.[definition.titlePolicy.displayField]?.title || fieldLabel(definition.titlePolicy.displayField)}”.`
      : `Na lista, este registro aparecerá com o título “${definition.titlePolicy.value}”.`
    : null;
  const fieldPermissions = fieldAccessState(definition?.fieldAccess, user?.permissions || [], Boolean(user?.is_root));
  const displayRecordTitle = (row: RecordRow) => {
    const policy = plugin?.kinds.find((item) => item.id === row.kind)?.titlePolicy;
    const display = policy?.displayField ? row.payload[policy.displayField] : undefined;
    return typeof display === "string" && display.trim() ? display : row.title;
  };
  const renderDetailValue = (key: string, value: unknown) => {
    const schema = definition?.schema.properties?.[key];
    const relationKind = Array.isArray(value) ? schema?.items?.recordKind : typeof value === "string" ? schema?.recordKind : undefined;
    if (Array.isArray(value) && schema?.items?.enum) {
      return <div className="flex flex-wrap gap-2">{value.map((item, index) => {
        const key = String(item);
        return <span key={`${key}:${index}`} className="rounded-full border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-product-surface,#f5f8f6)] px-3 py-1 text-sm">{schema.items?.enumLabels?.[key] || key}</span>;
      })}</div>;
    }
    if (typeof value === "string" && schema?.format === "uuid" && !relationKind) {
      const related = referenceRows.find(row => row.id === value);
      if (!related) return <span className="text-[var(--orbit-muted,#626f86)]">Registro relacionado indisponível</span>;
      const query = new URLSearchParams({ workspace, kind: related.kind, record: related.id });
      return <Link href={`/extensions/${encodeURIComponent(pluginId)}?${query.toString()}`} className="font-medium text-[var(--orbit-brand-strong,#124e50)] hover:underline">{displayRecordTitle(related)}</Link>;
    }
    if (Array.isArray(value) && schema?.items?.type === "string" && !schema.items.recordKind) {
      const markers = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
      return markers.length
        ? <ul className="flex flex-wrap gap-2">{markers.map((marker, index) => <li key={`${marker}:${index}`} className="rounded-full border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-product-surface,#f5f8f6)] px-3 py-1 text-sm">{marker}</li>)}</ul>
        : <span className="text-sm text-[var(--orbit-muted,#626f86)]">Nenhum marcador</span>;
    }
    const relationIds = Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string")
      : typeof value === "string" && relationKind ? [value] : [];
    if (!relationKind || relationIds.length === 0) return typeof value === "object"
      ? <pre className="max-w-full whitespace-pre-wrap break-all rounded bg-black/15 p-3">{JSON.stringify(value, null, 2)}</pre>
      : String(value);
    return <div className="flex flex-wrap gap-2">{relationIds.map((id, index) => {
      const related = referenceRows.find((row) => row.kind === relationKind && row.id === id);
      if (!related) return <span key={`${id}:${index}`} className="text-[#626f86]">Registro relacionado indisponível</span>;
      const query = new URLSearchParams({ workspace, kind: relationKind, record: id });
      return <Link key={`${id}:${index}`} href={`/extensions/${encodeURIComponent(pluginId)}?${query.toString()}`}
        className="rounded bg-[#e9f2ff] px-2 py-1 font-medium text-[#0c66e4] hover:underline">{displayRecordTitle(related)}</Link>;
    })}</div>;
  };
  const selfCreateKind = Boolean(definition?.selfServiceCreate && definition.personalOwnerField && user);
  const editableIds = new Set(editableRecordKindIds(workspaceAccess, catalogEditableKinds.map(item => item.id), kindFilter, selfCreateKind));
  const editableKindsForForm = catalogEditableKinds.filter((item) => editableIds.has(item.id));
  const createWritableKindIds = new Set(user?.is_root
    ? catalogEditableKinds.map(item => item.id)
    : writableRecordKindIds(workspaceAccess, catalogEditableKinds.map(item => item.id)));
  const canCreateRequestedKind = createWritableKindIds.has(requestedKind);
  const canWrite = Boolean(user?.is_root || editableKindsForForm.length > 0 || selfCreateKind),
    canPublish = Boolean(user?.is_root || workspaceAccess.publish);
  const countRecords = (kindId: string, states?: string[]) => recordCounts.filter((row) => row.kind === kindId && (!states || states.includes(row.state))).reduce((total, row) => total + row.count, 0);
  const staffSummary = Boolean(user?.is_root || workspaceAccess.write || workspaceAccess.publish);
  const dashboardMetrics = summaryCards.filter((card) => !card.audience || card.audience === (staffSummary ? "staff" : "member"))
    .map((card) => [card.label, countRecords(card.kind, card.states)] as [string, number]);
  const detailCanWrite = Boolean(user?.is_root || (detail?.record_permissions ? detail.record_permissions.write : canWrite)),
    detailCanPublish = Boolean(user?.is_root || (detail?.record_permissions ? detail.record_permissions.publish : canPublish));
  const refreshCatalog = useCallback(async () => {
    const catalog = await api<Plugin[]>("/extensions");
    setPlugin(catalog.find((item) => item.id === pluginId) || null);
  }, [pluginId]);
  useEffect(() => {
    if (!unitContext.ready) return;
    let active = true;
    api<User>("/auth/me")
      .then((account) => {
        const workspaces = unitContext.units.filter(unit => unit.is_enabled).map(unit => ({ id: unit.id, name: unit.name }));
        if (active) {
          setUser(account);
          setSpaces(workspaces);
          const requestedWorkspace = !unitContext.showUnitSelector ? unitContext.soleActiveUnitId : workspaceId || requestedWorkspaceParam || (process.env.NEXT_PUBLIC_ORBIT_PRODUCT === "gastro-oceanica"
            ? workspaces.find((space) => space.name === "Unidade Gastro Oceânica · Demonstração")?.id || workspaces[0]?.id
            : null);
          setDetail(null);
          setEditing(false);
          if (!unitContext.showUnitSelector && (!requestedWorkspace || !workspaces.some(space => space.id === requestedWorkspace))) {
            setError("Seu perfil não tem acesso à unidade ativa. Peça ao ROOT para conceder acesso em Acessos → Unidades / Filiais.");
          } else if (requestedWorkspace && workspaces.some((space) => space.id === requestedWorkspace)) {
            void Promise.all([
              api<RecordRow[]>(recordsUrl(pluginId, requestedWorkspace, "", requestedKind)),
              api<{ write: boolean; publish: boolean; writeKinds?: string[] }>(`/extensions/${pluginId}/workspaces/${encodeURIComponent(requestedWorkspace)}/access`),
              requestedRecord ? api<Detail>(`/extensions/${pluginId}/records/${encodeURIComponent(requestedRecord)}`) : Promise.resolve(null),
              api<{ counts: RecordCount[] }>(`/extensions/${pluginId}/workspaces/${encodeURIComponent(requestedWorkspace)}/summary`),
            ]).then(async ([records, permissions, selected, summary]) => {
              let initialDetail = selected;
              if ((!initialDetail || (initialDetail as Detail & { workspace_id: string }).workspace_id !== requestedWorkspace)
                && pluginId === "gastro-clinic" && requestedKind === "encounter" && records[0]) {
                try {
                  const latestRecord = [...records].sort((a, b) => (Date.parse(b.created_at || "") || 0) - (Date.parse(a.created_at || "") || 0))[0];
                  initialDetail = await api<Detail>(`/extensions/${pluginId}/records/${encodeURIComponent(latestRecord.id)}`);
                } catch (error) {
                  if (active) setError((error as Error).message);
                }
              }
              if (!active) return;
              setWorkspace(requestedWorkspace);
              setRows(records);
              setRecordCounts(summary.counts);
              setWorkspaceAccess(permissions);
              setAccessWorkspace(requestedWorkspace);
              if (initialDetail && (initialDetail as Detail & { workspace_id: string }).workspace_id === requestedWorkspace) setDetail(initialDetail);
            }).catch((error) => { if (active) setError(error.message); });
          }
        }
      })
      .catch((error) => {
        if (active) setError(error.message);
      });
    const refresh = () => {
      if (pluginId === "audit-history")
        api<Integrity>("/extensions/audit-history")
          .then((value) => {
            if (active) setIntegrity(value);
          })
          .catch((error) => {
            if (active) setError(error.message);
          });
      else
        void refreshCatalog().catch((error) => {
          if (active) setError(error.message);
        });
    };
    refresh();
    window.addEventListener("plugins:changed", refresh);
    return () => {
      active = false;
      window.removeEventListener("plugins:changed", refresh);
    };
  }, [pluginId, refreshCatalog, workspaceId, recordId, requestedKind, requestedRecord, requestedWorkspaceParam, unitContext.ready, unitContext.showUnitSelector, unitContext.soleActiveUnitId, unitContext.units]);

  useEffect(() => {
    let active = true;
    if (!workspace || !plugin?.enabled) return () => { active = false; };
    const sourceSchema = plugin.kinds.find(item => item.id === referenceSourceKind)?.schema;
    const kinds = sourceSchema ? recordKindsInSchema(sourceSchema) : [];
    if (!kinds.length) return () => { active = false; };
    Promise.all(kinds.map(kind => api<RecordRow[]>(recordsUrl(pluginId, workspace, "", kind))))
      .then(groups => { if (active) setReferenceRowsSnapshot({ key: referenceRowsKey, rows: groups.flat() }); })
      .catch(() => { if (active) setReferenceRowsSnapshot({ key: referenceRowsKey, rows: [] }); });
    return () => { active = false; };
  }, [detail?.kind, editing, kind, plugin, pluginId, referenceRowsKey, referenceSourceKind, workspace]);

  useEffect(() => {
    let active = true;
    if (!workspace || pluginId !== "documents" || !allowedRelatedTargets.length || (activeRelatedSearch && activeRelatedSearch.replace(/\s/g, "").length < 2)) {
      return () => { active = false; };
    }
    Promise.all(allowedRelatedTargets.map(async target => {
      const rows = await api<RecordRow[]>(recordsUrl(target.pluginId, workspace, activeRelatedSearch, target.kind));
      return rows.map(row => ({ ...row, pluginId: target.pluginId, targetLabel: target.label }));
    }))
      .then(groups => { if (active) setRelatedRowsSnapshot({ key: relatedRowsKey, rows: groups.flat() }); })
      .catch(() => { if (active) setRelatedRowsSnapshot({ key: relatedRowsKey, rows: [] }); });
    return () => { active = false; };
  }, [activeRelatedSearch, allowedRelatedTargets, pluginId, relatedRowsKey, workspace]);

  async function chooseWorkspace(id: string) {
    const request = ++selection.current;
    setEncounterPage(1);
    setWorkspace(id);
    setWorkspaceAccess({ write: false, publish: false, writeKinds: [] });
    setAccessWorkspace("");
    setDetail(null);
    setEditing(false);
    setRows([]);
    setRecordCounts([]);
    setSearchText("");
    setActiveSearch("");
    setRelationValues({});
    setError("");
    if (!id) return;
    try {
      const [records, permissions, summary] = await Promise.all([
        api<RecordRow[]>(recordsUrl(pluginId, id, "", kindFilter)),
        api<{ write: boolean; publish: boolean; writeKinds?: string[] }>(
          `/extensions/${pluginId}/workspaces/${id}/access`,
        ),
        api<{ counts: RecordCount[] }>(`/extensions/${pluginId}/workspaces/${id}/summary`),
      ]);
      if (selection.current === request) {
        setRows(records);
        setRecordCounts(summary.counts);
        setWorkspaceAccess(permissions);
        setAccessWorkspace(id);
        if (encounterMode && records[0]) {
          const latestRecord = [...records].sort((a, b) => (Date.parse(b.created_at || "") || 0) - (Date.parse(a.created_at || "") || 0))[0];
          const latest = await api<Detail>(`/extensions/${pluginId}/records/${encodeURIComponent(latestRecord.id)}`);
          if (selection.current === request && (latest as Detail & { workspace_id: string }).workspace_id === id) setDetail(latest);
        }
      }
    } catch (error) {
      if (selection.current === request) setError((error as Error).message);
    }
  }
  async function searchRecords(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace) return;
    const query = searchText.trim();
    if (query && query.replace(/\s/g, "").length < 2) {
      setError("Informe ao menos dois caracteres para buscar.");
      return;
    }
    setSearching(true);
    setEncounterPage(1);
    setError("");
    try {
      const relationField = activeRelationField;
      setRows(await api<RecordRow[]>(recordsUrl(pluginId, workspace, query, kindFilter, relationField, relationValues[relationField] || [])));
      setActiveSearch(query);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSearching(false);
    }
  }
  async function open(id: string, openChart = false) {
    const request = ++selection.current;
    setError("");
    setEditing(false);
    setPatientChartView(openChart);
    try {
      const result = await api<Detail>(`/extensions/${pluginId}/records/${id}`);
      if (selection.current !== request) return;
      if (pluginId === "gastro-clinic" && result.workspace_id !== workspace) {
        throw new Error("O registro não está disponível nesta unidade.");
      }
      setDetail(result);
    } catch (error) {
      if (selection.current === request) setError((error as Error).message);
    }
  }
  async function action(callback: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = (await callback()) as RecordRow | undefined;
      setRows(
        await api<RecordRow[]>(
          recordsUrl(pluginId, workspace, activeSearch, kindFilter, activeRelationField, relationValues[activeRelationField] || []),
        ),
      );
      const summary = await api<{ counts: RecordCount[] }>(`/extensions/${pluginId}/workspaces/${workspace}/summary`);
      setRecordCounts(summary.counts);
      if (result?.id) await open(result.id);
      else if (detail) await open(detail.id);
      setMessage("Operação concluída.");
      await onChanged?.();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function edit(row?: RecordRow) {
    formSelection.current++;
    setFormSchema(null);
    if (pluginId === "forms" && row?.kind === "submission") void chooseForm(String(row.payload.form_id), Number(row.payload.form_revision), true);
    setKind(row?.kind || kindFilter || editableKinds[0]?.id || "");
    setTitle(row?.title || (pluginId === "gastro-clinic" && (row?.kind || kindFilter) === "schedule_block" ? "Bloqueio de horário" : ""));
    setPayload(row?.payload || (selfCreateKind && user && definition?.personalOwnerField ? { [definition.personalOwnerField]: user.id } : {}));
    setDetail(row ? detail : null);
    setReason("");
    setEditing(true);
    setFile(null);
    setVariant(String(row?.payload.variant || "original"));
    setSource(String(row?.payload.source_id || ""));
    setRelatedRecord(String(row?.payload.related_record_id || ""));
    setRelatedRevision(Number(row?.payload.related_record_revision || 1));
    setSourceRevision(Number(row?.payload.source_revision || 1));
  }
  function closePatientCard(){
    setEditing(false);
    setDetail(null);
    setPatientChartView(false);
    setReason("");
    if (searchParams.get("record")) {
      const query = new URLSearchParams(searchParams.toString());
      query.delete("record");
      router.replace(`${pathname}${query.size ? `?${query.toString()}` : ""}`, { scroll: false });
    }
  }
  const editRef = useRef<(() => void) | null>(null);
  useEffect(() => { editRef.current = () => edit(); });
  useEffect(() => {
    if (!requestedCreate) {
      createRequestConsumed.current = false;
      return;
    }
    if (createRequestConsumed.current || pluginId !== "gastro-clinic" || !["patient", "encounter", "schedule_block", "appointment"].includes(requestedKind) || !workspace || !plugin?.enabled || accessWorkspace !== workspace) return;
    const timeout = window.setTimeout(() => {
      if (createRequestConsumed.current) return;
      createRequestConsumed.current = true;
      if (!canCreateRequestedKind) {
        setError("Seu perfil não tem permissão para criar esse tipo de registro nesta unidade/filial.");
        return;
      }
      editRef.current?.();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [accessWorkspace, canCreateRequestedKind, plugin?.enabled, pluginId, requestedCreate, requestedKind, workspace]);
  async function save() {
    const payloadForWrite = fieldAccessPayload(payload, definition?.fieldAccess, user?.permissions || [], Boolean(user?.is_root));
    if (pluginId === "documents" && kind === "document") {
      if (!file) throw new Error("Selecione um arquivo.");
      if (file.size > 8388608) throw new Error("O arquivo excede 8 MB.");
      const data_base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () =>
          reject(new Error("Não foi possível ler o arquivo."));
        reader.readAsDataURL(file);
      });
      return send(
        `/extensions/documents/workspaces/${workspace}/files`,
        "POST",
        {
          title,
          file_name: file.name,
          mime_type:
            file.type ||
            {
              pdf: "application/pdf",
              png: "image/png",
              jpg: "image/jpeg",
              jpeg: "image/jpeg",
              txt: "text/plain",
              docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            }[file.name.split(".").pop()?.toLowerCase() || ""] ||
            "",
          data_base64,
          variant,
          ...(relatedRecord ? { related_record_id: relatedRecord, related_record_revision: relatedRevision } : {}),
          ...(variant === "anonymized"
            ? { source_id: source, source_revision: sourceRevision }
            : {}),
          ...(detail
            ? { record_id: detail.id, expected_revision: detail.revision }
            : {}),
          reason: reason || "Arquivo enviado",
          operation_key: operationKey(),
        },
      );
    }
    return detail
      ? send(`/extensions/${pluginId}/records/${detail.id}/versions`, "POST", {
          title,
          payload: payloadForWrite,
          reason,
          expected_revision: detail.revision,
          operation_key: operationKey(),
        })
      : send(
          recordsUrl(pluginId, workspace, activeSearch, kindFilter, activeRelationField, relationValues[activeRelationField] || []),
          "POST",
          { kind, title, payload: payloadForWrite, operation_key: operationKey() },
        );
  }
  async function suggestNextFreeSlot() {
    const patientId = typeof payload.patient_id === "string" ? payload.patient_id : "";
    const professionalId = typeof payload.professional_id === "string" ? payload.professional_id : "";
    const serviceId = typeof payload.service_id === "string" ? payload.service_id : "";
    if (!patientId || !professionalId || !serviceId) {
      setError("Selecione uma pessoa atendida, um profissional e um procedimento/serviço antes de buscar um horário.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const query = new URLSearchParams({ patient_id: patientId, professional_id: professionalId, service_id: serviceId });
      const suggestion = await api<{ starts_at: string; ends_at: string; duration_minutes: number }>(
        `/gastro-clinic/workspaces/${encodeURIComponent(workspace)}/next-free-slot?${query.toString()}`,
      );
      setPayload(current => ({ ...current, starts_at: suggestion.starts_at, ends_at: suggestion.ends_at }));
      setMessage("Horário sugerido. Ele não foi reservado e será validado novamente ao salvar.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function transition(body: Record<string, unknown>, reasonOverride?: string) {
    if (!detail) return;
    await action(() =>
      send(`/extensions/${pluginId}/records/${detail.id}/transitions`, "POST", {
        ...body,
        reason: reasonOverride ?? reason,
        expected_revision: detail.revision,
        operation_key: operationKey(),
      }),
    );
  }

  return (
    <AccessShell embedded={embedded}
      user={user}
      title={pageIdentity.title}
      subtitle={pageIdentity.subtitle}
    >
      {recordCardMode && <nav aria-label="Área de pacientes e prontuários" className="flex flex-wrap gap-2 border-b border-[#dfe1e6] pb-2">
        <Link href={`/extensions/gastro-clinic?kind=patient&view=people${workspace ? `&workspace=${encodeURIComponent(workspace)}` : ""}`} aria-current={patientDirectoryMode ? "page" : undefined} className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold ${patientDirectoryMode ? "bg-[#e9f2ff] text-[#0c66e4]" : "text-[#44546f] hover:bg-[#f1f2f4]"}`}>Pacientes</Link>
        <Link href={`/extensions/gastro-clinic?kind=patient${workspace ? `&workspace=${encodeURIComponent(workspace)}` : ""}`} aria-current={!patientDirectoryMode ? "page" : undefined} className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold ${!patientDirectoryMode ? "bg-[#e9f2ff] text-[#0c66e4]" : "text-[#44546f] hover:bg-[#f1f2f4]"}`}>Prontuários</Link>
      </nav>}
      {error && (
        <p
          role="alert"
          className="break-words rounded bg-[#601f25] p-3 text-white"
        >
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="rounded bg-[#164b35] p-3 text-white">
          {message}
        </p>
      )}
      {pluginId === "audit-history" ? (
        <section className={panel}>
          {integrity && (
            <>
              <p className="text-lg font-semibold">
                {integrity.valid
                  ? "Cadeia íntegra"
                  : "Falha de integridade detectada"}{" "}
                · {integrity.events} eventos protegidos
              </p>
              <p className="mt-2 text-sm">
                A proteção começa na instalação deste recurso; registros
                anteriores continuam na auditoria de acessos.
              </p>
              <div className="mt-4 space-y-3">
                {integrity.recent.map((event) => (
                  <article
                    key={event.sequence_number}
                    className="min-w-0 rounded border p-3"
                  >
                    <strong>
                      #{event.sequence_number} · {event.action}
                    </strong>
                    <p className="break-all font-mono text-xs">
                      {event.event_hash}
                    </p>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      ) : (
        <>
          {plugin && !plugin.enabled && (
            <p role="status" className={panel}>
              Este plugin está suspenso por sua configuração ou por uma
              dependência; seus dados estão preservados.
            </p>
          )}
          {unitContext.showUnitSelector && <label className="block max-w-xl">
            Unidade/Filial ativa
            <select
              className={input}
              aria-label="Selecionar unidade/filial"
              value={workspace}
              onChange={(event) => void chooseWorkspace(event.target.value)}
              disabled={!plugin?.enabled}
            >
              <option value="">Selecione uma unidade/filial</option>
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                </option>
              ))}
            </select>
          </label>}
          {pluginId === "gastro-clinic" && unitContext.showUnitSelector && workspace && <aside className="max-w-3xl rounded-lg border border-cyan-400/30 bg-cyan-400/5 p-3 text-sm" aria-live="polite">
            <strong>Contexto da unidade: {spaces.find(space => space.id === workspace)?.name || "Unidade selecionada"}</strong>
            <p className="mt-1 text-[#9aa7b5]">Prontuários, profissionais e agenda exibidos nesta área pertencem a esta unidade. Os vínculos entre prontuário e profissional são administrativos e não concedem acesso ao registro.</p>
          </aside>}
          {workspace && plugin?.enabled && (
            <>
            {appointmentMode && <GastroArrivalQueue workspaceId={workspace} />}
            {summaryCards.length > 0 && !kindFilter && <section aria-label="Resumo da extensão" className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {dashboardMetrics.map(([label, value]) => <article key={label} className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-4"><p className="text-sm text-[#9aa7b5]">{label}</p><p className="mt-2 text-2xl font-semibold text-white">{value}</p></article>)}
            </section>}
            <div className={`${recordCardMode?"grid min-w-0 gap-5":"grid min-w-0 gap-5 lg:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)]"}`}>
              <section className={panel}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">{patientDirectoryMode ? "Pacientes" : recordCardMode ? "Prontuários" : "Registros"}</h2>
                  {canWrite && (
                    <button
                      type="button"
                      className={button}
                      onClick={() => edit()}
                    >
                      {patientDirectoryMode ? "Cadastrar pessoa" : recordCardMode ? "Novo prontuário" : "Novo registro"}
                    </button>
                  )}
                </div>
                <form onSubmit={searchRecords} className="mb-3 min-w-0 space-y-3">
                  <div className="flex min-w-0 gap-2">
                    <label className="sr-only" htmlFor="extension-record-search">Buscar registros</label>
                    <input id="extension-record-search" type="search" maxLength={120} value={searchText}
                      onChange={(event) => setSearchText(event.target.value)} placeholder="Buscar registros"
                      className={`${input} min-w-0 flex-1`} />
                    <button type="submit" disabled={searching} className={button}>{searching ? "Buscando…" : "Buscar"}</button>
                  </div>
                  {relationFilter && <label className="block text-sm">
                    {recordCardMode ? "Profissional responsável" : fieldLabel(relationFilter.field)}
                    {recordCardMode ? <select aria-label="Filtrar por profissional responsável" value={relationValues[relationFilter.field]?.[0] || ""}
                      onChange={event => { setEncounterPage(1); setRelationValues(current => ({ ...current, [relationFilter.field]: event.target.value ? [event.target.value] : [] })); }}
                      className={`${input} mt-1 block w-full`}>
                      <option value="">Todos os profissionais</option>
                      {referenceRows.filter(row => row.kind === relationFilter.schema.items?.recordKind).map(row =>
                        <option key={row.id} value={row.id}>{row.title}</option>)}
                    </select> : <select multiple aria-label={`Filtrar por ${fieldLabel(relationFilter.field)}`}
                      size={Math.min(6, Math.max(3, referenceRows.filter(row => row.kind === relationFilter.schema.items?.recordKind).length))}
                      value={relationValues[relationFilter.field] || []}
                      onChange={event => { setEncounterPage(1); setRelationValues(current => ({ ...current,
                        [relationFilter.field]: Array.from(event.currentTarget.selectedOptions, option => option.value) }))}
                      }
                      className={`${input} mt-1 block w-full`}>
                      {referenceRows.filter(row => row.kind === relationFilter.schema.items?.recordKind).map(row =>
                        <option key={row.id} value={row.id}>{row.title}</option>)}
                    </select>}
                    <span className="mt-1 block text-xs text-[#8d99a8]">{recordCardMode ? "Filtre os prontuários pelo profissional responsável." : "A lista considera pessoas associadas a qualquer profissional selecionado."}</span>
                  </label>}
                  {relatedDocumentFilter && <label className="block text-sm">
                    Filtrar por cadastro administrativo
                    <span className="mt-1 flex gap-2">
                      <input className={`${input} min-w-0 flex-1`} value={relatedRecordSearch} maxLength={120} aria-label="Buscar cadastro administrativo" placeholder="Buscar cadastro" onChange={event => setRelatedRecordSearch(event.target.value)} />
                      <button type="button" className={button} disabled={relatedRecordSearch.trim().length === 1} onClick={() => setActiveRelatedSearch(relatedRecordSearch.trim())}>Buscar</button>
                    </span>
                    <select multiple aria-label="Filtrar por cadastro administrativo" size={Math.min(6, Math.max(3, relatedRows.length))}
                      value={relationValues.related_record_id || []}
                      onChange={event => { setEncounterPage(1); setRelationValues(current => ({ ...current,
                        related_record_id: Array.from(event.currentTarget.selectedOptions, option => option.value) }))}
                      }
                      className={`${input} mt-1 block w-full`}>
                      {relatedRows.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}
                    </select>
                    <span className="mt-1 block text-xs text-[#8d99a8]">A busca retorna apenas arquivos vinculados a cadastros que você pode consultar.</span>
                  </label>}
                </form>
                <p className="mb-3 text-xs">Até 100 resultados mais recentes.</p>
                <div className={recordCardMode ? "min-w-0 overflow-x-auto" : "space-y-2"}>
                  {pluginId === "gastro-clinic" && kindFilter === "communication_template" && (
                    <article className="rounded-xl border border-dashed border-[#8590a2] bg-white p-4" aria-label="Registro demonstrativo de modelo de comunicação">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>Exemplo de registro · Lembrete de agendamento</strong>
                        <span className="rounded-full bg-[#f1f2f4] px-2.5 py-1 text-xs font-semibold">Demonstração · não salvo</span>
                      </div>
                      <p className="mt-2 text-sm">Tipo: Lembrete por SMS</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm">{previewTemplate("Olá #nome_paciente#, sua consulta está prevista para #data# às #horario#.", kindDefinition?.templatePreview?.tokens || {})}</p>
                      <p className="mt-3 text-xs text-[#626f86]">Este exemplo é apenas ilustrativo; não está salvo e não envia mensagens.</p>
                    </article>
                  )}
                  {pluginId === "gastro-clinic" && kindFilter === "communication_setting_draft" && (
                    <article className="rounded-xl border border-dashed border-[#8590a2] bg-white p-4" aria-label="Registro demonstrativo de configuração de comunicação">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong>Exemplo de registro · Preferências de SMS</strong>
                        <span className="rounded-full bg-[#f1f2f4] px-2.5 py-1 text-xs font-semibold">Rascunho · não salvo</span>
                      </div>
                      <p className="mt-2 text-sm">Canal: SMS · Enviar SMS: Não · Horário: não configurado</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm">Mensagem de exemplo: Olá #nome_paciente#, há um horário previsto para #data# às #horario#.</p>
                      <p className="mt-3 text-xs text-[#626f86]">Este exemplo é apenas ilustrativo; não ativa configurações nem envia mensagens.</p>
                    </article>
                  )}
                  {recordCardMode ? <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                    <thead><tr className="border-b border-[#dfe1e6] text-[#626f86]"><th scope="col" className="p-3 font-semibold">Pessoa atendida</th><th scope="col" className="p-3 font-semibold">Situação</th><th scope="col" className="p-3 font-semibold">Versão</th><th scope="col" className="p-3 font-semibold">Ação</th></tr></thead>
                    <tbody>{listedRows.map(row => {
                      return <tr key={row.id} className="border-b border-[#dfe1e6] last:border-0">
                        <th scope="row" className="p-3 text-left font-semibold">{displayRecordTitle(row)}</th>
                        <td className="p-3">{stateLabel(row.state, plugin?.kinds.find(item=>item.id===row.kind)?.stateLabels)}</td>
                        <td className="p-3">v{row.revision}</td>
                        <td className="p-3"><button type="button" onClick={() => void open(row.id)} aria-pressed={detail?.id === row.id} className="min-h-10 rounded-lg border border-[#c1c7d0] px-3 font-semibold text-[#124e50] hover:bg-[#f1f6f5]">Abrir prontuário</button></td>
                      </tr>;
                    })}</tbody>
                  </table> : listedRows.map((row) => {
                    return patientDirectoryMode ? (
                    <article key={row.id} className="flex min-w-0 flex-col rounded-xl border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-surface,#fff)] p-4 text-[var(--orbit-text,#172b4d)]">
                      <div className="min-h-24 flex-1 rounded">
                        <span className="block text-xs font-semibold uppercase tracking-wide text-[var(--orbit-muted,#626f86)]">Pessoa atendida</span>
                        <strong className="mt-2 block break-words text-lg">{displayRecordTitle(row)}</strong>
                        <span className="mt-2 inline-flex rounded-full border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-product-surface,#f5f8f6)] px-2.5 py-1 text-xs">{stateLabel(row.state, plugin?.kinds.find(item=>item.id===row.kind)?.stateLabels)}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--orbit-border,#dfe1e6)] pt-3">
                        <button type="button" onClick={() => void open(row.id)} aria-label={`Abrir dados do paciente ${displayRecordTitle(row)}`} className="min-h-10 rounded-lg border border-[var(--orbit-border,#dfe1e6)] px-3 text-left text-sm font-semibold text-[var(--orbit-brand-strong,#124e50)] hover:bg-[var(--orbit-surface-hover,var(--orbit-product-surface,#f5f8f6))]">Dados do paciente</button>
                        <button type="button" onClick={() => void open(row.id, true)} aria-label={`Abrir dados do prontuário de ${displayRecordTitle(row)}`} className="min-h-10 rounded-lg bg-[var(--orbit-brand,#176d70)] px-3 text-left text-sm font-semibold text-white hover:opacity-90">Dados do prontuário</button>
                      </div>
                    </article>
                    ) : recordCardMode ? (
                    <article key={row.id} className="flex min-w-0 flex-col rounded-xl border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-surface,#fff)] text-[var(--orbit-text,#172b4d)] p-4 transition hover:border-[var(--orbit-brand,#176d70)] hover:bg-[var(--orbit-surface-hover,var(--orbit-product-surface,#f5f8f6))]">
                      <button type="button" onClick={() => void open(row.id)} aria-pressed={detail?.id === row.id} className="min-h-24 flex-1 rounded text-left text-[var(--orbit-text,#172b4d)]">
                        <span className="block text-xs font-semibold uppercase tracking-wide text-[var(--orbit-muted,#626f86)]">Prontuário</span>
                        <strong className="mt-2 block break-words text-lg">{displayRecordTitle(row)}</strong>
                        <span className="mt-2 inline-flex rounded-full border bg-[var(--orbit-surface-raised,var(--orbit-product-surface,#f5f8f6))] border-[var(--orbit-border,#dfe1e6)] px-2.5 py-1 text-xs">{stateLabel(row.state,plugin?.kinds.find(item=>item.id===row.kind)?.stateLabels)} · versão {row.revision}</span>
                      </button>
                      <button type="button" onClick={() => void open(row.id)} className="mt-3 min-h-10 border-t border-[var(--orbit-border,#dfe1e6)] pt-2 text-left text-sm font-semibold text-[var(--orbit-brand-strong,#124e50)] hover:underline">{recordCardMode ? "Abrir prontuário →" : "Abrir cadastro →"}</button>
                    </article>
                  ) : (
                    <button type="button" key={row.id} onClick={() => void open(row.id)} aria-pressed={detail?.id === row.id} className="block min-h-11 w-full min-w-0 rounded border p-3 text-left">
                      <strong className="break-words">{displayRecordTitle(row)}</strong>
                      <span className="block text-xs text-[#8d99a8]">{plugin?.kinds.find((item) => item.id === row.kind)?.label || row.kind}</span>
                      <span className="block text-sm">{stateLabel(row.state, plugin?.kinds.find((item) => item.id === row.kind)?.stateLabels)} · v{row.revision}</span>
                    </button>
                  );})}
                </div>
                {!visibleRows.length && <p>{kindFilter ? "Nenhum registro desta área nesta unidade/filial." : "Nenhum registro nesta unidade/filial."}</p>}
                {encounterMode && visibleRows.length > 0 && <nav aria-label="Paginação dos atendimentos" className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#dfe1e6] pt-3 text-sm">
                  <span>Exibindo {(currentEncounterPage - 1) * 10 + 1}–{Math.min(currentEncounterPage * 10, visibleRows.length)} de {visibleRows.length} atendimentos</span>
                  <div className="flex items-center gap-2">
                    <button type="button" disabled={encounterPage <= 1} onClick={() => setEncounterPage(page => Math.max(1, page - 1))} className="min-h-10 rounded-lg border border-[#c1c7d0] px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50">Anterior</button>
                    <span aria-live="polite">Página {currentEncounterPage} de {encounterPageCount}</span>
                    <button type="button" disabled={currentEncounterPage >= encounterPageCount} onClick={() => setEncounterPage(page => Math.min(encounterPageCount, page + 1))} className="min-h-10 rounded-lg border border-[#c1c7d0] px-3 font-semibold disabled:cursor-not-allowed disabled:opacity-50">Próxima</button>
                  </div>
                </nav>}
              </section>
              {(recordCardMode || appointmentMode || scheduleBlockMode) && !detail && !editing ? null : <RecordDetailSurface modal={recordCardMode} title={scheduleBlockMode ? editing ? detail ? "Nova revisão do bloqueio" : "Novo bloqueio de horário" : "Bloqueio de horário" : appointmentMode ? editing ? detail ? "Nova revisão do agendamento" : "Novo agendamento" : "Detalhes do agendamento" : editing && !detail ? patientDirectoryMode ? "Cadastrar pessoa" : "Novo prontuário" : isPatientDetail ? patientChartView ? "Dados do prontuário" : "Dados do paciente" : "Detalhes do registro"} onClose={closePatientCard}>
                {editing ? (
                  <form
                    className="space-y-4"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void action(save);
                    }}
                  >
                    <h2 className="text-lg font-semibold">
                      {detail ? "Nova revisão" : patientDirectoryMode ? "Dados da pessoa atendida" : recordCardMode ? "Dados do prontuário" : appointmentMode ? "Novo agendamento" : "Criar registro"}
                    </h2>
                    <label className="block">
                      Tipo
                      <select
                        className={input}
                        value={kind}
                        disabled={Boolean(detail)}
                        onChange={(event) => {
                          formSelection.current++;
                          setFormSchema(null);
                          setKind(event.target.value);
                          setTitle(plugin?.kinds.find(item => item.id === event.target.value)?.titlePolicy?.value || "");
                          setPayload({});
                        }}
                      >
                        {editableKindsForForm.map((kind) => (
                          <option key={kind.id} value={kind.id}>
                            {kind.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    {pluginId === "forms" && kind === "submission" && <label className="block">
                      Formulário publicado
                      <select className={input} required disabled={Boolean(detail)} value={String(payload.form_id || "")} onChange={(event) => void chooseForm(event.target.value)}>
                        <option value="">Selecione o formulário a responder</option>
                        {rows.filter((row) => row.kind === "form" && row.state === "published").map((form) => <option key={form.id} value={form.id}>{form.title} · v{form.revision}</option>)}
                        {detail && !rows.some((row) => row.id === payload.form_id) && <option value={String(payload.form_id)}>{String(payload.form_id)} · v{String(payload.form_revision)}</option>}
                      </select>
                    </label>}
                    {titleInstruction ? (
                      <p className="rounded border p-3 text-sm">{titleInstruction}</p>
                    ) : (
                      <label className="block">
                        Título
                        <input
                          className={input}
                          required
                          maxLength={240}
                          value={title}
                          onChange={(event) => setTitle(event.target.value)}
                        />
                      </label>
                    )}
                    {pluginId === "documents" && kind === "document" ? (
                      <>
                        <label className="block">
                          Arquivo de até 8 MB
                          <input
                            className={input}
                            type="file"
                            required
                            accept=".pdf,.png,.jpg,.jpeg,.txt,.docx,.xlsx"
                            onChange={(event) =>
                              setFile(event.target.files?.[0] || null)
                            }
                          />
                        </label>
                        <label className="block">
                          Versão
                          <select
                            className={input}
                            value={variant}
                            onChange={(event) => setVariant(event.target.value)}
                          >
                            <option value="original">Original</option>
                            <option value="anonymized">
                              Cópia anonimizada
                            </option>
                          </select>
                        </label>
                        <details className="rounded border p-3">
                          <summary>Relacionar a um registro ou processo (opcional)</summary>
                          <p className="my-2 text-sm">Escolha um registro que você pode consultar nesta unidade/filial. O vínculo guarda a versão selecionada; não transforma o arquivo em documento clínico.</p>
                          <div className="mb-3 flex gap-2">
                            <input className={`${input} min-w-0 flex-1`} value={relatedRecordSearch} maxLength={120} aria-label="Buscar cadastro para relacionar" placeholder="Buscar cadastro administrativo" onChange={event => setRelatedRecordSearch(event.target.value)} />
                            <button type="button" className={button} disabled={relatedRecordSearch.trim().length === 1} onClick={() => setActiveRelatedSearch(relatedRecordSearch.trim())}>Buscar</button>
                          </div>
                          <label className="block">Registro relacionado
                            <select className={input} value={relatedRows.some(row => row.id === relatedRecord && row.revision === relatedRevision) ? `${relatedRows.find(row => row.id === relatedRecord && row.revision === relatedRevision)!.pluginId}:${relatedRecord}:${relatedRevision}` : relatedRecord ? "__current__" : ""} onChange={event => {
                              const selected = relatedRows.find(row => `${row.pluginId}:${row.id}:${row.revision}` === event.target.value);
                              if (selected) { setRelatedRecord(selected.id); setRelatedRevision(selected.revision); }
                              else if (event.target.value === "") { setRelatedRecord(""); setRelatedRevision(1); }
                            }}>
                              <option value="">Sem vínculo</option>
                              {relatedRecord && !relatedRows.some(row => row.id === relatedRecord && row.revision === relatedRevision) && <option value="__current__">Vínculo atual preservado</option>}
                              {relatedRows.map(row => <option key={`${row.pluginId}:${row.id}`} value={`${row.pluginId}:${row.id}:${row.revision}`}>{row.targetLabel} · {row.title} · versão {row.revision}</option>)}
                            </select>
                          </label>
                        </details>
                        {variant === "anonymized" && (
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label>
                              Documento original
                              <select
                                required
                                className={input}
                                value={source}
                                onChange={(event) =>
                                  setSource(event.target.value)
                                }
                              >
                                <option value="">Selecione o documento original</option>
                                {source && !rows.some(row => row.id === source) && <option value={source}>Original já vinculado</option>}
                                {rows.filter(row => row.kind === "document" && row.id !== detail?.id).map(row => <option key={row.id} value={row.id}>{row.title} · v{row.revision}</option>)}
                              </select>
                            </label>
                            <label>
                              Versão original
                              <input
                                required
                                min={1}
                                type="number"
                                className={input}
                                value={sourceRevision}
                                onChange={(event) =>
                                  setSourceRevision(Number(event.target.value))
                                }
                              />
                            </label>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {definition && (
                          <SchemaFields
                            key={`${detail?.id || "new"}:${kind}:${templateVersion}`}
                            schema={pluginId === "forms" && kind === "submission" && formSchema ? { ...definition.schema, properties: { ...definition.schema.properties, answers: { ...formSchema, title: "Respostas" } } } : definition.schema}
                            value={payload}
                            onChange={setPayload}
                            records={[...rows, ...referenceRows]}
                            hiddenFields={fieldPermissions.hiddenFields}
                            readOnlyFields={fieldPermissions.readOnlyFields}
                            writableFields={fieldPermissions.writableFields}
                            skip={
                              pluginId === "workflows" && kind === "process"
                                ? ["current_state", "protocol"]
                                : pluginId === "forms" && kind === "submission"
                                  ? formSchema ? ["form_id", "form_revision"] : ["form_id", "form_revision", "answers"]
                                : pluginId === "deadlines"
                                  ? ["started_at", "due_at", "paused_at"]
                                  : []
                            }
                          />
                        )}
                        {kind === "patient" && cpfDuplicateLookup?.query === cpfForDuplicateCheck && (() => {
                          const matches = (cpfDuplicateLookup.matches || []).filter(match => match.recordId !== detail?.id);
                          if (matches.length) return <aside role="status" className="space-y-2 rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
                            <p className="font-semibold">Possível cadastro já existente com este CPF</p>
                            <ul className="list-inside list-disc">{matches.map(match => <li key={match.recordId}>
                              <Link target="_blank" rel="noopener noreferrer" className="font-semibold underline" href={`/extensions/gastro-clinic?${new URLSearchParams({ workspace: match.workspaceId, kind: "patient", record: match.recordId }).toString()}`}>{match.title}</Link>
                            </li>)}</ul>
                            {cpfDuplicateLookup.truncated && <p>A busca atingiu o limite de 100 cadastros compatíveis; confira os resultados antes de salvar.</p>}
                            <p>Confira os cadastros antes de prosseguir. O sistema não mescla nem bloqueia registros automaticamente.</p>
                          </aside>;
                          if (cpfDuplicateLookup.error) return <p role="status" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">Não foi possível verificar possíveis duplicidades. A gravação não será bloqueada.</p>;
                          return null;
                        })()}
                        {pluginId === "gastro-clinic" && kind === "appointment" && !detail && canWrite && (
                          <div className="space-y-2 rounded border p-3">
                            <button type="button" className={button} disabled={busy} onClick={() => void suggestNextFreeSlot()}>
                              {busy ? "Buscando horário…" : "Sugerir próximo horário livre"}
                            </button>
                            <p className="text-sm">A sugestão segue a disponibilidade configurada e não reserva o horário. A agenda será validada novamente ao salvar.</p>
                          </div>
                        )}
                        {definition?.templatePreview && (
                          <aside aria-live="polite" className="space-y-2 rounded border p-3">
                            <h3 className="font-semibold">Prévia demonstrativa local</h3>
                            <p className="text-sm">Usa nomes fictícios; não envia mensagem nem contata destinatários.</p>
                            {definition.templatePreview.fields.map(field => typeof payload[field] === "string" && (
                              <div key={field}>
                                <strong className="text-sm">{definition.schema.properties?.[field]?.title || (field === "subject" ? "Assunto" : fieldLabel(field))}</strong>
                                <p className="whitespace-pre-wrap">{previewTemplate(String(payload[field]), definition.templatePreview!.tokens)}</p>
                              </div>
                            ))}
                          </aside>
                        )}
                        <button
                          type="button"
                          className="min-h-11 text-sm underline"
                          onClick={() => {
                            if (definition) {
                              if (pluginId === "gastro-clinic" && kind === "schedule_block") {
                                const start = new Date();
                                start.setDate(start.getDate() + 1);
                                start.setHours(9, 0, 0, 0);
                                const end = new Date(start.getTime() + 60 * 60 * 1000);
                                setPayload({ professional_id: "", starts_at: start.toISOString(), ends_at: end.toISOString(), all_day: false, description: "Indisponibilidade administrativa (exemplo)" });
                                setMessage("Exemplo preenchido, ainda não salvo. Selecione um profissional e revise o dia e os horários.");
                              } else setPayload(structuredClone(definition.example));
                              setTemplateVersion((value) => value + 1);
                            }
                          }}
                        >
                          {kind === "schedule_block" ? "Preencher exemplo (não salvar)" : "Carregar exemplo genérico"}
                        </button>
                      </>
                    )}
                    {detail && (
                      <label className="block">
                        Motivo da revisão
                        <textarea
                          required
                          className={input}
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                        />
                      </label>
                    )}
                    <div className="flex flex-wrap gap-3">
                      <button disabled={busy || (pluginId === "forms" && kind === "submission" && !formSchema)} className={button}>
                        {busy ? "Salvando…" : "Salvar"}
                      </button>
                      <button
                        type="button"
                        className={`${button} !bg-[#44546f]`}
                        onClick={() => setEditing(false)}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                ) : detail ? (
                  <div className="space-y-5">
                    <div className="flex flex-wrap justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="break-words text-xl font-semibold">
                          {isPatientDetail && patientChartView ? `Prontuário · ${displayRecordTitle(detail)}` : displayRecordTitle(detail)}
                        </h2>
                        <p>
                          {stateLabel(detail.state, definition?.stateLabels)} · versão {detail.revision}
                        </p>
                      </div>
                      {detailCanWrite &&
                        (!definition?.immutable?.includes(detail.state) ||
                          detail.state === "published") &&
                        pluginId !== "deadlines" && (
                          <button
                            type="button"
                            className={button}
                            onClick={() => edit(detail)}
                          >
                            Nova revisão
                          </button>
                        )}
                    </div>
                    {!isPatientDetail && detailAdornment?.(detail, workspace)}
                    {detail.validation_issues !== undefined && detail.validation_issues.length > 0 && (
                      <section
                        aria-label="Validação do registro"
                        className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-4"
                        role="status"
                      >
                        <h3 className="font-semibold">Validação do registro</h3>
                        <p className="mt-1 text-sm">Revise os avisos e inconsistências antes de concluir a análise.</p>
                        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
                          {detail.validation_issues.map((issue, index) => (
                            <li key={`${issue.code}-${index}`}>
                              <span className="font-medium">{fieldLabel(issue.path.split(/[.[]/)[0])}:</span> {issue.message}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    {!isPatientDetail || !patientChartView ? <section className="space-y-3">
                      {isPatientDetail && (
                        <div>
                          <h3 className="font-semibold">Dados do paciente</h3>
                          <p className="mt-1 text-sm text-[#b6c2cf]">Dados cadastrais e vínculos administrativos da pessoa atendida.</p>
                        </div>
                      )}
                      {isPatientDetail && workspace && <PatientProfessionals workspace={workspace} patientId={detail.id} />}
                      {isPatientDetail && workspace && <PatientCoverages workspace={workspace} patientId={detail.id} />}
                      {isPatientDetail && workspace && <PatientActivity key={JSON.stringify([workspace, detail.id, "patient"])}
                        workspace={workspace} patientId={detail.id} activityKinds={plugin?.kinds ?? []}
                        professionals={referenceRows.filter(row => row.kind === "professional")} />}
                      <dl className="space-y-3">
                        {Object.entries(detail.payload).filter(([key]) => !(isPatientDetail && key === "assigned_professional_ids") && definition?.schema.properties?.[key]?.["x-orbit-system-managed"] !== true).map(([key, value]) => (
                          <div key={key} className="min-w-0">
                            <dt className="text-sm font-semibold">
                              {definition?.schema.properties?.[key]?.title || fieldLabel(key)}
                            </dt>
                            <dd className="whitespace-pre-wrap break-words text-sm">
                              {definition?.schema.properties?.[key]?.description && <p className="mb-1 text-xs text-[#9aa7b5]">{definition.schema.properties[key].description}</p>}
                              {renderDetailValue(key, value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </section> : null}
                    {isPatientDetail && patientChartView && detailAdornment?.(detail, workspace)}
                    {isPatientDetail && patientChartView && workspace && detail.workspace_id === workspace && (
                      <PatientActivity key={JSON.stringify([workspace, detail.id])}
                        workspace={workspace} patientId={detail.id} activityKinds={plugin?.kinds ?? []}
                        professionals={referenceRows.filter(row => row.kind === "professional")} />
                    )}
                    {(definition?.detailActions || []).filter((item) =>
                      item.states.includes(detail.state)
                      && (item.permission === "write" ? detailCanWrite : detailCanPublish)
                      && Object.entries(item.when || {}).every(([path, expected]) => pathValue({ payload: detail.payload, state: detail.state }, path) === expected),
                    ).map((item) => (
                      <section key={item.id} className="space-y-2 rounded-lg border border-blue-400/30 bg-blue-400/5 p-4">
                        {item.description && <p className="text-sm">{item.description}</p>}
                        {item.transition?.reasonChoices && <label className="block text-sm">
                          <span>Motivo</span>
                          <select className={input} value={detailActionValues[item.id] ?? item.transition.reasonChoices[0]?.value ?? ""} onChange={(event) => setDetailActionValues((current) => ({ ...current, [item.id]: event.target.value }))}>
                            {item.transition.reasonChoices.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                          </select>
                        </label>}
                        <button type="button" className={button} disabled={busy} onClick={() => {
                          const selected = item.transition?.reasonChoices
                            ? detailActionValues[item.id] ?? item.transition.reasonChoices[0]?.value
                            : undefined;
                          if (item.transition) {
                            if (selected === item.transition.noOpValue) {
                              setMessage("Agendamento mantido; nenhuma alteração foi salva.");
                              return;
                            }
                            if (item.transition.confirmation && !window.confirm(item.transition.confirmation)) return;
                            void transition({ state: item.transition.state }, selected ?? item.transition.reason);
                            return;
                          }
                          void action(async () => {
                          const result = await send<Record<string, unknown>>(fillActionPath(item.path!, { recordId: detail.id }), "POST", {});
                          if (item.download) {
                            const fileId = result[item.download.recordIdField];
                            const revision = result[item.download.revisionField];
                            const fileName = result[item.download.fileNameField];
                            if (typeof fileId !== "string" || typeof revision !== "number" || typeof fileName !== "string") throw new Error("A ação não retornou os dados necessários para baixar o arquivo.");
                            const blob = await authenticatedBlob(fillActionPath(item.download.path, { recordId: fileId, revision }));
                            const url = URL.createObjectURL(blob);
                            const anchor = document.createElement("a");
                            anchor.href = url;
                            anchor.download = fileName;
                            anchor.click();
                            setTimeout(() => URL.revokeObjectURL(url), 1000);
                          }
                          return result;
                        });
                        }}>
                          {item.transition?.noOpValue && (detailActionValues[item.id] ?? item.transition.reasonChoices?.[0]?.value) === item.transition.noOpValue
                            ? item.transition.noOpLabel
                            : item.retryLabel && detail.state === "failed" ? item.retryLabel : item.label}
                        </button>
                      </section>
                    ))}
                    {pluginId === "gastro-clinic" && detail.kind === "appointment" && detail.state === "waiting"
                      && (user?.is_root || createWritableKindIds.has("encounter"))
                      && typeof detail.payload.patient_id === "string" && typeof detail.payload.professional_id === "string" && (
                      <section className="space-y-2 rounded-lg border border-[var(--orbit-border,#dfe1e6)] bg-[var(--orbit-product-surface,#f5f8f6)] p-4">
                        <div>
                          <h3 className="font-semibold">Atendimento administrativo</h3>
                          <p className="text-sm text-[var(--orbit-muted,#626f86)]">Cria um registro vinculado a esta pessoa, profissional e agendamento. Não inclui conteúdo clínico.</p>
                        </div>
                        <button type="button" className={button} disabled={busy} onClick={() => {
                          if (!window.confirm("Criar um registro administrativo de atendimento para este agendamento?")) return;
                          void action(() => send<RecordRow>(recordsUrl(pluginId, workspace, "", "", "", []), "POST", {
                            kind: "encounter",
                            title: "Atendimento administrativo vinculado",
                            payload: {
                              patient_id: detail.payload.patient_id,
                              professional_id: detail.payload.professional_id,
                              appointment_id: detail.id,
                            },
                            operation_key: operationKey(),
                          }));
                        }}>
                          {busy ? "Criando…" : "Iniciar atendimento vinculado"}
                        </button>
                      </section>
                    )}
                    {detailCanPublish &&
                      !definition?.immutable?.includes(detail.state) && !definition?.detailActions?.some((item) => item.ownsTransitions && item.states.includes(detail.state) && Object.entries(item.when || {}).every(([path, expected]) => pathValue({ payload: detail.payload, state: detail.state }, path) === expected)) && (
                        <div className="space-y-3 rounded border p-3">
                          <label className="block">
                            Justificativa da ação
                            <textarea
                              className={input}
                              value={reason}
                              onChange={(event) =>
                                setReason(event.target.value)
                              }
                            />
                          </label>
                          <div className="flex flex-wrap gap-3">
                            {pluginId === "deadlines" ? (
                              <>
                                {detail.state === "running" && (
                                  <button
                                    disabled={busy || !reason}
                                    className={button}
                                    onClick={() =>
                                      void transition({ event: "pause" })
                                    }
                                  >
                                    Pausar
                                  </button>
                                )}
                                {detail.state === "paused" && (
                                  <button
                                    disabled={busy || !reason}
                                    className={button}
                                    onClick={() =>
                                      void transition({ event: "resume" })
                                    }
                                  >
                                    Retomar
                                  </button>
                                )}
                                <label>
                                  Dias adicionais
                                  <input
                                    aria-label="Dias adicionais"
                                    type="number"
                                    min={1}
                                    max={3660}
                                    className={input}
                                    value={extensionDays}
                                    onChange={(event) =>
                                      setExtensionDays(
                                        Number(event.target.value),
                                      )
                                    }
                                  />
                                </label>
                                <button
                                  disabled={busy || !reason}
                                  className={button}
                                  onClick={() =>
                                    void transition({
                                      event: "extend",
                                      extension_days: extensionDays,
                                    })
                                  }
                                >
                                  Prorrogar
                                </button>
                                <button
                                  disabled={busy || !reason}
                                  className={button}
                                  onClick={() =>
                                    void transition({ event: "complete" })
                                  }
                                >
                                  Concluir
                                </button>
                              </>
                            ) : (
                              detail.next_states.filter((state) => !definition?.hiddenTransitions?.includes(state)).map((state) => (
                                <button
                                  key={state}
                                  disabled={busy || !reason}
                                  className={button}
                                  onClick={() =>
                                    void transition(
                                      pluginId === "workflows" &&
                                        detail.kind === "process"
                                        ? { next_state: state }
                                        : { state },
                                    )
                                  }
                                >
                                  {stateLabel(state, definition?.stateLabels)}
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    {pluginId === "documents" && detail.kind === "document" && (
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() =>
                          void action(async () => {
                            const blob = await authenticatedBlob(
                              `/extensions/documents/records/${detail.id}/files/${detail.revision}`,
                            );
                            const url = URL.createObjectURL(blob);
                            const anchor = document.createElement("a");
                            anchor.href = url;
                            anchor.download = String(detail.payload.file_name);
                            anchor.click();
                            setTimeout(() => URL.revokeObjectURL(url), 1000);
                          })
                        }
                      >
                        Baixar versão
                      </button>
                    )}
                    {pluginId === "terms" && detail.state === "published" && (
                      <button
                        className={button}
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              "Você leu e aceita o conteúdo desta versão do termo?",
                            )
                          )
                            void action(() =>
                              send(
                                `/extensions/terms/records/${detail.id}/acceptances`,
                                "POST",
                                {
                                  revision: detail.revision,
                                  accepted: true,
                                  operation_key: operationKey(),
                                },
                              ),
                            );
                        }}
                      >
                        Li e aceito esta versão
                      </button>
                    )}
                    <details>
                      <summary className="min-h-11 cursor-pointer py-3 font-semibold">
                        Referências a versões · {detail.links.length}
                      </summary>
                      {detail.links.length ? detail.links.map((link, index) => (
                        <div key={`${link.target_record_id}:${link.target_revision}:${index}`} className="mt-3 space-y-2 rounded-lg border border-[var(--orbit-border,#dfe1e6)] p-3">
                          <p className="text-sm font-medium">{(() => {
                            const referencedRecord = referenceRows.find(row => row.id === link.target_record_id);
                            return referencedRecord ? displayRecordTitle(referencedRecord) : "Registro relacionado";
                          })()}</p>
                          <p className="text-sm text-[var(--orbit-muted,#626f86)]">{link.relation} · versão {link.target_revision}</p>
                        </div>
                      )) : <p className="mt-2 text-sm text-[var(--orbit-muted,#626f86)]">Nenhuma referência registrada.</p>}
                    </details>
                    <details>
                      <summary className="min-h-11 cursor-pointer py-3 font-semibold">
                        Histórico imutável · {detail.versions.length}
                      </summary>
                      <div className="space-y-3">
                        {detail.versions.map((version) => (
                          <article
                            key={version.revision}
                            className="min-w-0 rounded border p-3"
                          >
                            <strong>
                              v{version.revision} · {stateLabel(version.state, definition?.stateLabels)}
                            </strong>
                            <p className="break-words text-sm">
                              {version.reason}
                            </p>
                            <details>
                              <summary className="min-h-11 cursor-pointer py-2">
                                Ver conteúdo desta versão
                              </summary>
                              <dl className="space-y-3 py-2">
                                {Object.entries(version.payload).filter(([key]) => definition?.schema.properties?.[key]?.["x-orbit-system-managed"] !== true).map(([key, value]) => (
                                  <div key={key} className="min-w-0 border-t pt-2">
                                    <dt className="text-sm font-semibold">{definition?.schema.properties?.[key]?.title || fieldLabel(key)}</dt>
                                    <dd className="mt-1 whitespace-pre-wrap break-words text-sm">
                                      {definition?.schema.properties?.[key]?.description && <p className="mb-1 text-xs text-[#9aa7b5]">{definition.schema.properties[key].description}</p>}
                                      {typeof value === "boolean" ? value ? "Sim" : "Não" : value === null ? "—" : renderDetailValue(key, value)}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </details>
                          </article>
                        ))}
                      </div>
                    </details>
                  </div>
                ) : (
                  <p>
                    Selecione um registro para consultar suas versões ou crie um
                    novo.
                  </p>
                )}
              </RecordDetailSurface>}
            </div>
            </>
          )}
        </>
      )}
    </AccessShell>
  );
}
