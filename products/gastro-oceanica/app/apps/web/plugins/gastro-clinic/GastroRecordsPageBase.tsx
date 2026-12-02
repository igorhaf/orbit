"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, send, authenticatedBlob, User } from "@/lib/api";
import { Modal } from "@/components/ui";
import {
  AccessShell,
  accessInput as input,
  accessButton as button,
  accessPanel as panel,
} from "@/components/access-shell";
import SchemaFields, { Schema, fieldAccessPayload, fieldAccessState, fieldLabel } from "../records/SchemaFields";
import { editableRecordKindIds, writableRecordKindIds } from "../records/record-write-access";
import { useGastroUnits } from "@/components/gastro-units";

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
  title: string;
  state: string;
  revision: number;
  payload: Record<string, unknown>;
};

function RecordDetailSurface({modal,title,onClose,children}:{modal:boolean;title:string;onClose:()=>void;children:ReactNode}){
  const content=<section className={`${panel} min-w-0`}>{children}</section>;
  return modal?<Modal extraWide title={title} onClose={onClose}>{content}</Modal>:content;
}
function PatientActivity({workspace,patientId}:{workspace:string;patientId:string}){
  const [loaded,setLoaded]=useState<{key:string;appointments:RecordRow[];encounters:RecordRow[];unavailable:boolean}|null>(null);
  const requestKey=JSON.stringify([workspace,patientId]);
  useEffect(()=>{
    let active=true;
    void Promise.all([
      api<RecordRow[]>(recordsUrl('gastro-clinic',workspace,'','appointment')),
      api<RecordRow[]>(recordsUrl('gastro-clinic',workspace,'','encounter')),
    ]).then(([appointmentRows,encounterRows])=>{
      if(!active)return;
      setLoaded({key:requestKey,appointments:appointmentRows.filter(row=>row.payload.patient_id===patientId),encounters:encounterRows.filter(row=>row.payload.patient_id===patientId),unavailable:false});
    }).catch(()=>{if(active)setLoaded({key:requestKey,appointments:[],encounters:[],unavailable:true})});
    return()=>{active=false};
  },[workspace,patientId,requestKey]);
  const loading=loaded?.key!==requestKey;
  const unavailable=!loading&&loaded?.unavailable===true;
  const appointments=loaded?.key===requestKey?loaded.appointments:[];
  const encounters=loaded?.key===requestKey?loaded.encounters:[];
  const stateLabels:Record<string,string>={scheduled:'Agendada',confirmed:'Confirmada',waiting:'Aguardando',no_show:'Não compareceu',completed:'Concluída',cancelled:'Cancelada',in_progress:'Em andamento'};
  const recordHref=(row:RecordRow)=>`/extensions/gastro-clinic?${new URLSearchParams({workspace,kind:row.kind,record:row.id}).toString()}`;
  return <section aria-label="Histórico de atendimentos e agenda" className="space-y-4 rounded-xl border border-white/10 bg-white/[0.03] p-4">
    <div><h3 className="font-semibold text-white">Atendimentos e agenda</h3><p className="mt-1 text-sm text-[#b6c2cf]">Registros vinculados a esta pessoa que seu perfil pode consultar.</p></div>
    {loading?<p className="text-sm text-[#b6c2cf]">Carregando histórico…</p>:unavailable?<p role="status" className="text-sm text-[#b6c2cf]">Não foi possível consultar o histórico com as permissões deste perfil.</p>:<div className="grid gap-4 md:grid-cols-2">
      <div><h4 className="mb-2 text-sm font-semibold text-[#dfe1e6]">Atendimentos</h4>{encounters.length?<ul className="space-y-2">{encounters.map(row=><li key={row.id}><Link href={recordHref(row)} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/[0.06]"><span>{row.title || 'Atendimento'}</span><span className="shrink-0 text-[#b6c2cf]">{stateLabels[row.state]||row.state} · v{row.revision}</span></Link></li>)}</ul>:<p className="rounded-lg border border-dashed border-white/15 px-3 py-3 text-sm text-[#b6c2cf]">Nenhum atendimento registrado.</p>}</div>
      <div><h4 className="mb-2 text-sm font-semibold text-[#dfe1e6]">Consultas</h4>{appointments.length?<ul className="space-y-2">{appointments.map(row=>{const startsAt=typeof row.payload.starts_at==='string'?row.payload.starts_at:'';return <li key={row.id}><Link href={recordHref(row)} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/[0.06]"><span>{startsAt?new Date(startsAt).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Consulta'}</span><span className="shrink-0 text-[#b6c2cf]">{stateLabels[row.state]||row.state}</span></Link></li>})}</ul>:<p className="rounded-lg border border-dashed border-white/15 px-3 py-3 text-sm text-[#b6c2cf]">Nenhuma consulta registrada.</p>}</div>
    </div>}
  </section>;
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
export default function ExtensionPage({ pluginId, workspaceId, recordId, embedded=false, onChanged, summaryCards=[], detailAdornment }: { pluginId: string; workspaceId?:string;recordId?:string;embedded?:boolean;onChanged?:()=>Promise<void>;summaryCards?:ExtensionSummaryCard[];detailAdornment?:(detail:Detail)=>ReactNode }) {
  const unitContext = useGastroUnits();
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
    [kind, setKind] = useState(""),
    [editing, setEditing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [relationValues, setRelationValues] = useState<Record<string, string[]>>({});
  const requestedKind = searchParams.get("kind") || "";
  const requestedCreate = searchParams.get("create") === "1";
  const kindFilter = plugin?.kinds.some((item) => item.id === requestedKind) ? requestedKind : "";
  const recordCardMode = pluginId === "gastro-clinic" && kindFilter === "patient";
  const recordCardLabel = "Prontuário";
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
  const [target, setTarget] = useState(""),
    [targetRevision, setTargetRevision] = useState(1),
    [relation, setRelation] = useState("reference"),
    [extensionDays, setExtensionDays] = useState(1);
  const [file, setFile] = useState<File | null>(null),
    [variant, setVariant] = useState("original"),
    [source, setSource] = useState(""),
    [sourceRevision, setSourceRevision] = useState(1);
  const [relatedRecord, setRelatedRecord] = useState("");
  const [relatedRevision, setRelatedRevision] = useState(1);
  const [relatedRowsSnapshot, setRelatedRowsSnapshot] = useState<{ key: string; rows: RelatedRecordRow[] }>({ key: "", rows: [] });
  const [relatedRecordSearch, setRelatedRecordSearch] = useState("");
  const [activeRelatedSearch, setActiveRelatedSearch] = useState("");
  const allowedRelatedTargets = useMemo(() => pluginId === "documents" ? plugin?.kinds.find(item => item.id === "document")?.relatedRecordKinds || [] : [], [pluginId, plugin]);
  const relatedDocumentFilter = pluginId === "documents" && kindFilter === "document" && allowedRelatedTargets.length > 0;
  const activeRelationField = relationFilter?.field || (relatedDocumentFilter ? "related_record_id" : "");
  const relatedRowsKey = `${workspace}:${activeRelatedSearch}:${JSON.stringify(allowedRelatedTargets)}`;
  const relatedRows = relatedRowsSnapshot.key === relatedRowsKey ? relatedRowsSnapshot.rows : [];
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
  const visibleRows = kindFilter ? rows.filter((row) => row.kind === kindFilter) : rows;
  const definition = plugin?.kinds.find(
    (item) => item.id === (editing ? kind : detail?.kind || kind || kindFilter),
  );
  const fieldPermissions = fieldAccessState(definition?.fieldAccess, user?.permissions || [], Boolean(user?.is_root));
  const displayRecordTitle = (row: RecordRow) => {
    const policy = plugin?.kinds.find((item) => item.id === row.kind)?.titlePolicy;
    const display = policy?.displayField ? row.payload[policy.displayField] : undefined;
    return typeof display === "string" && display.trim() ? display : row.title;
  };
  const assignedProfessionals = (row: RecordRow) => {
    const ids = row.kind === "patient" && Array.isArray(row.payload.assigned_professional_ids)
      ? row.payload.assigned_professional_ids.filter((id): id is string => typeof id === "string")
      : [];
    return {
      assigned: ids.length > 0,
      names: ids.flatMap(id => {
        const professional = referenceRows.find(item => item.kind === "professional" && item.id === id);
        return professional ? [displayRecordTitle(professional)] : [];
      }),
      unavailableCount: Math.max(0, ids.length - ids.filter(id => referenceRows.some(item => item.kind === "professional" && item.id === id)).length),
    };
  };
  const renderDetailValue = (key: string, value: unknown) => {
    const schema = definition?.schema.properties?.[key];
    const relationKind = Array.isArray(value) ? schema?.items?.recordKind : typeof value === "string" ? schema?.recordKind : undefined;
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
  const canCreatePatient = editableKindsForForm.some(item => item.id === "patient");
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
          const query = new URLSearchParams(window.location.search);
          const requestedWorkspace = !unitContext.showUnitSelector ? unitContext.soleActiveUnitId : workspaceId || query.get("workspace") || (process.env.NEXT_PUBLIC_ORBIT_PRODUCT === "gastro-oceanica"
            ? workspaces.find((space) => space.name === "Unidade Gastro Oceânica · Demonstração")?.id || workspaces[0]?.id
            : null);
          const requestedRecord = recordId || query.get("record");
          if (!unitContext.showUnitSelector && (!requestedWorkspace || !workspaces.some(space => space.id === requestedWorkspace))) {
            setError("Seu perfil não tem acesso à unidade ativa. Peça ao ROOT para conceder acesso em Acessos → Unidades / Filiais.");
          } else if (requestedWorkspace && workspaces.some((space) => space.id === requestedWorkspace)) {
            void Promise.all([
              api<RecordRow[]>(recordsUrl(pluginId, requestedWorkspace, "", requestedKind)),
              api<{ write: boolean; publish: boolean; writeKinds?: string[] }>(`/extensions/${pluginId}/workspaces/${encodeURIComponent(requestedWorkspace)}/access`),
              requestedRecord ? api<Detail>(`/extensions/${pluginId}/records/${encodeURIComponent(requestedRecord)}`) : Promise.resolve(null),
              api<{ counts: RecordCount[] }>(`/extensions/${pluginId}/workspaces/${encodeURIComponent(requestedWorkspace)}/summary`),
            ]).then(([records, permissions, selected, summary]) => {
              if (!active) return;
              setWorkspace(requestedWorkspace);
              setRows(records);
              setRecordCounts(summary.counts);
              setWorkspaceAccess(permissions);
              setAccessWorkspace(requestedWorkspace);
              if (selected && (selected as Detail & { workspace_id: string }).workspace_id === requestedWorkspace) setDetail(selected);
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
  }, [pluginId, refreshCatalog, workspaceId, recordId, requestedKind, unitContext.ready, unitContext.showUnitSelector, unitContext.soleActiveUnitId, unitContext.units]);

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
  async function open(id: string) {
    const request = ++selection.current;
    setError("");
    setEditing(false);
    try {
      const result = await api<Detail>(`/extensions/${pluginId}/records/${id}`);
      if (selection.current === request) setDetail(result);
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
    setTitle(row?.title || "");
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
  function closePatientCard(){setEditing(false);setDetail(null);setReason("");}
  const editRef = useRef<(() => void) | null>(null);
  useEffect(() => { editRef.current = () => edit(); });
  useEffect(() => {
    if (!requestedCreate) {
      createRequestConsumed.current = false;
      return;
    }
    if (createRequestConsumed.current || pluginId !== "gastro-clinic" || requestedKind !== "patient" || !workspace || !plugin?.enabled || accessWorkspace !== workspace) return;
    const timeout = window.setTimeout(() => {
      if (createRequestConsumed.current) return;
      createRequestConsumed.current = true;
      if (!canCreatePatient) {
        setError("Seu perfil não tem permissão para criar prontuários nesta unidade/filial.");
        return;
      }
      editRef.current?.();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [accessWorkspace, canCreatePatient, plugin?.enabled, pluginId, requestedCreate, requestedKind, workspace]);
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
      title={
        pluginId === "audit-history"
          ? "Auditoria verificável"
          : plugin?.name || "Extensões"
      }
    >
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
          <p>{plugin?.description}</p>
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
            {summaryCards.length > 0 && !kindFilter && <section aria-label="Resumo da extensão" className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {dashboardMetrics.map(([label, value]) => <article key={label} className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-4"><p className="text-sm text-[#9aa7b5]">{label}</p><p className="mt-2 text-2xl font-semibold text-white">{value}</p></article>)}
            </section>}
            <div className={recordCardMode?"grid min-w-0 gap-5":"grid min-w-0 gap-5 lg:grid-cols-[minmax(220px,1fr)_minmax(0,2fr)]"}>
              <section className={panel}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">{recordCardMode?`${recordCardLabel}s`:"Registros"}</h2>
                  {canWrite && (
                    <button
                      type="button"
                      className={button}
                      onClick={() => edit()}
                    >
                      {recordCardMode?`Novo ${recordCardLabel.toLocaleLowerCase('pt-BR')}`:"Novo registro"}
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
                    {fieldLabel(relationFilter.field)}
                    <select multiple aria-label={`Filtrar por ${fieldLabel(relationFilter.field)}`}
                      size={Math.min(6, Math.max(3, referenceRows.filter(row => row.kind === relationFilter.schema.items?.recordKind).length))}
                      value={relationValues[relationFilter.field] || []}
                      onChange={event => setRelationValues(current => ({ ...current,
                        [relationFilter.field]: Array.from(event.currentTarget.selectedOptions, option => option.value) }))}
                      className={`${input} mt-1 block w-full`}>
                      {referenceRows.filter(row => row.kind === relationFilter.schema.items?.recordKind).map(row =>
                        <option key={row.id} value={row.id}>{row.title}</option>)}
                    </select>
                    <span className="mt-1 block text-xs text-[#8d99a8]">A lista considera pessoas associadas a qualquer profissional selecionado.</span>
                  </label>}
                  {relatedDocumentFilter && <label className="block text-sm">
                    Filtrar por cadastro administrativo
                    <span className="mt-1 flex gap-2">
                      <input className={`${input} min-w-0 flex-1`} value={relatedRecordSearch} maxLength={120} aria-label="Buscar cadastro administrativo" placeholder="Buscar cadastro" onChange={event => setRelatedRecordSearch(event.target.value)} />
                      <button type="button" className={button} disabled={relatedRecordSearch.trim().length === 1} onClick={() => setActiveRelatedSearch(relatedRecordSearch.trim())}>Buscar</button>
                    </span>
                    <select multiple aria-label="Filtrar por cadastro administrativo" size={Math.min(6, Math.max(3, relatedRows.length))}
                      value={relationValues.related_record_id || []}
                      onChange={event => setRelationValues(current => ({ ...current,
                        related_record_id: Array.from(event.currentTarget.selectedOptions, option => option.value) }))}
                      className={`${input} mt-1 block w-full`}>
                      {relatedRows.map(row => <option key={row.id} value={row.id}>{row.title}</option>)}
                    </select>
                    <span className="mt-1 block text-xs text-[#8d99a8]">A busca retorna apenas arquivos vinculados a cadastros que você pode consultar.</span>
                  </label>}
                </form>
                <p className="mb-3 text-xs">Até 100 resultados mais recentes.</p>
                <div className={recordCardMode?"grid gap-3 sm:grid-cols-2 xl:grid-cols-3":"space-y-2"}>
                  {visibleRows.map((row) => {
                    const professionals = assignedProfessionals(row);
                    return recordCardMode ? (
                    <article key={row.id} className="flex min-w-0 flex-col rounded-xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-cyan-400/40 hover:bg-white/[0.06]">
                      <button type="button" onClick={() => void open(row.id)} aria-pressed={detail?.id === row.id} className="min-h-24 flex-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400">
                        <span className="block text-xs font-semibold uppercase tracking-wide text-[#9aa7b5]">{recordCardLabel} · {plugin?.kinds.find(item=>item.id===row.kind)?.label||row.kind}</span>
                        <strong className="mt-2 block break-words text-lg text-white">{displayRecordTitle(row)}</strong>
                        {row.kind === "patient" && <span className="mt-2 block text-sm text-[#b6c2cf]">{professionals.assigned ? professionals.names.length ? <>Profissional(is): {professionals.names.join(", ")}{professionals.unavailableCount > 0 ? " · outros vínculos sem nome disponível para este perfil" : ""}</> : "Vínculo profissional cadastrado" : "Nenhum profissional vinculado"}</span>}
                        <span className="mt-2 inline-flex rounded-full border border-white/10 px-2.5 py-1 text-xs">{stateLabel(row.state,plugin?.kinds.find(item=>item.id===row.kind)?.stateLabels)} · versão {row.revision}</span>
                      </button>
                      <button type="button" onClick={() => void open(row.id)} className="mt-3 min-h-10 border-t border-white/10 pt-2 text-left text-sm font-semibold text-cyan-300">Abrir {recordCardLabel.toLocaleLowerCase('pt-BR')} →</button>
                    </article>
                  ) : (
                    <button type="button" key={row.id} onClick={() => void open(row.id)} aria-pressed={detail?.id === row.id} className="block min-h-11 w-full min-w-0 rounded border p-3 text-left">
                      <strong className="break-words">{displayRecordTitle(row)}</strong>
                      <span className="block text-xs text-[#8d99a8]">{plugin?.kinds.find((item) => item.id === row.kind)?.label || row.kind}</span>
                      {row.kind === "patient" && <span className="block text-xs text-[#8d99a8]">{professionals.assigned ? professionals.names.length ? `Profissional(is): ${professionals.names.join(", ")}` : "Vínculo profissional cadastrado" : "Nenhum profissional vinculado"}</span>}
                      <span className="block text-sm">{stateLabel(row.state, plugin?.kinds.find((item) => item.id === row.kind)?.stateLabels)} · v{row.revision}</span>
                    </button>
                  );})}
                </div>
                {!visibleRows.length && <p>{kindFilter ? "Nenhum registro desta área nesta unidade/filial." : "Nenhum registro nesta unidade/filial."}</p>}
              </section>
              {recordCardMode&&!detail&&!editing?null:<RecordDetailSurface modal={recordCardMode} title={recordCardLabel} onClose={closePatientCard}>
                {editing ? (
                  <form
                    className="space-y-4"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void action(save);
                    }}
                  >
                    <h2 className="text-lg font-semibold">
                      {detail ? "Nova revisão" : "Criar registro"}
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
                    {definition?.titlePolicy ? (
                      <p className="rounded border p-3 text-sm">Título gerido pelo sistema: {definition.titlePolicy.value}</p>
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
                              ID do original
                              <input
                                required
                                className={input}
                                value={source}
                                onChange={(event) =>
                                  setSource(event.target.value)
                                }
                              />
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
                              setPayload(structuredClone(definition.example));
                              setTemplateVersion((value) => value + 1);
                            }
                          }}
                        >
                          Carregar exemplo genérico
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
                          {displayRecordTitle(detail)}
                        </h2>
                        <p>
                          {stateLabel(detail.state, definition?.stateLabels)} · versão {detail.revision}
                        </p>
                        <p className="break-all text-xs">ID: {detail.id}</p>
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
                    {detailAdornment?.(detail)}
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
                    {pluginId === 'gastro-clinic' && detail.kind === 'patient' && <PatientActivity workspace={workspace} patientId={detail.id}/>}
                    <dl className="space-y-3">
                      {Object.entries(detail.payload).map(([key, value]) => (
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
                      {detail.links.map((link, index) => (
                        <p key={index} className="break-all text-sm">
                          {link.relation} · {link.target_record_id} · v
                          {link.target_revision}
                        </p>
                      ))}
                      {detailCanWrite && (
                        <form
                          className="mt-3 grid gap-3"
                          onSubmit={(event) => {
                            event.preventDefault();
                            void action(() =>
                              send(
                                `/extensions/${pluginId}/records/${detail.id}/links`,
                                "POST",
                                {
                                  target_id: target,
                                  target_revision: targetRevision,
                                  relation,
                                  operation_key: operationKey(),
                                },
                              ),
                            );
                          }}
                        >
                          <label>
                            ID da referência
                            <input
                              required
                              className={input}
                              value={target}
                              onChange={(event) =>
                                setTarget(event.target.value)
                              }
                            />
                          </label>
                          <label>
                            Versão
                            <input
                              required
                              type="number"
                              min={1}
                              className={input}
                              value={targetRevision}
                              onChange={(event) =>
                                setTargetRevision(Number(event.target.value))
                              }
                            />
                          </label>
                          <label>
                            Relação
                            <input
                              required
                              className={input}
                              value={relation}
                              onChange={(event) =>
                                setRelation(event.target.value)
                              }
                            />
                          </label>
                          <button disabled={busy || (pluginId === "forms" && kind === "submission" && !formSchema)} className={button}>
                            Fixar referência
                          </button>
                        </form>
                      )}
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
                              <pre className="whitespace-pre-wrap break-all text-xs">
                                {JSON.stringify(version.payload, null, 2)}
                              </pre>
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
