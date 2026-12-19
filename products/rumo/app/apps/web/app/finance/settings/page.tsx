'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, CircleAlert, ExternalLink, KeyRound, Link2, Save, ShieldCheck, Webhook } from 'lucide-react';
import { api } from '@/lib/api-client';
import type { Board, User } from '@/lib/api-contract';
import { getToken } from '@/lib/session';
import { AppHeader, WorkspaceSidebar } from '@/components/ui';
import { AuthScreen } from '@/components/auth-screen';
import { OrbitLoadingState } from '@/components/orbit-loading-state';

type FinanceSettings = {
  configured: boolean; enabled: boolean; syncEnabled: boolean; syncIntervalSeconds: number; itemIds: string[];
  clientIdHint: string | null; clientSecretConfigured: boolean; webhookEnabled: boolean; webhookUrl: string | null;
  webhookSecretConfigured: boolean; lastTestAt: string | null; lastTestStatus: string | null;
};
type FinanceEvent = { id: string; provider_event_id: string; event_type: string; state: string; attempt_count: number; last_error_code: string | null; received_at: string; processed_at: string | null };

const field = 'min-h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm';
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50';

export default function FinanceSettingsPage() {
  const router = useRouter(); const [user, setUser] = useState<User | null>(null); const [boards, setBoards] = useState<Board[]>([]);
  const [settings, setSettings] = useState<FinanceSettings | null>(null); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [testing, setTesting] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [events, setEvents] = useState<FinanceEvent[]>([]);
  const [enabled, setEnabled] = useState(false); const [syncEnabled, setSyncEnabled] = useState(false); const [syncIntervalSeconds, setSyncIntervalSeconds] = useState(86400); const [itemIds, setItemIds] = useState(''); const [clientId, setClientId] = useState(''); const [clientSecret, setClientSecret] = useState(''); const [webhookEnabled, setWebhookEnabled] = useState(false); const [webhookSigningSecret, setWebhookSigningSecret] = useState('');

  const load = useCallback(async () => {
    if (!getToken()) { setLoading(false); return; }
    try {
      const [account, allBoards, current, webhookEvents] = await Promise.all([api<User>('/auth/me'), api<Board[]>('/boards'), api<FinanceSettings>('/finance/settings'), api<FinanceEvent[]>('/finance/events')]);
      setUser(account); setBoards(allBoards); setSettings(current); setEvents(webhookEvents); setEnabled(current.enabled); setSyncEnabled(current.syncEnabled); setSyncIntervalSeconds(current.syncIntervalSeconds || 86400); setItemIds(current.itemIds.join(', ')); setWebhookEnabled(current.webhookEnabled);
    } catch (reason) { setError((reason as Error).message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    const items = [...new Set(itemIds.split(/[\n,;]+/).map(item => item.trim()).filter(Boolean))];
    if (items.length > 5) { setError('O conector pessoal MeuPluggy admite até cinco conexões.'); setSaving(false); return; }
    try {
      const body: Record<string, unknown> = { enabled, syncEnabled, syncIntervalSeconds, itemIds: items, webhookEnabled };
      if (clientId.trim()) body.clientId = clientId.trim();
      if (clientSecret.trim()) body.clientSecret = clientSecret;
      if (webhookSigningSecret.trim()) body.webhookSigningSecret = webhookSigningSecret;
      await api('/finance/settings', { method: 'PUT', body: JSON.stringify(body) });
      setClientSecret(''); setWebhookSigningSecret(''); setClientId(''); setNotice('Configuração salva. Os segredos foram enviados ao backend e não ficam visíveis nesta tela.');
      await load();
    } catch (reason) { setError((reason as Error).message); }
    finally { setSaving(false); }
  }

  async function testConnection() {
    setTesting(true); setError(''); setNotice('');
    try { const result = await api<{ status?: string; message?: string }>('/finance/settings/test', { method: 'POST' }); setNotice(result.message || `Teste concluído: ${result.status || 'conexão válida'}.`); await load(); }
    catch (reason) { setError((reason as Error).message); await load(); }
    finally { setTesting(false); }
  }
  async function retryEvent(id: string) {
    try { await api(`/finance/events/${id}/retry`, { method: 'POST' }); setNotice('Evento colocado na fila para nova execução.'); await load(); }
    catch (reason) { setError((reason as Error).message); }
  }
  async function deleteFinanceData() {
    if (window.prompt('Para apagar os dados financeiros locais, digite APAGAR DADOS FINANCEIROS') !== 'APAGAR DADOS FINANCEIROS') return;
    setSaving(true); setError(''); setNotice('');
    try { await api('/finance/data/delete', { method: 'POST', body: JSON.stringify({ confirmation: 'APAGAR_DADOS_FINANCEIROS' }) }); setNotice('Dados financeiros locais apagados. Revogue separadamente a autorização do MeuPluggy.'); await load(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setSaving(false); }
  }

  if (loading) return <OrbitLoadingState />;
  if (!user) return <AuthScreen onDone={account => { setUser(account); void load(); }} />;

  return <div className="flex min-h-screen flex-col bg-[var(--orbit-product-surface)]"><AppHeader user={user} boards={boards} /><div className="flex min-h-0 flex-1"><WorkspaceSidebar boards={boards} onCreate={() => router.push('/boards?create=1')} onChoose={id => router.push(`/board/${id}`)} /><main className="min-w-0 flex-1 p-3 sm:p-6"><div className="mx-auto max-w-4xl space-y-5">
    <header className="flex flex-wrap items-center gap-3"><button aria-label="Voltar para finanças" onClick={() => router.push('/finance')} className="grid h-10 w-10 place-items-center rounded-lg border border-slate-300 bg-white"><ArrowLeft size={18} /></button><div className="min-w-0 flex-1"><h1 className="text-2xl font-bold">Integração financeira</h1><p className="text-sm text-slate-600">Configure o acesso pessoal ao MeuPluggy e a sincronização.</p></div></header>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><h2 className="flex items-center gap-2 font-semibold text-emerald-950"><ShieldCheck size={18} />Uso pessoal e produção</h2><p className="mt-2 text-sm leading-6 text-emerald-950">Esta tela é configurada para o conector MeuPluggy com dados reais que você já autorizou na sua própria conta. O aplicativo não oferece Sandbox, acesso a contas de terceiros nem operações de pagamento. No plano pessoal gratuito, são permitidas até cinco conexões; MeuPluggy atualiza diariamente e os IDs dos itens devem ser cadastrados manualmente.</p><a href="https://meu.pluggy.ai" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-emerald-900 underline">Abrir Meu Pluggy <ExternalLink size={14} /></a></section>
    <form onSubmit={save} className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"><h2 className="flex items-center gap-2 text-lg font-bold"><KeyRound size={18} />Credenciais e conexões</h2><p className="mt-1 text-sm text-slate-600">Client ID e secret são usados somente pelo servidor. O secret nunca é retornado pela API; deixe o campo vazio para manter o valor atual.</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="grid min-w-0 gap-1 text-sm font-medium">Client ID<input value={clientId} onChange={event => setClientId(event.target.value)} autoComplete="off" maxLength={100} placeholder={settings?.clientIdHint || 'ID da aplicação Pluggy'} className={field} /><span className="text-xs font-normal text-slate-500">{settings?.clientIdHint ? `Configurado · ${settings.clientIdHint}` : 'Ainda não configurado'}</span></label><label className="grid min-w-0 gap-1 text-sm font-medium">Client Secret<input type="password" value={clientSecret} onChange={event => setClientSecret(event.target.value)} autoComplete="new-password" maxLength={200} placeholder={settings?.clientSecretConfigured ? 'Já configurado · digite apenas para substituir' : 'Secret da aplicação Pluggy'} className={field} /><span className="text-xs font-normal text-slate-500">{settings?.clientSecretConfigured ? 'Secret armazenado; valor oculto.' : 'A credencial real será provisionada pelo titular.'}</span></label></div><label className="mt-4 grid gap-1 text-sm font-medium">IDs dos itens MeuPluggy<input value={itemIds} onChange={event => setItemIds(event.target.value)} maxLength={600} placeholder="Cole até cinco itemIds separados por vírgula" className={field} /><span className="text-xs font-normal leading-5 text-slate-500">Obtenha cada ID na página Demo da aplicação Pluggy após escolher MeuPluggy. Quando renovar a autorização anual, confirme o novo itemId antes de atualizar esta lista.</span></label><div className="mt-4 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />Ativar leitura financeira</label><button type="button" disabled={testing || saving || Boolean(clientId.trim() || clientSecret.trim()) || !settings?.clientSecretConfigured} onClick={() => void testConnection()} className={`${button} border border-slate-300 bg-white text-slate-800`}><Link2 size={16} />{testing ? 'Testando…' : 'Testar credenciais'}</button><span className="text-xs text-slate-500">Salve alterações antes do teste. Último teste: {settings?.lastTestAt ? `${new Date(settings.lastTestAt).toLocaleString('pt-BR')} · ${settings.lastTestStatus || 'concluído'}` : 'ainda não testado'}</span></div></section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"><h2 className="text-lg font-bold">Sincronização</h2><p className="mt-1 text-sm text-slate-600">Os itens proxy do MeuPluggy refletem a atualização diária da origem e não aceitam atualização manual pela API. O botão de sincronização solicita apenas nova leitura/cache dos dados autorizados.</p><div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={syncEnabled} onChange={event => setSyncEnabled(event.target.checked)} />Habilitar leitura periódica</label><label className="grid gap-1 text-sm font-medium">Intervalo mínimo<select value={syncIntervalSeconds} onChange={event => setSyncIntervalSeconds(Number(event.target.value))} className={field}><option value={86400}>24 horas</option><option value={172800}>48 horas</option><option value={604800}>7 dias</option></select></label></div><p className="mt-3 text-xs text-slate-500">A frequência não força atualização no banco. Ela limita a frequência com que o Rumo consulta a API Pluggy e mantém cache local.</p></section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"><h2 className="flex items-center gap-2 text-lg font-bold"><Webhook size={18} />Webhooks (opcional)</h2><p className="mt-1 text-sm leading-6 text-slate-600">No plano gratuito, a configuração administrativa de webhooks pela API pode não estar habilitada. Se disponível para a sua conta, configure o endereço no Dashboard Pluggy; este produto não tenta criar webhooks pela API. A recepção exige HTTPS público e assinatura válida.</p><div className="mt-3 rounded-lg bg-slate-50 p-3"><p className="text-xs font-semibold uppercase text-slate-500">URL de recebimento</p><code className="mt-1 block break-all text-sm">{settings?.webhookUrl || 'URL informada pelo servidor após implantação'}</code></div><label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={webhookEnabled} onChange={event => setWebhookEnabled(event.target.checked)} />Habilitar recepção assinada de eventos</label><label className="mt-3 grid gap-1 text-sm font-medium">Segredo de assinatura<input type="password" value={webhookSigningSecret} onChange={event => setWebhookSigningSecret(event.target.value)} autoComplete="new-password" maxLength={200} placeholder={settings?.webhookSecretConfigured ? 'Já configurado · digite apenas para substituir' : 'Segredo fornecido/configurado no Dashboard Pluggy'} className={field} /><span className="text-xs font-normal text-slate-500">{settings?.webhookSecretConfigured ? 'Segredo existente oculto.' : 'Não armazenamos o valor no navegador.'}</span></label><div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950"><CircleAlert size={16} className="mt-0.5 shrink-0" /><p>Configure os eventos e o segredo no Dashboard da Pluggy se essa opção estiver habilitada para sua conta. O plano Free/MeuPluggy pode não permitir gerenciamento via API; nesse caso, mantenha a sincronização periódica. Não use IP local nem URL HTTP.</p></div></section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">Histórico de eventos</h2><p className="text-sm text-slate-600">Recepção, deduplicação e processamento determinístico sem chamada à IA.</p></div><button type="button" onClick={() => void load()} className={`${button} border border-slate-300 bg-white`}><Webhook size={15} />Atualizar</button></div><div className="mt-3 divide-y divide-slate-100">{events.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><div className="min-w-0"><p className="font-semibold">{item.event_type} · {item.state}</p><p className="mt-0.5 text-xs text-slate-500">Recebido {new Date(item.received_at).toLocaleString('pt-BR')} · tentativas {item.attempt_count}{item.processed_at ? ` · processado ${new Date(item.processed_at).toLocaleString('pt-BR')}` : ''}{item.last_error_code ? ` · erro ${item.last_error_code}` : ''}</p></div>{item.state === 'failed' && <button type="button" onClick={() => void retryEvent(item.id)} className={`${button} border border-amber-700 bg-white text-amber-900`}>Reprocessar</button>}</article>)}{!events.length && <p className="py-4 text-sm text-slate-500">Nenhum webhook recebido ainda.</p>}</div></section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"><h2 className="text-lg font-bold">Agente financeiro</h2><p className="mt-1 text-sm leading-6 text-slate-600">A Caixa de Agentes está integrada em modo consultivo e somente leitura. Categorias, registros, metas, orçamentos e fatos declarados podem ser editados pelos formulários do dashboard. A execução autônoma de alterações pelo agente depende da extensão segura do contrato central de ferramentas e ainda não está habilitada.</p></section>
      <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => router.push('/finance')} className={`${button} border border-slate-300 bg-white`}>Cancelar</button><button disabled={saving} className={`${button} bg-[var(--orbit-brand)] text-white`}><Save size={16} />{saving ? 'Salvando…' : 'Salvar configurações'}</button></div>
    </form>
    <section className="rounded-xl border border-slate-200 bg-slate-50 p-4"><h2 className="flex items-center gap-2 font-semibold"><CheckCircle2 size={17} />Conexão pessoal no Pluggy</h2><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-slate-700"><li>Conecte seus bancos em sua conta Meu Pluggy e autorize cada instituição por lá.</li><li>No Dashboard Pluggy, usando a mesma conta, abra a aplicação → Demo → Conectar Conta e escolha o conector <strong>MeuPluggy</strong>, sem selecionar Sandbox ou conexão bancária direta.</li><li>Copie o itemId de cada conexão MeuPluggy e salve nesta página; o plano gratuito limita até cinco.</li><li>Insira Client ID e Client Secret reais nos campos acima. Nunca os cole em conversas, logs ou frontend público.</li><li>Execute o teste de credenciais e então leia o dashboard. A autorização da aplicação ao Meu Pluggy dura um ano; o item informa a expiração.</li></ol><a href="https://docs.pluggy.ai/pt/docs/guides/meu-pluggy-personal-use" target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[var(--orbit-brand)] underline">Abrir guia oficial de uso pessoal <ExternalLink size={14} /></a></section>
    <section className="rounded-xl border border-rose-200 bg-rose-50 p-4"><h2 className="font-semibold text-rose-950">Privacidade e exclusão</h2><p className="mt-1 text-sm leading-5 text-rose-900">Esta ação apaga do Rumo credenciais, conexões em cache, registros, eventos, planejamentos, conhecimento e conversas do agente financeiro. Ela não revoga a autorização no MeuPluggy; faça isso também na conta Pluggy para cortar o acesso externo.</p><button type="button" disabled={saving} onClick={() => void deleteFinanceData()} className={`${button} mt-3 border border-rose-700 bg-white text-rose-900`}>Apagar dados financeiros locais</button></section>
  </div></main></div></div>;
}
