'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, send } from '@/lib/api-client';
import { accessButton, accessInput, accessPanel } from '@/components/access-shell';
import { useGastroUnits, type GastroUnit } from '@/components/gastro-units';
import { useConfirmModal } from '@/components/ui';

type UnitMember = { user_id?: string; id?: string; name: string; email: string; role_ids: string[] };
type UserOption = { id: string; name: string; email: string };
type RoleOption = { id: string; name: string };
type UnitMembersResult = { members: UnitMember[]; availableUsers: UserOption[]; availableRoles: RoleOption[] };

function UnitMembers({ unitId }: { unitId: string }) {
  const [data, setData] = useState<UnitMembersResult>({ members: [], availableUsers: [], availableRoles: [] });
  const [userId, setUserId] = useState('');
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => { setData(await api<UnitMembersResult>(`/units/${encodeURIComponent(unitId)}/members`)); }, [unitId]);
  useEffect(() => { const timer = window.setTimeout(() => { void load().catch(reason => setError((reason as Error).message)); }, 0); return () => window.clearTimeout(timer); }, [load]);
  async function save(memberId: string, selectedRoles: string[]) {
    setBusy(true); setError('');
    try { await send(`/units/${encodeURIComponent(unitId)}/members/${encodeURIComponent(memberId)}`, 'PUT', { role_ids: selectedRoles }); await load(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  async function remove(memberId: string) {
    setBusy(true); setError('');
    try { await send(`/units/${encodeURIComponent(unitId)}/members/${encodeURIComponent(memberId)}`, 'DELETE'); await load(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="mt-3 rounded-lg border border-[#dfe1e6] bg-[#f7f8fa] p-3" aria-label="Acessos da unidade">
    <h3 className="font-semibold">Pessoas com acesso à unidade</h3>
    <p className="mt-1 text-sm text-[#626f86]">A unidade delimita o escopo. Os papéis e as ACLs de cada prontuário continuam sendo aplicados individualmente.</p>
    {error && <p role="alert" className="mt-2 text-sm text-[#ae2a19]">{error}</p>}
    {data.members.length === 0 && <p className="mt-2 text-sm text-[#626f86]">Nenhuma pessoa atribuída.</p>}
    <ul className="divide-y">{data.members.map(member => { const id = member.user_id || member.id || ''; const selectedRoles = member.role_ids || []; return <li key={id} className="flex flex-wrap items-center gap-2 py-2">
      <span className="min-w-40 flex-1 text-sm"><strong>{member.name}</strong><span className="block text-[#626f86]">{member.email} · {selectedRoles.map(roleId => data.availableRoles.find(role => role.id === roleId)?.name || roleId).join(', ') || 'Sem papel explícito'}</span></span>
      {id && selectedRoles.length > 0 && <select multiple aria-label={`Papéis de acesso de ${member.name}`} className="min-h-20 min-w-48 rounded-lg border border-[#8590a2] bg-white px-2 py-1" value={selectedRoles} disabled={busy} onChange={event => { const next = Array.from(event.currentTarget.selectedOptions, option => option.value); if (next.length) void save(id, next); else setError('Use “Remover acesso” para revogar todos os papéis desta unidade.'); }}>{data.availableRoles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select>}
      <button type="button" disabled={busy} onClick={() => void remove(id)} className="min-h-10 rounded-lg border px-3 text-sm font-semibold">Remover acesso</button>
    </li>; })}</ul>
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); if (userId && roleIds.length) void save(userId, roleIds).then(() => setUserId('')); }}>
      <label className="min-w-48 flex-1 text-sm">Usuário<select required className="mt-1 min-h-11 w-full rounded-lg border border-[#8590a2] bg-white px-3" value={userId} onChange={event => setUserId(event.target.value)}><option value="">Selecione</option>{data.availableUsers.filter(user => !data.members.some(member => (member.user_id || member.id) === user.id)).map(user => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}</select></label>
      <label className="min-w-48 flex-1 text-sm">Papéis de acesso<select multiple required className="mt-1 min-h-24 w-full rounded-lg border border-[#8590a2] bg-white px-3 py-1" value={roleIds} onChange={event => setRoleIds(Array.from(event.currentTarget.selectedOptions, option => option.value))}>{data.availableRoles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</select><span className="mt-1 block text-xs text-[#626f86]">Use Ctrl/Cmd para selecionar mais de um papel.</span></label>
      <button type="submit" disabled={busy || !userId || !roleIds.length} className="min-h-11 self-end rounded-lg bg-[#0c66e4] px-4 font-semibold text-white disabled:opacity-50">Conceder acesso</button>
    </form>
  </section>;
}

export function GastroUnitsAdmin() {
  const [units, setUnits] = useState<GastroUnit[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [membersUnitId, setMembersUnitId] = useState('');
  const context = useGastroUnits();
  const { confirm, confirmationModal } = useConfirmModal();
  const load = useCallback(async () => { setUnits(await api<GastroUnit[]>('/units')); }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load().catch(reason => setError((reason as Error).message)); }, 0); return () => window.clearTimeout(timer); }, [load]);
  async function mutate(action: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setMessage('');
    try { await action(); await load(); await context.refresh(); setMessage(success); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  const activeCount = units.filter(unit => unit.is_enabled).length;
  return <section className={`${accessPanel} space-y-4`}>
    <div><h2 className="text-lg font-semibold">Unidades / Filiais</h2><p className="mt-1 text-sm text-[#626f86]">A unidade matriz é permanente. Ao manter apenas uma unidade ativa, a seleção de unidade é ocultada no produto. A atribuição de acesso não mistura prontuários nem substitui as regras clínicas próprias de cada papel.</p></div>
    {error && <p role="alert" className="rounded bg-[#ffebe6] p-3 text-[#ae2a19]">{error}</p>}{message && <p role="status" className="rounded bg-[#dcfff1] p-3">{message}</p>}
    <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); const value = name.trim(); if (!value) return; void mutate(async () => { await send('/units', 'POST', { name: value }); setName(''); }, 'Unidade criada.'); }}>
      <label className="min-w-56 flex-1 text-sm font-semibold">Nova unidade ou filial<input className={accessInput} value={name} maxLength={160} onChange={event => setName(event.target.value)} required /></label>
      <button disabled={busy} className={`${accessButton} self-end`}>Adicionar</button>
    </form>
    {!units.length && <p className="text-sm">Nenhuma unidade retornada.</p>}
    <ul className="divide-y">{units.map(unit => <li key={unit.id} className="flex flex-wrap items-center gap-3 py-3">
      <form className="flex min-w-56 flex-1 flex-wrap gap-2" onSubmit={event => { event.preventDefault(); const form = event.currentTarget; const value = String(new FormData(form).get('name') || '').trim(); if (value && value !== unit.name) void mutate(() => send(`/units/${encodeURIComponent(unit.id)}`, 'PATCH', { name: value }), 'Nome atualizado.'); }}>
        <input name="name" aria-label={`Nome da unidade ${unit.name}`} defaultValue={unit.name} maxLength={160} required className={`${accessInput} flex-1`} />
        <button disabled={busy} className={`${accessButton} !bg-[#44546f]`}>Salvar</button>
      </form>
      <div className="flex flex-wrap items-center gap-2 text-sm"><span className={`rounded-full px-3 py-1 ${unit.is_enabled ? 'bg-[#dcfff1] text-[#216e4e]' : 'bg-[#f1f2f4] text-[#44546f]'}`}>{unit.is_enabled ? 'Ativa' : 'Desativada'}</span>{unit.is_matrix && <span className="rounded-full bg-[#e9f2ff] px-3 py-1 text-[#0c66e4]">Matriz</span>}{typeof unit.patient_count === 'number' && <span>{unit.patient_count} prontuário(s)</span>}{typeof unit.professional_count === 'number' && <span>{unit.professional_count} profissional(is) ativo(s)</span>}</div>
      {!unit.is_matrix && <button type="button" disabled={busy || (unit.is_enabled && activeCount <= 1)} onClick={() => void mutate(() => send(`/units/${encodeURIComponent(unit.id)}`, 'PATCH', { is_enabled: !unit.is_enabled }), unit.is_enabled ? 'Unidade desativada.' : 'Unidade ativada.')} className={`${accessButton} !bg-[#44546f]`} title={unit.is_enabled && activeCount <= 1 ? 'Mantenha ao menos uma unidade ativa.' : undefined}>{unit.is_enabled ? 'Desativar' : 'Ativar'}</button>}
      {!unit.is_matrix && unit.is_enabled && <button type="button" disabled={busy} onClick={() => confirm({ title: 'Substituir unidade matriz', description: `“${unit.name}” passará a ser a matriz. Os quadros da matriz atual serão movidos para esta unidade, e a matriz atual será desativada. A operação será bloqueada se houver outros dados ou acessos vinculados à matriz atual.`, confirmLabel: 'Substituir matriz' }, async () => mutate(() => send(`/units/${encodeURIComponent(unit.id)}/replace-matrix`, 'POST'), 'Matriz substituída. Os quadros internos foram transferidos e a unidade anterior foi desativada.'))} className={`${accessButton} !bg-[#ae2a19]`}>Substituir matriz</button>}
      <button type="button" onClick={() => setMembersUnitId(current => current === unit.id ? '' : unit.id)} aria-expanded={membersUnitId === unit.id} className="min-h-11 rounded-lg border px-3 text-sm font-semibold">{membersUnitId === unit.id ? 'Fechar acessos' : 'Gerenciar acessos'}</button>
      {unit.is_enabled && <div className="flex basis-full flex-wrap gap-x-4 gap-y-1 pl-1 text-sm font-semibold text-[#0c66e4]"><Link href={`/extensions/gastro-clinic?kind=patient&workspace=${encodeURIComponent(unit.id)}`} className="hover:underline">Abrir prontuários desta unidade</Link><Link href={`/extensions/gastro-clinic?kind=professional&workspace=${encodeURIComponent(unit.id)}`} className="hover:underline">Gerenciar profissionais</Link></div>}
      {membersUnitId === unit.id && <div className="basis-full"><UnitMembers unitId={unit.id}/></div>}
    </li>)}</ul>
    {confirmationModal}
  </section>;
}
