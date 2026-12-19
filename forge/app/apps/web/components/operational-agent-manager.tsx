'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api-client';
import { AgentConfigurator, type AgentCatalog, type OperationalAgent } from './operational-agent-configurator';

const apiBase = '/ai/operational-agents';
const allowedKinds = ['general'] as const;

export function OperationalAgentManager() {
  const [catalog, setCatalog] = useState<AgentCatalog | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<AgentCatalog>(apiBase)
      .then(result => { if (active) setCatalog(result); })
      .catch(cause => { if (active) setError((cause as Error).message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function onSaved(saved: OperationalAgent) {
    setCatalog(current => current ? {
      ...current,
      agents: current.agents.some(agent => agent.key === saved.key)
        ? current.agents.map(agent => agent.key === saved.key ? saved : agent)
        : [...current.agents, saved],
    } : current);
    setSelectedKey(saved.key);
  }

  return <section aria-label="Agentes operacionais" className="space-y-4 p-6 text-[#172b4d]">
    <div className="pr-12"><h2 className="text-xl font-bold">Agentes operacionais</h2><p className="mt-1 text-sm text-[#626f86]">Configure agentes de texto para solicitações, eventos e operações.</p></div>
    {loading && <p role="status" className="text-sm">Carregando agentes...</p>}
    {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    {!loading && catalog && <div className="flex flex-wrap items-center gap-3">
      <AgentConfigurator catalog={catalog} selectedKey={selectedKey} currentKind="general" onSelect={agent => setSelectedKey(agent?.key || null)} onSaved={onSaved} apiBase={apiBase} allowedKinds={allowedKinds} generic />
      <span className="text-xs text-[#626f86]">{catalog.agents.length} agente(s) disponível(is)</span>
    </div>}
  </section>;
}
