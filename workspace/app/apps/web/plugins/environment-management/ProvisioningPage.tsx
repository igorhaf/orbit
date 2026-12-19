'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUpRight, Boxes, CirclePlus, Layers3, LoaderCircle } from 'lucide-react';
import { AccessShell, accessButton as button, accessPanel as panel } from '@/components/access-shell';
import { api, send } from '@/lib/api-client';
import type { User } from '@/lib/api-contract';
import { usePluginAvailability } from '@/lib/plugin-availability';

type Group = { id: string; name: string; board_count?: number };
type Environment = { id: string; name: string; monitoringOnly?: boolean };
type ProvisioningOptions = { groups: Group[]; environments: Environment[] };
type ProvisionResult = { ok: boolean; environment?: { id: string; name: string; path: string; ports: { web: number; api: number }; status: string }; environmentId?: string; boardId?: string; title?: string; listCount?: number; cardCount?: number; workspaceUrl?: string };

export default function ProvisioningPage() {
  const availability = usePluginAvailability();
  const canRead = availability.enabled('environment-management', 'environments.read');
  const canManage = availability.enabled('environment-management', 'environments.manage');
  const [user, setUser] = useState<User | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [newEnvironmentId, setNewEnvironmentId] = useState('');
  const [boardEnvironmentId, setBoardEnvironmentId] = useState('');
  const [environmentName, setEnvironmentName] = useState('');
  const [boardTitle, setBoardTitle] = useState('');
  const [groupId, setGroupId] = useState('');
  const [busy, setBusy] = useState('');
  const [optionsLoaded, setOptionsLoaded] = useState(false);
  const loadingOptions = canRead && !optionsLoaded;
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<ProvisionResult | null>(null);

  useEffect(() => {
    let active = true;
    void api<User>('/auth/me').then(value => { if (active) setUser(value); }).catch(() => undefined);
    if (canRead) void api<ProvisioningOptions>('/environment-management/provision/options')
      .then(options => { if (active) { setGroups(options.groups); setGroupId(current => current || options.groups[0]?.id || ''); setEnvironments(options.environments); } })
      .catch(cause => { if (active) setError((cause as Error).message); })
      .finally(() => { if (active) setOptionsLoaded(true); });
    return () => { active = false; };
  }, [canRead]);

  async function createEnvironment(event: FormEvent) {
    event.preventDefault(); setBusy('environment'); setError(''); setMessage(''); setResult(null);
    try {
      const value = await send<ProvisionResult>('/environment-management/provision/environments', 'POST', { id: newEnvironmentId, name: environmentName });
      setResult(value); setMessage('Ambiente gerado e listado no Workspace. Ele permanece parado até instalação e configuração próprias.');
      if (value.environment) { setEnvironments(current => [...current.filter(item => item.id !== value.environment!.id), { id: value.environment!.id, name: value.environment!.name, monitoringOnly: true }]); setBoardEnvironmentId(value.environment.id); setBoardTitle('Desenvolvimento'); }
      setNewEnvironmentId(''); setEnvironmentName('');
    } catch (cause) { setError((cause as Error).message); } finally { setBusy(''); }
  }

  async function createBoard(event: FormEvent) {
    event.preventDefault(); setBusy('board'); setError(''); setMessage(''); setResult(null);
    try {
      const value = await send<ProvisionResult>('/environment-management/provision/workspace-project', 'POST', { requestId: crypto.randomUUID(), title: boardTitle, groupId, environmentId: boardEnvironmentId });
      setResult(value); setMessage(`Quadro de ${environments.find(item => item.id === boardEnvironmentId)?.name || 'ambiente selecionado'} criado no grupo escolhido do Workspace${value.cardCount ? ` com ${value.cardCount} demandas aprovadas` : ''}.`); setBoardTitle('');
    } catch (cause) { setError((cause as Error).message); } finally { setBusy(''); }
  }

  return <AccessShell user={user} title="Provisionamento">
    <header className="mb-6"><h1 className="text-2xl font-bold">Provisionamento Orbita</h1><p className="mt-2 max-w-3xl text-sm text-[#626f86]">Crie scaffolds isolados de ambientes e quadros de desenvolvimento no Workspace. A geração não instala dependências, aplica migrações nem inicia serviços.</p></header>
    {loadingOptions && <p className={`${panel} mb-4 text-sm`} role="status"><LoaderCircle size={16} className="mr-2 inline animate-spin"/>Carregando Grupos e ambientes…</p>}
    {!canManage ? <p role="status" className={`${panel} text-sm`}>Seu perfil não pode provisionar ambientes ou quadros.</p> : <div className="grid gap-4 xl:grid-cols-2">
      <form onSubmit={createEnvironment} className={`${panel} space-y-4`}>
        <div className="flex items-start gap-3"><Boxes size={20} className="mt-1 text-[#0c66e4]"/><div><h2 className="text-lg font-bold">Novo ambiente</h2><p className="text-sm text-[#626f86]">Gera uma cópia física do scaffold limpo do Core dentro de products/.</p></div></div>
        <label className="block text-sm font-semibold">Identificador<input required pattern="[a-z][a-z0-9]*(?:-[a-z0-9]+)*" maxLength={48} value={newEnvironmentId} onChange={event => setNewEnvironmentId(event.target.value.toLowerCase())} placeholder="ex.: produto-clinica" className="mt-1 min-h-11 w-full rounded-lg border border-[#c1c7d0] px-3 font-normal"/></label>
        <label className="block text-sm font-semibold">Nome do ambiente<input required maxLength={80} value={environmentName} onChange={event => setEnvironmentName(event.target.value)} placeholder="Nome para exibição" className="mt-1 min-h-11 w-full rounded-lg border border-[#c1c7d0] px-3 font-normal"/></label>
        <p className="text-xs text-[#626f86]">O produto permanece parado, com IA de desenvolvimento desativada, e precisa de banco e configuração próprios antes de ser iniciado.</p>
        <button className={button} type="submit" disabled={loadingOptions || Boolean(busy)}>{busy === 'environment' ? <LoaderCircle size={16} className="mr-2 inline animate-spin"/> : <CirclePlus size={16} className="mr-2 inline"/>}Criar ambiente</button>
      </form>

      <form onSubmit={createBoard} className={`${panel} space-y-4`}>
        <div className="flex items-start gap-3"><Layers3 size={20} className="mt-1 text-[#0c66e4]"/><div><h2 className="text-lg font-bold">Quadro de desenvolvimento</h2><p className="text-sm text-[#626f86]">Cria um quadro vinculado pelo nome a um ambiente do Workspace, sem copiar dados operacionais.</p></div></div>
        <label className="block text-sm font-semibold">Ambiente do Workspace<select required value={boardEnvironmentId} onChange={event => setBoardEnvironmentId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-[#c1c7d0] px-3 font-normal"><option value="">Selecione um ambiente</option>{environments.map(environment => <option key={environment.id} value={environment.id}>{environment.name}</option>)}</select></label>
        <label className="block text-sm font-semibold">Grupo do Workspace<select required value={groupId} onChange={event => setGroupId(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-[#c1c7d0] px-3 font-normal"><option value="">Selecione um grupo</option>{groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>
        <label className="block text-sm font-semibold">Nome do quadro<input required maxLength={120} value={boardTitle} onChange={event => setBoardTitle(event.target.value)} placeholder="Demandas de desenvolvimento" className="mt-1 min-h-11 w-full rounded-lg border border-[#c1c7d0] px-3 font-normal"/></label>
        <p className="text-xs text-[#626f86]">O quadro começa com Descoberta, Em desenvolvimento, Validação e Concluído. Cartões importados pelo spider exigem revisão antes de serem criados.</p>
        <button className={button} type="submit" disabled={loadingOptions || Boolean(busy) || !groups.length || !boardEnvironmentId}>{busy === 'board' ? <LoaderCircle size={16} className="mr-2 inline animate-spin"/> : <CirclePlus size={16} className="mr-2 inline"/>}Criar quadro no Workspace</button>
      </form>
    </div>}
    {error && <p role="alert" className="mt-4 rounded-lg border border-[#ffbdad] bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    {message && <p role="status" className="mt-4 rounded-lg border border-[#abf5d1] bg-[#dcfff1] p-3 text-sm text-[#216e4e]">{message}</p>}
    {result?.environment && <div className={`${panel} mt-4`}><strong>{result.environment.name}</strong><p className="mt-1 text-sm text-[#626f86]">{result.environment.id} · HTTP {result.environment.ports.web}/{result.environment.ports.api} · {result.environment.status}</p></div>}
    {result?.workspaceUrl && <a href={result.workspaceUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#0c66e4]">Abrir quadro {result.title} <ArrowUpRight size={15}/></a>}
  </AccessShell>;
}
