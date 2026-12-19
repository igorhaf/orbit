'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api-client';

export type ProfileSimulationContextData = {
  mode: 'read_only_demo';
  product: string;
  role: { id: string; name: string; permissions: string[] };
  persona: { id: string; name: string; email: string };
  workspace: { id: string; name: string };
  records: Array<{ id: string; title: string; type: string; state: string; description: string; is_demo: boolean }>;
  flows: Array<{ id: string; label: string; available: boolean; permission: string }>;
  message: string;
};

/** A read-only, collapsible view of synthetic context outside the system footer. */
export function ProfileSimulationContextLauncher({ active }: { active: boolean }) {
  if (!active) return null;
  return <ActiveProfileSimulationContext />;
}

function ActiveProfileSimulationContext() {
  const [context, setContext] = useState<ProfileSimulationContextData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    void api<ProfileSimulationContextData>('/access/profile-simulation/context')
      .then(value => { if (current) setContext(value); })
      .catch(reason => { if (current) setError((reason as Error).message || 'Contexto demonstrativo indisponível.'); });
    return () => { current = false; };
  }, []);
  return <section className="mx-auto w-full min-w-0 max-w-[1800px] px-3 pt-3 sm:px-4" aria-label="Contexto do perfil simulado">
    <details className="rounded-xl border border-[#b3c7f7] bg-[#f7f9ff] text-[#172b4d] shadow-sm">
      <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 font-semibold marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c66e4]">
        <span className="flex items-center gap-2"><span aria-hidden="true">◉</span>Contexto demonstrativo do perfil</span>
        <span className="text-xs font-normal text-[#626f86]">{context ? `${context.role.name} · ${context.product} · somente leitura` : 'Dados fictícios'}</span>
      </summary>
      <div className="space-y-5 border-t border-[#dfe1e6] p-4 sm:p-6">
        {error ? <p role="alert" className="rounded bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p> : !context ? <p role="status" className="text-sm text-[#626f86]">Carregando contexto demonstrativo…</p> : <>
          <div className={`grid gap-3 ${process.env.NEXT_PUBLIC_ORBIT_PRODUCT_ID === 'adope' ? '' : 'sm:grid-cols-2'}`}><div className="rounded-lg border border-[#dfe1e6] p-3"><p className="text-xs font-semibold uppercase text-[#626f86]">Perfil e persona</p><p className="mt-1 font-semibold">{context.role.name}</p><p className="text-sm">{context.persona.name}</p><p className="text-xs text-[#626f86]">{context.persona.email}</p></div>{process.env.NEXT_PUBLIC_ORBIT_PRODUCT_ID !== 'adope' && <div className="rounded-lg border border-[#dfe1e6] p-3"><p className="text-xs font-semibold uppercase text-[#626f86]">Grupo fictício</p><p className="mt-1 font-semibold">{context.workspace.name}</p><p className="text-xs text-[#626f86]">Identificador de demonstração: {context.workspace.id}</p></div>}</div>
          <section><h3 className="mb-2 font-semibold">Fluxos deste perfil</h3>{context.flows.length ? <ul className="grid gap-2 sm:grid-cols-2">{context.flows.map(flow => <li key={flow.id} className={`rounded-lg border p-3 ${flow.available ? 'border-[#b3dfc8] bg-[#f3fbf6]' : 'border-[#dfe1e6] bg-[#f7f8fa]'}`}><p className="font-medium">{flow.label}</p><p className="mt-1 text-xs text-[#626f86]">{flow.available ? 'Disponível para este perfil' : 'Fora das permissões deste perfil'}</p></li>)}</ul> : <p className="rounded border border-dashed p-3 text-sm text-[#626f86]">Nenhum fluxo de domínio foi configurado para este perfil.</p>}</section>
          <section><h3 className="mb-2 font-semibold">Exemplos fictícios</h3>{context.records.length ? <ul className="space-y-2">{context.records.map(record => <li key={record.id} className="rounded-lg border border-[#dfe1e6] p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium">{record.title}</p><span className="rounded bg-[#f1f2f4] px-2 py-1 text-xs text-[#44546f]">{record.state}</span></div><p className="mt-1 text-sm text-[#626f86]">{record.description}</p></li>)}</ul> : <p className="rounded border border-dashed p-3 text-sm text-[#626f86]">Este perfil não tem exemplos de domínio cadastrados.</p>}</section>
          <p className="rounded-lg bg-[#e9f2ff] p-3 text-sm text-[#44546f]">{context.message}</p>
        </>}
      </div>
    </details>
  </section>;
}
