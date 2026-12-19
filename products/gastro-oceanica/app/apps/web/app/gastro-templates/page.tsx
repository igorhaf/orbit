'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessShell, accessButton, accessInput, accessPanel } from '@/components/access-shell';
import { ClinicalTemplatePreviewField, type ClinicalPreviewValue } from '@/components/clinical-template-preview';
import { checkRequiredPreviewFields } from '@/components/clinical-template-validation';
import { api, send } from '@/lib/api-client';
import { getToken } from '@/lib/session';
import type { User, Workspace } from '@/lib/api-contract';
import { useGastroUnits } from '@/components/gastro-units';

type TemplateField = { id: string; label: string; type: 'text' | 'long_text' | 'number' | 'bmi_calculation' | 'boolean' | 'single_choice' | 'multiple_choice' | 'date' | 'table_lookup' | 'budget' | 'dpp_ig' | 'growth_curve' | 'optical_prescription' | 'odontogram'; required: boolean; unit?: string; decimal_places?: number; options?: string[]; source_label?: 'CID-10'; price_table_label?: 'TUSS' };
type TemplateSection = { id: string; title: string; fields: TemplateField[] };
type TemplatePayload = { code: string; name: string; description?: string; specialty_id?: string; sections: TemplateSection[] };
type TemplateRecord = { id: string; title: string; state: string; revision: number; payload: TemplatePayload };
type SpecialtyRecord = { id: string; title: string; state: string; payload: { code?: string; name?: string } };
type PageUser = User & { is_demo?: boolean };

const blankTemplate = (): TemplatePayload => ({ code: 'GO-MOD-', name: '', description: '', sections: [{ id: 'secao_1', title: '', fields: [{ id: 'campo_1', label: '', type: 'text', required: false }] }] });
const demoTemplates: TemplateRecord[] = [{
  id: 'demo-template', title: 'Modelo demonstrativo · cadastro inicial', state: 'draft', revision: 1,
  payload: { code: 'GO-MOD-DEMO', name: 'Cadastro inicial demonstrativo', description: 'Somente exemplo fictício.', sections: [{ id: 'identificacao', title: 'Identificação demonstrativa', fields: [{ id: 'campo_nome', label: 'Nome fictício', type: 'text', required: false }] }] },
}];
const fieldTypeLabels: Record<TemplateField['type'], string> = {
  text: 'Texto curto', long_text: 'Texto longo', number: 'Numérico', bmi_calculation: 'Cálculo IMC', boolean: 'Verdadeiro ou falso',
  single_choice: 'Escolher de uma lista', multiple_choice: 'Múltipla escolha', date: 'Data', table_lookup: 'Buscar em tabelas',
  budget: 'Orçamento', dpp_ig: 'Cálculo DPP e IG', growth_curve: 'Curva de crescimento', optical_prescription: 'Prescrição de óculos', odontogram: 'Odontograma',
};

export default function GastroTemplatesPage() {
  const unitContext = useGastroUnits();
  const [user, setUser] = useState<PageUser | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspace, setWorkspace] = useState('');
  const [rows, setRows] = useState<TemplateRecord[]>([]);
  const [specialties, setSpecialties] = useState<SpecialtyRecord[]>([]);
  const rowsRequest = useRef(0);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [editing, setEditing] = useState<TemplateRecord | null>(null);
  const [draft, setDraft] = useState<TemplatePayload>(blankTemplate);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(false);
  const [previewChecked, setPreviewChecked] = useState(false);
  const [previewValues, setPreviewValues] = useState<Record<string, ClinicalPreviewValue>>({});
  const previewValidation = checkRequiredPreviewFields(draft.sections, previewValues);

  const canRead = Boolean(user?.is_root || user?.permissions?.includes('*') || user?.permissions?.includes('plugin.gastro-clinic.read'));
  const canWrite = Boolean(!user?.is_demo && (user?.is_root || user?.permissions?.includes('*') || user?.permissions?.includes('plugin.gastro-clinic.write') || user?.permissions?.includes('plugin.gastro-clinic.clinical_template.write')));

  const loadRows = useCallback(async (isCurrent?: () => boolean) => {
    const request = ++rowsRequest.current;
    if (!workspace || !canRead || user?.is_demo) { setRows([]); setSpecialties([]); setLoading(false); return; }
    const query = new URLSearchParams({ kind: 'clinical_template' });
    const specialtyQuery = new URLSearchParams({ kind: 'specialty' });
    setLoading(true);
    try {
      const [result, specialtyRows] = await Promise.all([
        api<TemplateRecord[]>(`/extensions/gastro-clinic/workspaces/${encodeURIComponent(workspace)}/records?${query}`),
        api<SpecialtyRecord[]>(`/extensions/gastro-clinic/workspaces/${encodeURIComponent(workspace)}/records?${specialtyQuery}`),
      ]);
      if (request === rowsRequest.current && (!isCurrent || isCurrent())) { setRows(result); setSpecialties(specialtyRows); }
    } finally {
      if (request === rowsRequest.current && (!isCurrent || isCurrent())) setLoading(false);
    }
  }, [workspace, canRead, user?.is_demo]);

  useEffect(() => {
    if (!unitContext.ready) return;
    if (!getToken()) {
      const timer = window.setTimeout(() => setLoading(false), 0);
      return () => window.clearTimeout(timer);
    }
    let active = true;
    Promise.all([api<PageUser>('/auth/me')]).then(async ([account]) => {
      if (!active) return;
      setUser(account);
      if (account.is_demo) {
        setRows(account.permissions?.includes('*') || account.permissions?.includes('plugin.gastro-clinic.read') ? demoTemplates : []);
        setSpecialties([]);
        setLoading(false);
        return;
      }
      if (!account.is_root && !account.permissions?.includes('*') && !account.permissions?.includes('plugin.gastro-clinic.read')) {
        setLoading(false);
        return;
      }
      try {
        if (!active) return;
        const availableUnits = unitContext.units.filter(unit => unit.is_enabled).map(unit => ({ id: unit.id, name: unit.name, board_count: unit.board_count || 0 }));
        setWorkspaces(availableUnits);
        const activeUnitId = unitContext.soleActiveUnitId;
        if (!unitContext.showUnitSelector && (!activeUnitId || !unitContext.units.some(unit => unit.id === activeUnitId && unit.is_enabled))) {
          setWorkspace(''); setError('Seu perfil não tem acesso à unidade ativa. Peça ao ROOT para conceder acesso em Acessos → Unidades / Filiais.');
        } else setWorkspace(unitContext.showUnitSelector ? availableUnits[0]?.id || '' : activeUnitId || '');
      } catch (reason) { if (active) setError((reason as Error).message); }
      finally { if (active) setLoading(false); }
    }).catch(reason => { if (active) { setError((reason as Error).message); setLoading(false); } });
    return () => { active = false; };
  }, [unitContext.ready, unitContext.showUnitSelector, unitContext.soleActiveUnitId, unitContext.units]);

  useEffect(() => {
    if (!user || user.is_demo) return;
    let active = true;
    const timer = window.setTimeout(() => { void loadRows(() => active).catch(reason => { if (active) setError((reason as Error).message); }); }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [loadRows, workspace, canRead, user]);

  function beginCreate() { setEditing(null); setSelectedTemplateId(''); setDraft(blankTemplate()); setPreview(false); setPreviewChecked(false); setPreviewValues({}); setError(''); setMessage(''); }
  function beginEdit(row: TemplateRecord) { setEditing(row); setSelectedTemplateId(row.id); setDraft(structuredClone(row.payload)); setPreview(false); setPreviewChecked(false); setPreviewValues({}); setError(''); setMessage(''); }
  function updateSection(index: number, patch: Partial<TemplateSection>) {
    setDraft(current => ({ ...current, sections: current.sections.map((section, i) => i === index ? { ...section, ...patch } : section) }));
  }
  function updateField(sectionIndex: number, fieldIndex: number, patch: Partial<TemplateField>) {
    setDraft(current => ({ ...current, sections: current.sections.map((section, i) => i !== sectionIndex ? section : { ...section, fields: section.fields.map((field, j) => j === fieldIndex ? { ...field, ...patch } : field) }) }));
  }
  function addSection() {
    const ids = new Set(draft.sections.map(section => section.id));
    let index = draft.sections.length + 1; while (ids.has(`secao_${index}`)) index++;
    setDraft(current => ({ ...current, sections: [...current.sections, { id: `secao_${index}`, title: '', fields: [{ id: `campo_${index}`, label: '', type: 'text', required: false }] }] }));
  }
  function addField(sectionIndex: number) {
    const ids = new Set(draft.sections.flatMap(section => section.fields.map(field => field.id)));
    let index = ids.size + 1; while (ids.has(`campo_${index}`)) index++;
    const fields = [...draft.sections[sectionIndex].fields, { id: `campo_${index}`, label: '', type: 'text' as const, required: false }];
    updateSection(sectionIndex, { fields });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace || !canWrite) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const operationKey = crypto.randomUUID();
      const payload: TemplatePayload = { ...draft, code: draft.code.trim().toUpperCase(), name: draft.name.trim(), description: draft.description?.trim() || undefined };
      if (editing) {
        await send(`/extensions/gastro-clinic/records/${encodeURIComponent(editing.id)}/versions`, 'POST', { title: payload.name, payload, reason: 'Atualização de rascunho de modelo administrativo', expected_revision: editing.revision, operation_key: operationKey });
      } else {
        await send(`/extensions/gastro-clinic/workspaces/${encodeURIComponent(workspace)}/records`, 'POST', { kind: 'clinical_template', title: payload.name, payload, operation_key: operationKey });
      }
      setMessage(editing ? 'Nova versão de rascunho salva.' : 'Rascunho salvo. Ele não pode ser aplicado a atendimentos.');
      setEditing(null); setDraft(blankTemplate()); await loadRows();
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }

  const filteredRows = selectedTemplateId ? rows.filter(row => row.id === selectedTemplateId) : rows;
  const selectedTemplate = rows.find(row => row.id === selectedTemplateId) || null;
  const selectedSpecialty = selectedTemplate?.payload.specialty_id
    ? specialties.find(specialty => specialty.id === selectedTemplate.payload.specialty_id)
    : null;

  return <AccessShell user={user} title="Modelos de formulário">
    <p className="text-sm text-[#44546f]">Configure seções e campos genéricos em rascunhos versionados. A prévia é local e não coleta respostas.</p>
    <p className="rounded-lg border border-[#9aaeb1] bg-[#f1f6f5] p-3 text-sm text-[#193b3b]">Os modelos não são ativáveis nem vinculados a atendimentos. Antes de uso clínico, a instituição precisa revisar conteúdo, semântica, permissões e proteção dos dados.</p>
    {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-[#e3fcef] p-3 text-sm text-[#216e4e]">{message}</p>}
    {!canRead && !loading && <section className={accessPanel}><h2 className="font-semibold">Acesso não disponível</h2><p className="mt-2 text-sm">Este perfil não tem permissão para consultar modelos de formulário.</p></section>}
    {user?.is_demo && canRead && <section className={accessPanel}><h2 className="font-semibold">Exemplos deste perfil</h2><p className="mb-4 mt-1 text-sm text-[#626f86]">Ficção somente de leitura; nenhuma unidade operacional ou cadastro real foi consultado.</p><label className="block max-w-2xl text-sm font-semibold">Buscar código ou nome do modelo<select className={accessInput} value={selectedTemplateId} onChange={event => setSelectedTemplateId(event.target.value)}><option value="">Todos os modelos demonstrativos</option>{demoTemplates.map(row => <option key={row.id} value={row.id}>{row.payload.code} · {row.payload.name}</option>)}</select></label>{demoTemplates.filter(row => !selectedTemplateId || row.id === selectedTemplateId).map(row => <article key={row.id} className="mt-4 rounded-lg border p-4"><h3 className="font-semibold">{row.payload.name}</h3><p className="mt-1 text-sm">{row.payload.code} · Rascunho · revisão {row.revision}</p><p className="mt-2 text-sm">{row.payload.description}</p><h4 className="mt-3 font-semibold">Visualização do conteúdo</h4>{row.payload.sections.map(section => <div key={section.id} className="mt-2"><strong>{section.title}</strong><ul className="list-inside list-disc text-sm">{section.fields.map(field => <li key={field.id}>{field.label} · {fieldTypeLabels[field.type]}{field.required ? ' · obrigatório' : ''}</li>)}</ul></div>)}</article>)}</section>}
    {!user?.is_demo && canRead && <>
      <section className={accessPanel}>
        <div className="flex flex-wrap items-end gap-3">{unitContext.showUnitSelector && <label className="min-w-56 flex-1 text-sm font-semibold">Unidade/Filial<select aria-label="Unidade/Filial dos modelos" className={accessInput} value={workspace} onChange={event => { setWorkspace(event.target.value); setSelectedTemplateId(''); setEditing(null); }}><option value="">Selecione</option>{workspaces.map(space => <option key={space.id} value={space.id}>{space.name}</option>)}</select></label>}{canWrite && <button type="button" className={accessButton} onClick={beginCreate}>Novo modelo</button>}</div>
        <label className="mt-4 block max-w-3xl text-sm font-semibold">Buscar código ou nome do modelo<select className={accessInput} value={selectedTemplateId} onChange={event => { setSelectedTemplateId(event.target.value); setEditing(null); }}><option value="">Todos os modelos de todas as especialidades</option>{rows.map(row => { const specialty = specialties.find(item => item.id === row.payload.specialty_id); const specialtyLabel = specialty ? `${specialty.payload.code || ''} ${specialty.payload.name || specialty.title}`.trim() : 'Sem especialidade vinculada'; return <option key={row.id} value={row.id}>{row.payload.code} · {row.payload.name} · {specialtyLabel}</option>; })}</select></label>
        {loading ? <p className="mt-4">Carregando modelos…</p> : !rows.length ? <p className="mt-4 text-sm">Nenhum modelo de formulário nesta unidade/filial. Use “Novo modelo” para cadastrar o primeiro.</p> : <><h2 className="mt-5 font-semibold">Modelos cadastrados</h2><ul className="mt-2 divide-y">{filteredRows.map(row => { const specialty = specialties.find(item => item.id === row.payload.specialty_id); return <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><h3 className="font-semibold">{row.payload.name || row.title}</h3><p className="text-sm text-[#626f86]">{row.payload.code} · {specialty ? `${specialty.payload.code || ''} ${specialty.payload.name || specialty.title}`.trim() : 'Sem especialidade vinculada'} · Rascunho · versão {row.revision} · {row.payload.sections.length} seção(ões)</p></div><div className="flex flex-wrap gap-2"><button type="button" aria-pressed={selectedTemplateId === row.id} className={`${accessButton} !bg-[#44546f]`} onClick={() => setSelectedTemplateId(row.id)}>Visualizar</button>{canWrite && <button type="button" className={accessButton} onClick={() => beginEdit(row)}>Editar</button>}</div></li>; })}</ul>{selectedTemplate ? <article className="mt-4 rounded-lg border border-[#9aaeb1] bg-[#f7faf9] p-4" aria-label="Visualização do modelo selecionado"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">{selectedTemplate.payload.name}</h2><p className="text-sm text-[#626f86]">{selectedTemplate.payload.code} · {selectedSpecialty ? `${selectedSpecialty.payload.code || ''} ${selectedSpecialty.payload.name || selectedSpecialty.title}`.trim() : 'Sem especialidade vinculada'} · versão {selectedTemplate.revision} · Rascunho</p></div>{canWrite && <button type="button" className={accessButton} onClick={() => beginEdit(selectedTemplate)}>Administrar modelo</button>}</div>{selectedTemplate.payload.description && <p className="mt-3 text-sm">{selectedTemplate.payload.description}</p>}<div className="mt-4 grid gap-3 sm:grid-cols-2">{selectedTemplate.payload.sections.map((section, index) => <section key={section.id} className="rounded-lg border bg-white p-3"><h3 className="font-semibold">{index + 1}. {section.title}</h3><ul className="mt-2 space-y-1 text-sm">{section.fields.map(field => <li key={`${section.id}:${field.id}`} className="flex flex-wrap justify-between gap-2"><span>{field.label}</span><span className="text-[#626f86]">{fieldTypeLabels[field.type]}{field.required ? ' · obrigatório' : ''}</span></li>)}</ul></section>)}</div></article> : rows.length > 0 && <p className="mt-3 text-sm text-[#626f86]">Selecione um modelo para visualizar suas seções e campos.</p>}</>}
      </section>
      {canWrite && (editing || draft.name || message === '') && <section className={accessPanel}>
        <h2 className="mb-1 text-lg font-semibold">{editing ? 'Editar rascunho' : 'Novo rascunho'}</h2>
        <p className="mb-4 text-sm text-[#626f86]">A gravação cria uma revisão imutável no histórico Orbita. Não existe ação para publicar ou aplicar o modelo.</p>
        <form onSubmit={save} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Código<input required pattern="GO-MOD-[A-Z0-9-]+" maxLength={32} className={accessInput} value={draft.code} onChange={event => setDraft(current => ({ ...current, code: event.target.value.toUpperCase() }))}/></label><label className="text-sm font-semibold">Nome do modelo<input required maxLength={120} className={accessInput} value={draft.name} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))}/></label><label className="text-sm font-semibold sm:col-span-2">Especialidade/código profissional<select className={accessInput} value={draft.specialty_id || ''} onChange={event => setDraft(current => ({ ...current, specialty_id: event.target.value || undefined }))}><option value="">Modelo geral · sem especialidade</option>{specialties.filter(specialty => specialty.state === 'active').map(specialty => <option key={specialty.id} value={specialty.id}>{specialty.payload.code || 'Sem código'} · {specialty.payload.name || specialty.title}</option>)}</select><span className="mt-1 block text-xs font-normal text-[#626f86]">O modelo fica associado ao código da especialidade selecionada e aparece assim no seletor.</span></label></div>
          <label className="block text-sm font-semibold">Descrição administrativa<textarea maxLength={500} className={accessInput} value={draft.description || ''} onChange={event => setDraft(current => ({ ...current, description: event.target.value }))}/></label>
          {draft.sections.map((section, sectionIndex) => <fieldset key={section.id} className="space-y-4 rounded-lg border p-4"><legend className="px-2 font-semibold">Seção {sectionIndex + 1}</legend><div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]"><label className="text-sm font-semibold">Nome da seção<input required maxLength={120} className={accessInput} value={section.title} onChange={event => updateSection(sectionIndex, { title: event.target.value })}/></label>{draft.sections.length > 1 && <button type="button" className="min-h-11 rounded-lg border px-3" onClick={() => setDraft(current => ({ ...current, sections: current.sections.filter((_, i) => i !== sectionIndex) }))}>Remover seção</button>}</div>
            {section.fields.map((field, fieldIndex) => <div key={`${section.id}-${fieldIndex}`} className="grid gap-3 rounded-lg bg-[#f7f8fa] p-3 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm">Rótulo<input required maxLength={120} className={accessInput} value={field.label} onChange={event => updateField(sectionIndex, fieldIndex, { label: event.target.value })}/></label><label className="text-sm">Tipo<select className={accessInput} value={field.type} onChange={event => { const type = event.target.value as TemplateField['type']; const choice = type === 'single_choice' || type === 'multiple_choice'; updateField(sectionIndex, fieldIndex, { type, unit: type === 'number' ? field.unit : undefined, decimal_places: type === 'number' ? field.decimal_places : undefined, options: choice ? field.options || (type === 'multiple_choice' ? ['', ''] : ['']) : undefined, source_label: type === 'table_lookup' ? 'CID-10' : undefined, price_table_label: type === 'budget' ? 'TUSS' : undefined }); }}>{Object.entries(fieldTypeLabels).map(([type, label]) => <option key={type} value={type}>{label}</option>)}</select></label>{field.type === 'number' && <><label className="text-sm">Unidade<input maxLength={24} className={accessInput} value={field.unit || ''} onChange={event => updateField(sectionIndex, fieldIndex, { unit: event.target.value || undefined })}/></label><label className="text-sm">Casas decimais<input type="number" min={0} max={6} className={accessInput} value={field.decimal_places ?? 0} onChange={event => updateField(sectionIndex, fieldIndex, { decimal_places: Number(event.target.value) })}/></label></>}{(field.type === 'single_choice' || field.type === 'multiple_choice') && <label className="text-sm sm:col-span-2">Alternativas (uma por linha)<textarea required className={accessInput} value={(field.options || []).join('\n')} onChange={event => updateField(sectionIndex, fieldIndex, { options: event.target.value.split('\n').slice(0, 20) })}/></label>}{field.type === 'table_lookup' && <label className="text-sm">Tabela de referência<select className={accessInput} disabled value={field.source_label || 'CID-10'}><option value="CID-10">CID-10 · apenas rótulo, sem consulta</option></select></label>}{field.type === 'budget' && <label className="text-sm">Tabela de preços<select className={accessInput} disabled value={field.price_table_label || 'TUSS'}><option value="TUSS">TUSS · apenas rótulo, sem orçamento</option></select></label>}<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={field.required} onChange={event => updateField(sectionIndex, fieldIndex, { required: event.target.checked })}/>Obrigatório no modelo</label>{section.fields.length > 1 && <button type="button" className="min-h-11 justify-self-start rounded-lg border px-3 text-sm" onClick={() => updateSection(sectionIndex, { fields: section.fields.filter((_, i) => i !== fieldIndex) })}>Remover campo</button>}</div>)}
            <button type="button" className="min-h-11 rounded-lg border px-3" onClick={() => addField(sectionIndex)}>Adicionar campo</button>
          </fieldset>)}
          <div className="flex flex-wrap gap-3"><button type="button" className="min-h-11 rounded-lg border px-4" onClick={addSection}>Adicionar seção</button><button type="button" className="min-h-11 rounded-lg border px-4" aria-expanded={preview} onClick={() => { setPreview(value => !value); setPreviewValues({}); setPreviewChecked(false); }}>{preview ? 'Fechar prévia local' : 'Prévia local'}</button></div>
          {preview && <section aria-label="Prévia local, sem salvamento" onKeyDown={event => { if (event.key === 'Enter' && !(event.target instanceof HTMLTextAreaElement)) event.preventDefault(); }} className="space-y-3 rounded-lg border border-dashed p-4"><h3 className="font-semibold">Prévia · {draft.name || 'Modelo sem título'}</h3><p className="rounded bg-[#f1f6f5] p-2 text-xs text-[#193b3b]">Dados de exemplo permanecem somente nesta tela; nada é enviado ou salvo.</p>{draft.sections.map(section => <div key={section.id} className="space-y-3"><h4 className="font-semibold">{section.title || 'Seção sem título'}</h4>{section.fields.map(field => { const previewKey = `${section.id}:${field.id}`; return <ClinicalTemplatePreviewField key={previewKey} field={field} value={previewValues[previewKey]} inputClassName={accessInput} onChange={value => setPreviewValues(current => ({ ...current, [previewKey]: value }))}/>; })}</div>)}<button type="button" className="min-h-11 rounded-lg border px-4" onClick={() => setPreviewChecked(true)}>Conferir campos obrigatórios</button>{previewChecked && <div role="status" aria-live="polite" className="rounded-lg border bg-[#f7faf9] p-3 text-sm">{previewValidation.missing.length === 0 && previewValidation.unavailable.length === 0 && <p>Campos obrigatórios interativos preenchidos na prévia local.</p>}{previewValidation.missing.length > 0 && <div><p className="font-semibold">Campos obrigatórios sem valor:</p><ul className="mt-1 list-inside list-disc">{previewValidation.missing.map(label => <li key={label}>{label}</li>)}</ul></div>}{previewValidation.unavailable.length > 0 && <div className="mt-2"><p className="font-semibold">Tipos obrigatórios sem validação nesta prévia:</p><ul className="mt-1 list-inside list-disc">{previewValidation.unavailable.map(label => <li key={label}>{label}</li>)}</ul></div>}<p className="mt-2 text-xs">Conferência local de preenchimento; não valida conteúdo clínico, não cria atendimento e não salva dados.</p></div>}</section>}
          <div className="flex flex-wrap gap-3"><button disabled={busy} className={accessButton}>{busy ? 'Salvando…' : 'Salvar como rascunho'}</button>{(editing || draft.name) && <button type="button" disabled={busy} className="min-h-11 rounded-lg border px-4" onClick={beginCreate}>Cancelar edição</button>}</div>
        </form>
      </section>}
    </>}
  </AccessShell>;
}
