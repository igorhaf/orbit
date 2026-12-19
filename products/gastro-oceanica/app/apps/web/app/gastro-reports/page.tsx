'use client';

import { useEffect, useState } from 'react';
import { AccessShell, accessButton, accessInput, accessPanel } from '@/components/access-shell';
import { api } from '@/lib/api-client';
import { getToken } from '@/lib/session';
import type { User, Workspace } from '@/lib/api-contract';
import { reportDateRange, type ReportPeriodPreset } from '@/lib/gastro-report-period';
import { useGastroUnits } from '@/components/gastro-units';

type GroupBy = 'patient' | 'insurance' | 'service' | 'professional';
type ReportKind = 'completed' | 'patient_absences' | 'patient_indications';
type ReportGroup = { label: string; count: number; subgroups?: Array<{ label: string; count: number }> };
type AggregateReport = { report_type: 'completed' | 'patient_absences'; from: string | null; through: string; period_mode: 'range' | 'all'; group_by: GroupBy; subgroup_by: GroupBy | null; total: number; generated_at: string; groups: ReportGroup[] };
type PatientIndicationReport = { report_type: 'patient_indications'; from: string; through: string; period_mode: 'range'; total: number; generated_at: string; criteria: { date_field: string; indication_field: string; coverage_basis: string }; rows: Array<{ registered_on: string; name: string; birth_date: string | null; indication: string; details: string | null; coverages: string[] }> };
type Report = AggregateReport | PatientIndicationReport;
const groupLabels: Record<GroupBy, string> = { patient: 'Pessoa atendida', insurance: 'Convênio', service: 'Procedimento/serviço', professional: 'Profissional' };
const initialRange = reportDateRange('month')!;

function csvCell(value: string | number) {
  const raw = String(value);
  const spreadsheetSafe = /^[\s\u0000-\u001f]*[=+\-@]/.test(raw) || /^[\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${spreadsheetSafe.replaceAll('"', '""')}"`;
}

function formatUtcDate(value: string | null) {
  return value ? new Date(`${value}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'Não informado';
}

export default function GastroReportsPage() {
  const unitContext = useGastroUnits();
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspace, setWorkspace] = useState('');
  const [from, setFrom] = useState(initialRange.from);
  const [through, setThrough] = useState(initialRange.through);
  const [periodPreset, setPeriodPreset] = useState<ReportPeriodPreset>('month');
  const [reportKind, setReportKind] = useState<ReportKind>('completed');
  const [groupBy, setGroupBy] = useState<GroupBy>('insurance');
  const [subgroupBy, setSubgroupBy] = useState<GroupBy | ''>('');
  const [report, setReport] = useState<Report | null>(null);
  const [indicationPage, setIndicationPage] = useState(1);
  const [aggregatePage, setAggregatePage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canReadClinic = Boolean(user?.permissions?.includes('*') || user?.permissions?.includes('plugin.gastro-clinic.read'));

  useEffect(() => {
    if (!unitContext.ready) return;
    if (!getToken()) return;
    let active = true;
    api<User>('/auth/me').then(account => {
      if (!active) return;
      setUser(account);
      const availableUnits = unitContext.units.filter(unit => unit.is_enabled).map(unit => ({ id: unit.id, name: unit.name, board_count: unit.board_count || 0 }));
      setWorkspaces(availableUnits);
      const activeUnitId = unitContext.soleActiveUnitId;
      if (!unitContext.showUnitSelector && (!activeUnitId || !unitContext.units.some(item => item.id === activeUnitId && item.is_enabled))) {
        setWorkspace(''); setError('Seu perfil não tem acesso à unidade ativa. Peça ao ROOT para conceder acesso em Acessos → Unidades / Filiais.');
      } else setWorkspace(unitContext.showUnitSelector ? availableUnits[0]?.id || '' : activeUnitId || '');
    }).catch(reason => { if (active) setError((reason as Error).message); });
    return () => { active = false; };
  }, [unitContext.ready, unitContext.showUnitSelector, unitContext.soleActiveUnitId, unitContext.units]);

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace) return;
    setBusy(true); setError(''); setReport(null); setIndicationPage(1); setAggregatePage(1);
    try {
      const query = new URLSearchParams({ from, through });
      if (periodPreset === 'all') query.set('period_mode', 'all');
      if (reportKind === 'completed') query.set('group_by', groupBy);
      if (reportKind === 'completed' && subgroupBy) query.set('sub_group_by', subgroupBy);
      const route = reportKind === 'completed' ? 'completed-appointments' : reportKind === 'patient_absences' ? 'patient-absences' : 'patients-by-indication';
      setReport(await api<Report>(`/gastro-reports/workspaces/${encodeURIComponent(workspace)}/${route}?${query}`));
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }

  function selectPeriod(value: ReportPeriodPreset) {
    setPeriodPreset(value);
    setIndicationPage(1);
    setAggregatePage(1);
    const range = reportDateRange(value);
    if (range) { setFrom(range.from); setThrough(range.through); }
    setReport(null);
  }

  function selectReportKind(value: ReportKind) {
    setReportKind(value);
    setIndicationPage(1);
    setAggregatePage(1);
    setReport(null);
    if (value === 'patient_absences') {
      setGroupBy('patient'); setSubgroupBy(''); selectPeriod('last7');
    } else if (value === 'patient_indications') {
      setSubgroupBy(''); selectPeriod('last30');
    } else selectPeriod('month');
  }

  const rows = report && report.report_type !== 'patient_indications' ? report.groups.flatMap(group => report.subgroup_by
    ? (group.subgroups || []).map(subgroup => ({ primary: group.label, secondary: subgroup.label, count: subgroup.count }))
    : [{ primary: group.label, secondary: '', count: group.count }]) || [] : [];
  const indicationRows = report?.report_type === 'patient_indications' ? report.rows : [];
  const indicationPageSize = 25;
  const indicationPageCount = Math.max(1, Math.ceil(indicationRows.length / indicationPageSize));
  const visibleIndicationRows = indicationRows.slice((indicationPage - 1) * indicationPageSize, indicationPage * indicationPageSize);
  const aggregatePageSize = 25;
  const aggregatePageCount = Math.max(1, Math.ceil(rows.length / aggregatePageSize));
  const visibleAggregateRows = rows.slice((aggregatePage - 1) * aggregatePageSize, aggregatePage * aggregatePageSize);
  const hasExportRows = report?.report_type === 'patient_indications' ? report.rows.length > 0 : rows.length > 0;

  function downloadCsv() {
    if (!report || !hasExportRows) return;
    let headers: string[];
    let records: Array<Array<string | number>>;
    if (report.report_type === 'patient_indications') {
      headers = ['Data de cadastro (UTC)', 'Nome', 'Data de nascimento', 'Convênios vinculados', 'Tipo de indicação', 'Detalhes'];
      records = report.rows.map(row => [
        formatUtcDate(row.registered_on), row.name, formatUtcDate(row.birth_date),
        row.coverages.length ? row.coverages.join(', ') : 'Sem vínculo autorizado', row.indication, row.details || '—',
      ]);
    } else {
      headers = [groupLabels[report.group_by], ...(report.subgroup_by ? [groupLabels[report.subgroup_by]] : []), 'Quantidade'];
      records = rows.map(row => [row.primary, ...(report.subgroup_by ? [row.secondary] : []), row.count]);
      records.push(['Total', ...(report.subgroup_by ? [''] : []), report.total]);
    }
    const csv = [headers, ...records].map(record => record.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `relatorio-gastro-${report.report_type}-${/^\d{4}-\d{2}-\d{2}/.exec(report.generated_at)?.[0] || 'data'}.csv`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <AccessShell user={user} title="Relatórios administrativos">
    <p className="text-sm text-[#44546f]">{reportKind === 'patient_indications' ? 'Consulte cadastros por data de registro e origem informada. A consulta é somente leitura.' : 'Consulte totais administrativos derivados do estado atual dos agendamentos. Os relatórios não alteram registros.'}</p>
    <p className="rounded-lg border border-[#9aaeb1] bg-[#f1f6f5] p-3 text-sm text-[#193b3b]">{reportKind === 'patient_indications' ? 'O critério local usa a data de cadastro e o campo “Como conheceu?” atual. São exibidos apenas registros autorizados individualmente, com dados visíveis ao seu perfil. Convênios mostram vínculos ativos atualmente cadastrados, não elegibilidade nem cobertura. Limite de 500 cadastros; a exportação contém apenas as colunas visíveis deste resultado autorizado.' : 'Período interpretado em UTC, incluindo o dia inicial e o dia final. O relatório completo é limitado a 5.000 atendimentos e falha se exceder esse limite. O agrupamento respeita o acesso a cada agendamento e cadastro relacionado; ao agrupar por pessoa, só aparece o título do cadastro autorizado. Relatórios não representam faturamento nem critérios clínicos.'}</p>
    {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    <form onSubmit={generate} className={`${accessPanel} grid gap-3 sm:grid-cols-2 lg:grid-cols-3`}>
      {unitContext.showUnitSelector && <label className="text-sm font-semibold">Unidade/Filial
        <select aria-label="Selecionar unidade/filial do relatório" className={accessInput} required value={workspace} onChange={event => { setWorkspace(event.target.value); setReport(null); }}>
          <option value="">Selecione uma unidade/filial</option>{workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
      <label className="text-sm font-semibold">Relatório
        <select aria-label="Tipo de relatório" className={accessInput} value={reportKind} onChange={event => selectReportKind(event.target.value as ReportKind)}>
          <option value="completed">Atendimentos realizados</option><option value="patient_absences">Faltas por pessoa atendida</option><option value="patient_indications" disabled={!canReadClinic}>Pessoas por indicação{canReadClinic ? '' : ' · requer leitura da Gastro'}</option>
        </select>
      </label>
      <label className="text-sm font-semibold">Período
        <select aria-label="Período do relatório" className={accessInput} value={periodPreset} onChange={event => selectPeriod(event.target.value as ReportPeriodPreset)}>
          {reportKind === 'patient_absences' ? <><option value="today">Hoje</option><option value="last7">Últimos 7 dias</option><option value="last30">Últimos 30 dias</option><option value="custom">Personalizado</option></> : reportKind === 'patient_indications' ? <><option value="last30">Últimos 30 dias</option><option value="nextMonth">Próximo mês</option><option value="custom">Personalizado</option></> : <><option value="today">Hoje</option><option value="week">Esta semana</option><option value="month">Este mês</option><option value="last30">Últimos 30 dias</option><option value="all">Todos</option><option value="custom">Personalizado</option></>}
        </select>
      </label>
      {periodPreset === 'all' ? <div className="flex items-end text-sm text-[#626f86]">Todos os registros disponíveis no escopo atual.</div> : <>
        <label className="text-sm font-semibold">Data inicial (UTC)<input required type="date" className={accessInput} value={from} onChange={event => { setFrom(event.target.value); setPeriodPreset('custom'); setReport(null); }}/></label>
        <label className="text-sm font-semibold">Data final (UTC)<input required type="date" className={accessInput} value={through} onChange={event => { setThrough(event.target.value); setPeriodPreset('custom'); setReport(null); }}/></label>
      </>}
      {reportKind === 'completed' && <label className="text-sm font-semibold">Agrupar por
        <select aria-label="Agrupamento principal" className={accessInput} value={groupBy} onChange={event => { setGroupBy(event.target.value as GroupBy); if (event.target.value === subgroupBy) setSubgroupBy(''); setReport(null); }}>
          {Object.entries(groupLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      }
      {reportKind === 'completed' && <label className="text-sm font-semibold">Subagrupar por (opcional)
        <select aria-label="Subagrupamento opcional" className={accessInput} value={subgroupBy} onChange={event => { setSubgroupBy(event.target.value as GroupBy | ''); setReport(null); }}>
          <option value="">Sem subagrupamento</option>
          {Object.entries(groupLabels).map(([value, label]) => <option key={value} value={value} disabled={value === groupBy}>{label}</option>)}
        </select>
      </label>
      }
      <button className={`${accessButton} self-end`} disabled={busy || !workspace}>{busy ? 'Consultando…' : 'Gerar relatório'}</button>
    </form>

    {workspace && !report && <section className={`${accessPanel} space-y-3`} aria-label="Exemplo demonstrativo de relatório">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Exemplo de resultado de relatório</h2><span className="rounded-full bg-[#f1f2f4] px-2.5 py-1 text-xs font-semibold">Demonstração · sem vínculo com a unidade</span></div>
      <p className="text-sm text-[#626f86]">Valores sintéticos para ilustrar a apresentação dos totais agrupados. Para consultar dados autorizados, gere o relatório acima.</p>
      <div className="overflow-x-auto"><table className="w-full min-w-[420px] border-collapse text-left text-sm"><thead><tr className="border-b"><th className="p-2">Serviço demonstrativo</th><th className="p-2 text-right">Quantidade</th></tr></thead><tbody><tr className="border-b"><td className="p-2">Serviço A · exemplo</td><td className="p-2 text-right tabular-nums">8</td></tr><tr className="border-b"><td className="p-2">Serviço B · exemplo</td><td className="p-2 text-right tabular-nums">5</td></tr></tbody><tfoot><tr><th scope="row" className="p-2">Total de exemplo</th><td className="p-2 text-right font-semibold tabular-nums">13</td></tr></tfoot></table></div>
      <p className="text-xs text-[#626f86]">Este exemplo não contém dados de pessoas atendidas e não representa atividade real.</p>
    </section>}

    {report && <section className={`${accessPanel} space-y-4`} aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold">{report.report_type === 'completed' ? 'Atendimentos realizados' : report.report_type === 'patient_absences' ? 'Faltas por pessoa atendida' : 'Pessoas por indicação'}</h2><p className="text-sm text-[#626f86]">{report.period_mode === 'all' ? `Todo o histórico até ${new Date(`${report.through}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}` : `${new Date(`${report.from}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })} a ${new Date(`${report.through}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`} · {report.report_type === 'patient_indications' ? `${report.total} cadastros autorizados` : `${report.total} registros autorizados · agrupado por ${groupLabels[report.group_by]}${report.subgroup_by ? ` e ${groupLabels[report.subgroup_by]}` : ''}`}.</p></div><button type="button" className={accessButton} disabled={!hasExportRows} onClick={downloadCsv}>Baixar CSV</button></div>
      <p className="text-xs text-[#626f86]">O arquivo inclui todas as linhas deste resultado autorizado, não apenas a página atual, e somente as colunas exibidas na tela.</p>
      {report.report_type === 'patient_indications' ? report.rows.length ? <>
        <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[760px] border-collapse text-left text-sm"><thead><tr className="border-b"><th scope="col" className="p-2">Data de cadastro (UTC)</th><th scope="col" className="p-2">Nome</th><th scope="col" className="p-2">Data de nascimento</th><th scope="col" className="p-2">Convênios vinculados</th><th scope="col" className="p-2">Tipo de indicação</th><th scope="col" className="p-2">Detalhes</th></tr></thead><tbody>{visibleIndicationRows.map((row, index) => <tr key={`${row.registered_on}:${(indicationPage - 1) * indicationPageSize + index}`} className="border-b"><td className="p-2">{formatUtcDate(row.registered_on)}</td><th scope="row" className="p-2 font-medium">{row.name}</th><td className="p-2">{formatUtcDate(row.birth_date)}</td><td className="p-2">{row.coverages.length ? row.coverages.join(', ') : 'Sem vínculo autorizado'}</td><td className="p-2">{row.indication}</td><td className="p-2">{row.details || '—'}</td></tr>)}</tbody></table></div>
        <ul aria-label="Pessoas por indicação" className="space-y-3 md:hidden">
          {visibleIndicationRows.map((row, index) => <li key={`${row.registered_on}:${(indicationPage - 1) * indicationPageSize + index}`}><article className={`${accessPanel} space-y-3`}>
            <h3 className="font-semibold">{row.name}</h3>
            <dl className="grid gap-2 text-sm">
              <div><dt className="font-medium text-[#626f86]">Data de cadastro (UTC)</dt><dd>{formatUtcDate(row.registered_on)}</dd></div>
              <div><dt className="font-medium text-[#626f86]">Data de nascimento</dt><dd>{formatUtcDate(row.birth_date)}</dd></div>
              <div><dt className="font-medium text-[#626f86]">Convênios vinculados</dt><dd>{row.coverages.length ? row.coverages.join(', ') : 'Sem vínculo autorizado'}</dd></div>
              <div><dt className="font-medium text-[#626f86]">Tipo de indicação</dt><dd>{row.indication}</dd></div>
              <div><dt className="font-medium text-[#626f86]">Detalhes</dt><dd className="whitespace-pre-wrap break-words">{row.details || '—'}</dd></div>
            </dl>
          </article></li>)}
        </ul>
        {indicationRows.length > indicationPageSize && <nav aria-label="Paginação de pessoas por indicação" className="flex items-center justify-between gap-3 text-sm">
          <button type="button" className={accessButton} disabled={indicationPage === 1} onClick={() => setIndicationPage(page => Math.max(1, page - 1))}>Anterior</button>
          <span aria-live="polite" aria-atomic="true">Página {indicationPage} de {indicationPageCount}</span>
          <button type="button" className={accessButton} disabled={indicationPage === indicationPageCount} onClick={() => setIndicationPage(page => Math.min(indicationPageCount, page + 1))}>Próxima</button>
        </nav>}
      </> : <p className="text-sm text-[#626f86]">Nenhum cadastro autorizado com origem informada foi encontrado neste período.</p> : rows.length ? <>
        <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[420px] border-collapse text-left text-sm"><thead><tr className="border-b"><th scope="col" className="p-2">{report.group_by ? groupLabels[report.group_by] : ''}</th>{report.subgroup_by && <th scope="col" className="p-2">{groupLabels[report.subgroup_by]}</th>}<th scope="col" className="p-2 text-right">Quantidade</th></tr></thead><tbody>{visibleAggregateRows.map((row, index) => <tr key={`${row.primary}:${row.secondary}:${(aggregatePage - 1) * aggregatePageSize + index}`} className="border-b"><th scope="row" className="p-2 font-medium">{row.primary}</th>{report.subgroup_by && <td className="p-2">{row.secondary}</td>}<td className="p-2 text-right tabular-nums">{row.count}</td></tr>)}</tbody><tfoot><tr><th scope="row" colSpan={report.subgroup_by ? 2 : 1} className="p-2">Total</th><td className="p-2 text-right font-semibold tabular-nums">{report.total}</td></tr></tfoot></table></div>
        <ul aria-label="Resultados agregados" className="space-y-2 md:hidden">
          {visibleAggregateRows.map((row, index) => <li key={`${row.primary}:${row.secondary}:${(aggregatePage - 1) * aggregatePageSize + index}`}><article className={`${accessPanel} space-y-2`}>
            <dl className="grid gap-2 text-sm">
              <div><dt className="font-medium text-[#626f86]">{groupLabels[report.group_by]}</dt><dd className="break-words font-semibold">{row.primary}</dd></div>
              {report.subgroup_by && <div><dt className="font-medium text-[#626f86]">{groupLabels[report.subgroup_by]}</dt><dd className="break-words">{row.secondary}</dd></div>}
              <div><dt className="font-medium text-[#626f86]">Quantidade</dt><dd className="tabular-nums">{row.count}</dd></div>
            </dl>
          </article></li>)}
        </ul>
        <p className="text-sm font-semibold md:hidden">Total autorizado: <span className="tabular-nums">{report.total}</span></p>
        {rows.length > aggregatePageSize && <nav aria-label="Paginação do relatório" className="flex items-center justify-between gap-3 text-sm">
          <button type="button" className={accessButton} disabled={aggregatePage === 1} onClick={() => setAggregatePage(page => Math.max(1, page - 1))}>Anterior</button>
          <span aria-live="polite" aria-atomic="true">Página {aggregatePage} de {aggregatePageCount}</span>
          <button type="button" className={accessButton} disabled={aggregatePage === aggregatePageCount} onClick={() => setAggregatePage(page => Math.min(aggregatePageCount, page + 1))}>Próxima</button>
        </nav>}
      </> : <p className="text-sm text-[#626f86]">Nenhum registro autorizado foi encontrado neste período.</p>}
      <p className="text-xs text-[#626f86]">Consulta gerada em {new Date(report.generated_at).toLocaleString('pt-BR')}.</p>
    </section>}
  </AccessShell>;
}
