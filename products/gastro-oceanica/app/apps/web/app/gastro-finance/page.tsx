'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, send } from '@/lib/api-client';
import { getToken } from '@/lib/session';
import type { User, Workspace } from '@/lib/api-contract';
import { AccessShell, accessButton, accessInput, accessPanel } from '@/components/access-shell';
import { useGastroUnits } from '@/components/gastro-units';

type Entry = { id: string; direction: 'receivable' | 'payable'; category: string; amount_minor: string; settled_minor: string; balance_minor: string; currency: 'BRL'; due_on: string | null; bank_account_id: string | null; bank_account_label: string | null; status: 'open' | 'partial' | 'settled' | 'void'; created_at: string };
type Movement = { id: string; entry_id: string; movement_type: 'settlement' | 'reversal'; amount_minor: string; method: string; method_label: string | null; reverses_id: string | null; reversal_reason: string | null; actor_id: string; created_at: string; direction: Entry['direction']; category: string; is_reversed: boolean };
type FinanceCategory = { id: string; direction: Entry['direction']; name: string; parent_id: string | null };
type CostCenter = { id: string; name: string };
type FinancePaymentMethod = { id: string; method_type: string; display_name: string; enabled: boolean };
type FinanceBankAccount = { id: string; account_name: string; bank_name: string; opening_balance_minor: string; opening_balance_date: string | null };
type AccountTransfer = { id: string; source_account_id: string; source_account_label: string; destination_account_id: string; destination_account_label: string; amount_minor: string; transfer_date: string; note: string; created_at: string };
type FinanceSummary = { direction: Entry['direction']; entry_count: string; void_count: string; recorded_minor: string; settled_minor: string; outstanding_minor: string };
const field = accessInput;
const maxAmountMinor = 99_999_999_999_999;
const bankNames = ['Não é Conta Corrente (Ex: Caixinha)', 'Banco do Brasil', 'Bradesco', 'Itaú', 'Santander', 'Banco de Brasília', 'Banco do Nordeste', 'Banco Real', 'Banco Safra', 'Bancoob', 'Banestes', 'BankBoston', 'Banpara', 'Banrisul', 'BCN', 'Caixa Econômica', 'Citibank', 'Credisan', 'HSBC', 'Mercantil do Brasil', 'Nossa Caixa', 'Sicoob', 'Sicredi', 'Sudameris', 'Unibanco', 'Viacredi', 'Outro Banco'];
const categoryLabels: Record<string, string> = { service: 'Serviços', supplies: 'Suprimentos', facility: 'Instalações', staff: 'Equipe', utilities: 'Utilidades', other: 'Outros' };
const statusLabels: Record<Entry['status'], string> = { open: 'Em aberto', partial: 'Parcial', settled: 'Liquidado', void: 'Anulado' };
const methodLabels: Record<string, string> = { boleto: 'Boleto', credit_card: 'Cartão de crédito', debit_card: 'Cartão de débito', cash: 'Dinheiro', check: 'Cheque', bank_transfer: 'Transferência bancária', pix: 'PIX', picpay: 'PicPay', card: 'Cartão', other: 'Outro' };
const reversalLabels: Record<string, string> = { duplicate: 'Lançamento duplicado', entered_in_error: 'Informação lançada incorretamente', refund: 'Devolução', other: 'Outro' };

function parseAmount(value: string) {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d{1,11}(?:\.\d{1,2})?$/.test(normalized)) throw new Error('Informe um valor em reais com até duas casas decimais.');
  const [whole, fraction = ''] = normalized.split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(minor) || minor < 1 || minor > maxAmountMinor) throw new Error('Valor financeiro fora do limite permitido.');
  return minor;
}

function parseOpeningBalance(value: string) {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return 0;
  if (!/^\d{1,11}(?:\.\d{1,2})?$/.test(normalized)) throw new Error('Informe um saldo inicial não negativo com até duas casas decimais.');
  const [whole, fraction = ''] = normalized.split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(minor) || minor < 0 || minor > maxAmountMinor) throw new Error('Saldo inicial fora do limite permitido.');
  return minor;
}

function money(value: string | number) {
  const raw = String(value);
  if (!/^-?\d+$/.test(raw)) return '—';
  const minor = BigInt(raw), zero = BigInt(0), hundred = BigInt(100);
  const negative = minor < zero, absolute = negative ? -minor : minor;
  const whole = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(absolute / hundred);
  const cents = String(absolute % hundred).padStart(2, '0');
  return `${negative ? '−' : ''}R$ ${whole},${cents}`;
}

export default function GastroFinancePage() {
  const unitContext = useGastroUnits();
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspace, setWorkspace] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<FinancePaymentMethod[]>([]);
  const [bankAccounts, setBankAccounts] = useState<FinanceBankAccount[]>([]);
  const [accountTransfers, setAccountTransfers] = useState<AccountTransfer[]>([]);
  const [summary, setSummary] = useState<FinanceSummary[] | null>(null);
  const [direction, setDirection] = useState('all');
  const [status, setStatus] = useState('all');
  const [entryDirection, setEntryDirection] = useState<Entry['direction']>('receivable');
  const [categoryDirection, setCategoryDirection] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [categoryParent, setCategoryParent] = useState('');
  const [costCenterName, setCostCenterName] = useState('');
  const [editingCostCenter, setEditingCostCenter] = useState<CostCenter | null>(null);
  const [editingCostCenterName, setEditingCostCenterName] = useState('');
  const [paymentMethodType, setPaymentMethodType] = useState('pix');
  const [paymentMethodName, setPaymentMethodName] = useState('');
  const [editingPaymentMethod, setEditingPaymentMethod] = useState<FinancePaymentMethod | null>(null);
  const [editingPaymentMethodName, setEditingPaymentMethodName] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [bankName, setBankName] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [openingBalanceDate, setOpeningBalanceDate] = useState('');
  const [editingBankAccount, setEditingBankAccount] = useState<FinanceBankAccount | null>(null);
  const [editingCategory, setEditingCategory] = useState<FinanceCategory | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [settling, setSettling] = useState<Entry | null>(null);
  const [reversing, setReversing] = useState<Movement | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (workspaceId = workspace) => {
    if (!workspaceId) { setEntries([]); setMovements([]); setCategories([]); setCostCenters([]); setPaymentMethods([]); setBankAccounts([]); setAccountTransfers([]); setSummary(null); return; }
    const [entryRows, movementRows, categoryRows, costCenterRows, paymentMethodRows, bankAccountRows, transferRows, summaryRows] = await Promise.all([
      api<Entry[]>(`/gastro-finance/workspaces/${workspaceId}/entries?direction=${direction}&status=${status}&limit=300`),
      api<Movement[]>(`/gastro-finance/workspaces/${workspaceId}/movements?limit=300`),
      api<FinanceCategory[]>(`/gastro-finance/workspaces/${workspaceId}/categories`),
      api<CostCenter[]>(`/gastro-finance/workspaces/${workspaceId}/cost-centers`),
      api<FinancePaymentMethod[]>(`/gastro-finance/workspaces/${workspaceId}/payment-methods`),
      api<FinanceBankAccount[]>(`/gastro-finance/workspaces/${workspaceId}/bank-accounts`),
      api<AccountTransfer[]>(`/gastro-finance/workspaces/${workspaceId}/account-transfers?limit=300`),
      api<FinanceSummary[]>(`/gastro-finance/workspaces/${workspaceId}/summary`),
    ]);
    setEntries(entryRows);
    setMovements(movementRows);
    setCategories(categoryRows);
    setCostCenters(costCenterRows);
    setPaymentMethods(paymentMethodRows);
    setBankAccounts(bankAccountRows);
    setAccountTransfers(transferRows);
    setSummary(summaryRows);
  }, [workspace, direction, status]);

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

  useEffect(() => {
    const timer = window.setTimeout(() => { void load().catch(reason => setError((reason as Error).message)); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function action(callback: () => Promise<unknown>, success: string, reset?: () => void) {
    setBusy(true); setError(''); setMessage('');
    try { await callback(); if (reset) reset(); await load(); setMessage(success); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }

  return <AccessShell user={user} title="Financeiro administrativo">
    <p className="text-sm text-[#44546f]">Controle interno de contas a pagar e receber, liquidações parciais e estornos registrados. Valores são BRL em centavos; não há dados de pacientes, emissão fiscal ou convênios neste módulo.</p>
    <p className="rounded-lg border border-[#e2b866] bg-[#fff8e6] p-3 text-sm text-[#6b4d0f]">Este módulo registra movimentações administrativas e não substitui escrituração contábil ou emissão fiscal.</p>
    {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-[#dcfff1] p-3 text-sm">{message}</p>}
    <section className={accessPanel}>
      {unitContext.showUnitSelector && <label className="block max-w-xl text-sm font-semibold">Unidade/Filial
        <select aria-label="Selecionar unidade/filial financeira" className={field} value={workspace} onChange={event => { setSummary(null); setWorkspace(event.target.value); }}>
          <option value="">Selecione uma unidade/filial</option>
          {workspaces.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
    </section>

    {workspace && <>
      <section className={`${accessPanel} space-y-3`} aria-label="Demonstração do financeiro">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Exemplo de lançamentos financeiros</h2><span className="rounded-full bg-[#f1f2f4] px-2.5 py-1 text-xs font-semibold">Demonstração · não salvo</span></div>
        <p className="text-sm text-[#626f86]">Valores sintéticos para ilustrar contas a receber, contas a pagar e liquidação. Não representam dados ou saldo desta unidade.</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] border-collapse text-left text-sm"><thead><tr className="border-b"><th className="p-2">Tipo</th><th className="p-2">Categoria demonstrativa</th><th className="p-2">Valor</th><th className="p-2">Liquidado</th><th className="p-2">Saldo</th><th className="p-2">Situação</th></tr></thead><tbody>
          <tr className="border-b"><td className="p-2">A receber</td><td className="p-2">Serviços demonstrativos</td><td className="p-2 tabular-nums">R$ 300,00</td><td className="p-2 tabular-nums">R$ 100,00</td><td className="p-2 tabular-nums">R$ 200,00</td><td className="p-2">Parcial</td></tr>
          <tr><td className="p-2">A pagar</td><td className="p-2">Suprimentos demonstrativos</td><td className="p-2 tabular-nums">R$ 180,00</td><td className="p-2 tabular-nums">R$ 0,00</td><td className="p-2 tabular-nums">R$ 180,00</td><td className="p-2">Em aberto</td></tr>
        </tbody></table></div>
        <p className="text-xs text-[#626f86]">A liquidação parcial de R$ 100,00 é apenas ilustrativa; nenhum pagamento ou evento foi registrado.</p>
      </section>
      {summary && <section className={`${accessPanel} space-y-4`}>
        <div><h2 className="text-lg font-bold">Resumo administrativo do livro auxiliar</h2><p className="text-sm text-[#626f86]">Todo o histórico da unidade/filial. Exclui lançamentos anulados; liquidações consideram estornos registrados. Não representa saldo bancário, fluxo de caixa ou escrituração contábil.</p></div>
        <div className="grid gap-3 md:grid-cols-2">
          {summary.map(row => <article key={row.direction} className="rounded-lg border p-4">
            <h3 className="font-semibold">{row.direction === 'receivable' ? 'A receber' : 'A pagar'}</h3>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-[#626f86]">Lançado</dt><dd className="font-semibold tabular-nums">{money(row.recorded_minor)}</dd></div>
              <div><dt className="text-[#626f86]">Liquidado</dt><dd className="font-semibold tabular-nums">{money(row.settled_minor)}</dd></div>
              <div><dt className="text-[#626f86]">Em aberto</dt><dd className="font-semibold tabular-nums">{money(row.outstanding_minor)}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-[#626f86]">{row.entry_count} lançamento(s) ativo(s) · {row.void_count} anulado(s)</p>
          </article>)}
        </div>
      </section>}
      <section className={`${accessPanel} space-y-4`}>
        <div><h2 className="text-lg font-bold">Contas bancárias</h2><p className="text-sm text-[#626f86]">Cadastro de conta e saldo inicial informado. Esse valor permanece como configuração administrativa; não compõe o saldo dos lançamentos nem se conecta a bancos.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={event => {
          event.preventDefault();
          let openingBalanceMinor: number;
          try { openingBalanceMinor = parseOpeningBalance(openingBalance); } catch (reason) { setError((reason as Error).message); return; }
          const payload = { account_name: bankAccountName, bank_name: bankName, opening_balance_minor: openingBalanceMinor, opening_balance_date: openingBalanceDate || null };
          const url = editingBankAccount ? `/gastro-finance/workspaces/${workspace}/bank-accounts/${editingBankAccount.id}` : `/gastro-finance/workspaces/${workspace}/bank-accounts`;
          void action(() => send(url, editingBankAccount ? 'PATCH' : 'POST', payload), editingBankAccount ? 'Conta bancária atualizada.' : 'Conta bancária criada.', () => {
            setEditingBankAccount(null); setBankAccountName(''); setBankName(''); setOpeningBalance('0'); setOpeningBalanceDate('');
          });
        }}>
          <label className="text-sm">Nome da conta<input required maxLength={80} className={field} value={bankAccountName} onChange={event => setBankAccountName(event.target.value)} /></label>
          <label className="text-sm">Banco ou tipo<select required className={field} value={bankName} onChange={event => setBankName(event.target.value)}><option value="">Selecione</option>{bankNames.map(name => <option key={name} value={name}>{name}</option>)}</select></label>
          <label className="text-sm">Saldo inicial<input inputMode="decimal" autoComplete="off" className={field} value={openingBalance} onChange={event => setOpeningBalance(event.target.value)} /></label>
          <label className="text-sm">Data do saldo<input type="date" className={field} value={openingBalanceDate} onChange={event => setOpeningBalanceDate(event.target.value)} /></label>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4"><button disabled={busy} className={accessButton}>{editingBankAccount ? 'Salvar conta' : 'Adicionar conta'}</button>{editingBankAccount && <button type="button" className="min-h-11 rounded-lg border px-4" onClick={() => { setEditingBankAccount(null); setBankAccountName(''); setBankName(''); setOpeningBalance('0'); setOpeningBalanceDate(''); }}>Cancelar edição</button>}</div>
        </form>
        <ul className="divide-y">
          {bankAccounts.map(account => <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"><span>{account.account_name} · {account.bank_name}</span><span className="flex gap-2"><button type="button" className="min-h-9 rounded-lg border px-3" onClick={() => {
            setEditingBankAccount(account); setBankAccountName(account.account_name); setBankName(account.bank_name);
            const minor = Number(account.opening_balance_minor); setOpeningBalance(Number.isSafeInteger(minor) ? `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, '0')}` : '0');
            setOpeningBalanceDate(account.opening_balance_date || '');
          }}>Editar</button><button type="button" disabled={busy} className="min-h-9 rounded-lg border px-3" onClick={() => { if (window.confirm(`Remover a conta “${account.account_name}”?`)) void action(() => send(`/gastro-finance/workspaces/${workspace}/bank-accounts/${account.id}`, 'DELETE'), 'Conta bancária removida.'); }}>Remover</button></span></li>)}
          {bankAccounts.length === 0 && <li className="py-2 text-sm text-[#626f86]">Nenhuma conta cadastrada.</li>}
        </ul>
      </section>

      <section className={`${accessPanel} space-y-4`}>
        <div><h2 className="text-lg font-bold">Transferências entre contas</h2><p className="text-sm text-[#626f86]">Registro administrativo imutável entre duas contas da mesma unidade/filial. Não move valores em bancos, não atualiza saldos e não se conecta a instituições financeiras.</p></div>
        {bankAccounts.length < 2 ? <p className="text-sm text-[#626f86]">Cadastre pelo menos duas contas para registrar uma transferência.</p> : <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={event => {
          event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
          let amountMinor: number;
          try { amountMinor = parseAmount(String(data.get('amount') || '')); } catch (reason) { setError((reason as Error).message); return; }
          void action(() => send(`/gastro-finance/workspaces/${workspace}/account-transfers`, 'POST', {
            source_account_id: data.get('source_account_id'), destination_account_id: data.get('destination_account_id'), amount_minor: amountMinor,
            transfer_date: data.get('transfer_date'), note: data.get('note'), operation_key: crypto.randomUUID(),
          }), 'Transferência registrada para controle interno.', () => form.reset());
        }}>
          <label className="text-sm">Conta de origem<select required name="source_account_id" className={field} defaultValue=""><option value="">Selecione</option>{bankAccounts.map(account => <option key={account.id} value={account.id}>{account.account_name} · {account.bank_name}</option>)}</select></label>
          <label className="text-sm">Conta de destino<select required name="destination_account_id" className={field} defaultValue=""><option value="">Selecione</option>{bankAccounts.map(account => <option key={account.id} value={account.id}>{account.account_name} · {account.bank_name}</option>)}</select></label>
          <label className="text-sm">Valor (R$)<input required name="amount" inputMode="decimal" autoComplete="off" placeholder="0,00" className={field}/></label>
          <label className="text-sm">Data<input required name="transfer_date" type="date" className={field}/></label>
          <label className="text-sm">Observação (opcional)<input maxLength={240} name="note" className={field}/></label>
          <button disabled={busy} className={`${accessButton} sm:col-span-2 lg:col-span-5`}>Registrar transferência</button>
        </form>}
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] border-collapse text-left text-sm"><thead><tr className="border-b"><th className="p-2">Data</th><th className="p-2">Origem</th><th className="p-2">Destino</th><th className="p-2">Valor</th><th className="p-2">Observação</th><th className="p-2">Registrada em</th></tr></thead><tbody>
          {accountTransfers.map(transfer => <tr key={transfer.id} className="border-b"><td className="p-2">{new Date(`${transfer.transfer_date}T12:00:00`).toLocaleDateString('pt-BR')}</td><td className="p-2">{transfer.source_account_label}</td><td className="p-2">{transfer.destination_account_label}</td><td className="p-2 tabular-nums">{money(transfer.amount_minor)}</td><td className="p-2">{transfer.note || '—'}</td><td className="p-2">{new Date(transfer.created_at).toLocaleString('pt-BR')}</td></tr>)}
        </tbody></table></div>
        {accountTransfers.length === 0 && <p className="text-sm text-[#626f86]">Nenhuma transferência registrada.</p>}
      </section>

      <section className={`${accessPanel} space-y-4`}>
        <div><h2 className="text-lg font-bold">Categorias financeiras</h2><p className="text-sm text-[#626f86]">Organize categorias de receita e despesa. A categoria e o nome usados em um lançamento ficam preservados no histórico.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={event => {
          event.preventDefault();
          void action(() => send(`/gastro-finance/workspaces/${workspace}/categories`, 'POST', { direction: categoryDirection, name: categoryName, parent_id: categoryParent || undefined }), 'Categoria criada.', () => { setCategoryName(''); setCategoryParent(''); setCategoryDirection(''); });
        }}>
          <label className="text-sm">Tipo<select required className={field} value={categoryDirection} onChange={event => { setCategoryDirection(event.target.value); setCategoryParent(''); }}><option value="">Selecione</option><option value="payable">Despesa</option><option value="receivable">Receita</option></select></label>
          <label className="text-sm">Nome<input required maxLength={80} className={field} value={categoryName} onChange={event => setCategoryName(event.target.value)} /></label>
          <label className="text-sm">Categoria mãe<select className={field} disabled={!categoryDirection} value={categoryParent} onChange={event => setCategoryParent(event.target.value)}><option value="">Nenhuma</option>{categories.filter(category => category.direction === categoryDirection).map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <button disabled={busy} className={`${accessButton} self-end`}>Adicionar categoria</button>
        </form>
        <ul className="divide-y">
          {categories.map(category => <li key={category.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
            {editingCategory?.id === category.id ? <form className="flex flex-1 flex-wrap items-center gap-2" onSubmit={event => { event.preventDefault(); void action(() => send(`/gastro-finance/workspaces/${workspace}/categories/${category.id}`, 'PATCH', { name: editingCategoryName }), 'Categoria atualizada.', () => setEditingCategory(null)); }}>
              <label className="sr-only" htmlFor={`finance-category-${category.id}`}>Nome da categoria</label><input id={`finance-category-${category.id}`} required maxLength={80} className={field} value={editingCategoryName} onChange={event => setEditingCategoryName(event.target.value)} />
              <button disabled={busy} className={`${accessButton} min-h-9`}>Salvar</button><button type="button" className="min-h-9 rounded-lg border px-3" onClick={() => setEditingCategory(null)}>Cancelar</button>
            </form> : <span>{category.direction === 'payable' ? 'Despesa' : 'Receita'} · {category.parent_id ? `${categories.find(parent => parent.id === category.parent_id)?.name || 'Categoria mãe'} › ` : ''}{category.name}</span>}
            {editingCategory?.id !== category.id && <span className="flex gap-2"><button type="button" className="min-h-9 rounded-lg border px-3" onClick={() => { setEditingCategory(category); setEditingCategoryName(category.name); }}>Editar</button><button type="button" disabled={busy} className="min-h-9 rounded-lg border px-3" onClick={() => { if (window.confirm(`Remover a categoria “${category.name}”? Categorias com filhos ou lançamentos vinculados não podem ser removidas.`)) void action(() => send(`/gastro-finance/workspaces/${workspace}/categories/${category.id}`, 'DELETE'), 'Categoria removida.'); }}>Remover</button></span>}
          </li>)}
          {categories.length === 0 && <li className="py-2 text-sm text-[#626f86]">Nenhuma categoria configurável.</li>}
        </ul>
      </section>

      <section className={`${accessPanel} space-y-4`}>
        <div><h2 className="text-lg font-bold">Centros de custo</h2><p className="text-sm text-[#626f86]">Cadastro administrativo por unidade/filial. Não altera saldo, lançamento ou liquidação.</p></div>
        <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
          event.preventDefault();
          void action(() => send(`/gastro-finance/workspaces/${workspace}/cost-centers`, 'POST', { name: costCenterName }), 'Centro de custo criado.', () => setCostCenterName(''));
        }}><label className="min-w-60 flex-1 text-sm">Nome<input required maxLength={80} className={field} value={costCenterName} onChange={event => setCostCenterName(event.target.value)} /></label><button disabled={busy} className={accessButton}>Adicionar centro</button></form>
        <ul className="divide-y">
          {costCenters.map(center => <li key={center.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
            {editingCostCenter?.id === center.id ? <form className="flex flex-1 flex-wrap items-center gap-2" onSubmit={event => { event.preventDefault(); void action(() => send(`/gastro-finance/workspaces/${workspace}/cost-centers/${center.id}`, 'PATCH', { name: editingCostCenterName }), 'Centro de custo atualizado.', () => setEditingCostCenter(null)); }}>
              <label className="sr-only" htmlFor={`cost-center-${center.id}`}>Nome do centro de custo</label><input id={`cost-center-${center.id}`} required maxLength={80} className={field} value={editingCostCenterName} onChange={event => setEditingCostCenterName(event.target.value)} />
              <button disabled={busy} className={`${accessButton} min-h-9`}>Salvar</button><button type="button" className="min-h-9 rounded-lg border px-3" onClick={() => setEditingCostCenter(null)}>Cancelar</button>
            </form> : <span>{center.name}</span>}
            {editingCostCenter?.id !== center.id && <span className="flex gap-2"><button type="button" className="min-h-9 rounded-lg border px-3" onClick={() => { setEditingCostCenter(center); setEditingCostCenterName(center.name); }}>Editar</button><button type="button" disabled={busy} className="min-h-9 rounded-lg border px-3" onClick={() => { if (window.confirm(`Remover o centro de custo “${center.name}”?`)) void action(() => send(`/gastro-finance/workspaces/${workspace}/cost-centers/${center.id}`, 'DELETE'), 'Centro de custo removido.'); }}>Remover</button></span>}
          </li>)}
          {costCenters.length === 0 && <li className="py-2 text-sm text-[#626f86]">Nenhum centro de custo cadastrado.</li>}
        </ul>
      </section>

      <section className={`${accessPanel} space-y-4`}>
        <div><h2 className="text-lg font-bold">Formas de pagamento</h2><p className="text-sm text-[#626f86]">Cadastre formas personalizadas para a unidade/filial. Novas liquidações podem usar as formas ativas; renomear ou desativar mantém o rótulo histórico.</p></div>
        <form className="grid gap-3 sm:grid-cols-3" onSubmit={event => {
          event.preventDefault();
          void action(() => send(`/gastro-finance/workspaces/${workspace}/payment-methods`, 'POST', { method_type: paymentMethodType, display_name: paymentMethodName }), 'Forma de pagamento criada.', () => setPaymentMethodName(''));
        }}>
          <label className="text-sm">Tipo<select required className={field} value={paymentMethodType} onChange={event => setPaymentMethodType(event.target.value)}>{Object.entries(methodLabels).filter(([key]) => !['card', 'other'].includes(key)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="text-sm">Nome de exibição<input required maxLength={80} className={field} value={paymentMethodName} onChange={event => setPaymentMethodName(event.target.value)} /></label>
          <button disabled={busy} className={`${accessButton} self-end`}>Adicionar forma</button>
        </form>
        <ul className="divide-y">
          {paymentMethods.map(method => <li key={method.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
            {editingPaymentMethod?.id === method.id ? <form className="flex flex-1 flex-wrap items-center gap-2" onSubmit={event => { event.preventDefault(); void action(() => send(`/gastro-finance/workspaces/${workspace}/payment-methods/${method.id}`, 'PATCH', { display_name: editingPaymentMethodName }), 'Forma de pagamento atualizada.', () => setEditingPaymentMethod(null)); }}>
              <label className="sr-only" htmlFor={`payment-method-${method.id}`}>Nome de exibição</label><input id={`payment-method-${method.id}`} required maxLength={80} className={field} value={editingPaymentMethodName} onChange={event => setEditingPaymentMethodName(event.target.value)} />
              <button disabled={busy} className={`${accessButton} min-h-9`}>Salvar nome</button><button type="button" className="min-h-9 rounded-lg border px-3" onClick={() => setEditingPaymentMethod(null)}>Cancelar</button>
            </form> : <span>{methodLabels[method.method_type] || method.method_type} · {method.display_name} · {method.enabled ? 'Ativa' : 'Desativada'}</span>}
            {editingPaymentMethod?.id !== method.id && <span className="flex gap-2"><button type="button" className="min-h-9 rounded-lg border px-3" onClick={() => { setEditingPaymentMethod(method); setEditingPaymentMethodName(method.display_name); }}>Editar nome</button><button type="button" disabled={busy} aria-pressed={method.enabled} className="min-h-9 rounded-lg border px-3" onClick={() => void action(() => send(`/gastro-finance/workspaces/${workspace}/payment-methods/${method.id}`, 'PATCH', { enabled: !method.enabled }), method.enabled ? 'Forma de pagamento desativada.' : 'Forma de pagamento ativada.')}>{method.enabled ? 'Desativar' : 'Ativar'}</button></span>}
          </li>)}
          {paymentMethods.length === 0 && <li className="py-2 text-sm text-[#626f86]">Nenhuma forma personalizada cadastrada.</li>}
        </ul>
      </section>

      <section className={`${accessPanel} space-y-3`}>
        <div><h2 className="text-lg font-bold">Novo lançamento</h2><p className="text-sm text-[#626f86]">Um lançamento é imutável. Para corrigir antes de liquidar, anule-o e crie outro.</p></div>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6" onSubmit={event => {
          event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
          let amountMinor: number;
          try { amountMinor = parseAmount(String(data.get('amount') || '')); } catch (reason) { setError((reason as Error).message); return; }
          const selectedCategory = String(data.get('category_choice') || '');
          const categoryPayload = selectedCategory.startsWith('custom:') ? { category_id: selectedCategory.slice('custom:'.length) } : { category: selectedCategory };
          void action(async () => { await send(`/gastro-finance/workspaces/${workspace}/entries`, 'POST', { direction: data.get('direction'), ...categoryPayload, bank_account_id: data.get('bank_account_id'), amount_minor: amountMinor, due_on: data.get('due_on') || undefined, operation_key: crypto.randomUUID() }); }, 'Lançamento criado.', () => form.reset());
        }}>
          <label className="text-sm">Tipo<select required name="direction" className={field} value={entryDirection} onChange={event => setEntryDirection(event.target.value as Entry['direction'])}><option value="receivable">A receber</option><option value="payable">A pagar</option></select></label>
          <label className="text-sm">Categoria<select required name="category_choice" className={field}><optgroup label="Categorias da Orbita">{Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</optgroup><optgroup label="Categorias desta unidade/filial">{categories.filter(category => category.direction === entryDirection).map(category => <option key={category.id} value={`custom:${category.id}`}>{category.parent_id ? `${categories.find(parent => parent.id === category.parent_id)?.name || ''} › ` : ''}{category.name}</option>)}</optgroup></select></label>
          <label className="text-sm">Conta<select required name="bank_account_id" className={field} defaultValue=""><option value="" disabled>Selecione uma conta</option>{bankAccounts.map(account => <option key={account.id} value={account.id}>{account.bank_name} · {account.account_name}</option>)}</select></label>
          <label className="text-sm">Valor (R$)<input required name="amount" inputMode="decimal" autoComplete="off" placeholder="0,00" className={field}/></label>
          <label className="text-sm">Vencimento<input name="due_on" type="date" className={field}/></label>
          <button disabled={busy || bankAccounts.length === 0} className={`${accessButton} self-end`}>Criar lançamento</button>
        </form>
        {bankAccounts.length === 0 && <p className="text-sm text-[#626f86]">Cadastre uma conta bancária antes de criar um lançamento.</p>}
      </section>

      <section className={`${accessPanel} space-y-4`}>
        <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold">Lançamentos</h2><p className="text-sm text-[#626f86]">O saldo em aberto é calculado no servidor pelas liquidações e estornos registrados.</p></div>
          <div className="flex flex-wrap gap-2"><label className="text-sm">Tipo<select aria-label="Filtrar tipo de lançamento" className={field} value={direction} onChange={event => setDirection(event.target.value)}><option value="all">Todos</option><option value="receivable">A receber</option><option value="payable">A pagar</option></select></label>
            <label className="text-sm">Situação<select aria-label="Filtrar situação" className={field} value={status} onChange={event => setStatus(event.target.value)}><option value="all">Todas</option><option value="open">Em aberto</option><option value="partial">Parcial</option><option value="settled">Liquidado</option><option value="void">Anulado</option></select></label></div>
        </div>
        <div className="overflow-x-auto"><table className="w-full min-w-[960px] border-collapse text-left text-sm"><thead><tr className="border-b"><th className="p-2">Criado</th><th className="p-2">Tipo</th><th className="p-2">Categoria</th><th className="p-2">Conta</th><th className="p-2">Vencimento</th><th className="p-2">Valor</th><th className="p-2">Liquidado</th><th className="p-2">Saldo</th><th className="p-2">Situação</th><th className="p-2">Ação</th></tr></thead><tbody>
          {entries.map(entry => <tr key={entry.id} className="border-b"><td className="p-2">{new Date(entry.created_at).toLocaleDateString('pt-BR')}</td><td className="p-2">{entry.direction === 'receivable' ? 'A receber' : 'A pagar'}</td><td className="p-2">{categoryLabels[entry.category] || entry.category}</td><td className="p-2">{entry.bank_account_label || '—'}</td><td className="p-2">{entry.due_on ? new Date(`${entry.due_on}T12:00:00`).toLocaleDateString('pt-BR') : '—'}</td><td className="p-2 tabular-nums">{money(entry.amount_minor)}</td><td className="p-2 tabular-nums">{money(entry.settled_minor)}</td><td className="p-2 tabular-nums">{money(entry.balance_minor)}</td><td className="p-2">{statusLabels[entry.status]}</td><td className="p-2"><div className="flex gap-2">{entry.status !== 'void' && Number(entry.balance_minor) > 0 && <button className="min-h-11 rounded-lg border px-3" onClick={() => setSettling(entry)}>Liquidar</button>}{entry.status === 'open' && entry.settled_minor === '0' && <button className="min-h-11 rounded-lg border border-[#ae2a19] px-3 text-[#ae2a19]" disabled={busy} onClick={() => void action(() => send(`/gastro-finance/workspaces/${workspace}/entries/${entry.id}/void`, 'POST'), 'Lançamento anulado.')}>Anular</button>}</div></td></tr>)}
        </tbody></table></div>
        {entries.length === 0 && <p className="text-sm text-[#626f86]">Nenhum lançamento neste filtro.</p>}
        {settling && <form className="grid gap-3 rounded-lg border border-[#9aaeb1] p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={event => {
          event.preventDefault(); const form = event.currentTarget; const data = new FormData(form);
          let amountMinor: number;
          try { amountMinor = parseAmount(String(data.get('amount') || '')); } catch (reason) { setError((reason as Error).message); return; }
          const selectedMethod = String(data.get('method') || '');
          const methodPayload = selectedMethod.startsWith('custom:') ? { payment_method_id: selectedMethod.slice('custom:'.length) } : { method: selectedMethod };
          void action(async () => { await send(`/gastro-finance/workspaces/${workspace}/entries/${settling.id}/settlements`, 'POST', { amount_minor: amountMinor, ...methodPayload, operation_key: crypto.randomUUID() }); }, 'Liquidação registrada.', () => setSettling(null));
        }}><h3 className="font-semibold sm:col-span-2 lg:col-span-4">Liquidar lançamento · saldo {money(settling.balance_minor)}</h3>
          <label className="text-sm">Valor (R$)<input required name="amount" inputMode="decimal" autoComplete="off" placeholder="0,00" className={field}/></label><label className="text-sm">Forma<select name="method" className={field}>{Object.entries(methodLabels).filter(([key]) => !['card', 'other'].includes(key)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}{paymentMethods.some(method => method.enabled) && <optgroup label="Formas personalizadas">{paymentMethods.filter(method => method.enabled).map(method => <option key={method.id} value={`custom:${method.id}`}>{method.display_name}</option>)}</optgroup>}</select></label>
          <button disabled={busy} className={`${accessButton} self-end`}>Registrar liquidação</button><button type="button" className="min-h-11 rounded-lg border px-4" onClick={() => setSettling(null)}>Cancelar</button>
        </form>}
      </section>

      <section className={`${accessPanel} space-y-4`}>
        <div><h2 className="text-lg font-bold">Histórico de liquidações</h2><p className="text-sm text-[#626f86]">Eventos são imutáveis. Estornos acrescentam uma linha de reversão, sem apagar o pagamento original.</p></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-left text-sm"><thead><tr className="border-b"><th className="p-2">Data</th><th className="p-2">Lançamento</th><th className="p-2">Evento</th><th className="p-2">Valor</th><th className="p-2">Forma</th><th className="p-2">Motivo</th><th className="p-2">Ação</th></tr></thead><tbody>
          {movements.map(movement => <tr key={movement.id} className="border-b"><td className="p-2">{new Date(movement.created_at).toLocaleString('pt-BR')}</td><td className="p-2">{movement.direction === 'receivable' ? 'A receber' : 'A pagar'} · {categoryLabels[movement.category] || movement.category}</td><td className="p-2">{movement.movement_type === 'settlement' ? 'Liquidação' : 'Estorno'}</td><td className="p-2 tabular-nums">{money(movement.amount_minor)}</td><td className="p-2">{movement.method_label || methodLabels[movement.method] || movement.method}</td><td className="p-2">{movement.reversal_reason ? reversalLabels[movement.reversal_reason] || movement.reversal_reason : '—'}</td><td className="p-2">{movement.movement_type === 'settlement' && !movement.is_reversed && <button className="min-h-11 rounded-lg border px-3" onClick={() => setReversing(movement)}>Estornar</button>}</td></tr>)}
        </tbody></table></div>
        {movements.length === 0 && <p className="text-sm text-[#626f86]">Ainda não há liquidações.</p>}
        {reversing && <form className="grid gap-3 rounded-lg border border-[#9aaeb1] p-4 sm:grid-cols-3" onSubmit={event => {
          event.preventDefault(); const data = new FormData(event.currentTarget);
          void action(() => send(`/gastro-finance/workspaces/${workspace}/movements/${reversing.id}/reversal`, 'POST', { reason: data.get('reason'), operation_key: crypto.randomUUID() }), 'Estorno registrado como novo evento.', () => setReversing(null));
        }}><h3 className="font-semibold sm:col-span-3">Estornar liquidação de {money(reversing.amount_minor)}</h3><label className="text-sm">Motivo<select name="reason" className={field}>{Object.entries(reversalLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><button disabled={busy} className={`${accessButton} self-end`}>Confirmar estorno</button><button type="button" className="min-h-11 rounded-lg border px-4" onClick={() => setReversing(null)}>Cancelar</button></form>}
      </section>
    </>}
  </AccessShell>;
}
