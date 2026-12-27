'use client';

import {useId, useRef, useSyncExternalStore} from 'react';
import {ChevronDown, ExternalLink, Globe} from 'lucide-react';
import catalog from './board-environments.json';

const stages = [
  ['prod', 'Produção', 'bg-emerald-50 text-emerald-800'],
  ['hom', 'Homologação', 'bg-amber-50 text-amber-900'],
  ['dev', 'Desenvolvimento', 'bg-blue-50 text-blue-800'],
] as const;

const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const serverOrigin = () => '';

export function BoardEnvironments({projectId, projectName}: {projectId?: string | null; projectName?: string | null}) {
  const origin = useSyncExternalStore(subscribe, getOrigin, serverOrigin);
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const project = catalog.find(item => item.id === projectId);
  const name = projectName?.trim() || project?.name || projectId;
  if (!projectId || !origin) return null;

  return <>
    <button type="button" ref={trigger} popoverTarget={panelId} aria-label={`Ambientes de ${name}`}
      className="inline-flex min-h-11 items-center gap-1.5 rounded bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 focus-visible:outline-2">
      <Globe size={16} aria-hidden="true"/>Ambientes<ChevronDown size={14} aria-hidden="true"/>
    </button>
    <nav id={panelId} popover="auto" aria-label={`Ambientes de ${name}`}
      onBeforeToggle={event => {
        if (event.newState !== 'open' || !trigger.current) return;
        const rect = trigger.current.getBoundingClientRect();
        const panel = event.currentTarget;
        panel.style.left = `clamp(8px, ${rect.left}px, 100vw - 328px)`;
        panel.style.top = `clamp(8px, ${rect.bottom + 6}px, 100dvh - 268px)`;
        panel.style.maxHeight = `calc(100dvh - ${panel.style.top} - 8px)`;
      }}
      className="fixed inset-auto m-0 w-[320px] max-w-[calc(100vw-16px)] overflow-y-auto rounded-xl border border-[#dfe1e6] bg-white p-2 text-[#172b4d] shadow-xl">
      <div className="[overflow-wrap:anywhere] border-b border-[#dfe1e6] px-3 py-2 text-sm font-bold">{name}</div>
      {project ? stages.map(([stage, label, badge]) => {
        const url = new URL(origin);
        url.port = String(project[stage]);
        const code = stage.toUpperCase();
        return <a key={stage} href={url.href} target="_blank" rel="noopener noreferrer"
          aria-label={`${name} · ${label} (${code}) · Abrir em nova aba`}
          onClick={event => event.currentTarget.closest('nav')?.hidePopover()}
          className="mt-1 flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 hover:bg-[#f1f2f4] focus-visible:outline-2 focus-visible:outline-[#0c66e4]">
          <span className={`w-12 shrink-0 rounded py-1 text-center text-[11px] font-bold ${badge}`}>{code}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{label}</span>
            <span className="block truncate text-xs text-[#626f86]">{url.host}</span>
          </span>
          <ExternalLink size={15} aria-hidden="true"/>
        </a>;
      }) : <p className="px-3 py-3 text-sm">{projectId === 'core'
        ? 'O Core é uma base de validação e não possui aplicação web própria.'
        : 'Este projeto ainda não tem endereços de ambiente cadastrados.'}</p>}
    </nav>
  </>;
}
