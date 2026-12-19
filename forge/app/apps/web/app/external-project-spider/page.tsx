'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-client';
import { getToken } from '@/lib/session';
import type { User, Workspace } from '@/lib/api-contract';
import ExternalProjectSpiderPage from '@/plugins/external-project-spider/ExternalProjectSpiderPage';

type Plugin = { id: string; enabled: boolean };

export default function ExternalProjectSpiderRoute() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);

  useEffect(() => {
    let active = true;
    if (!getToken()) { router.replace('/'); return; }
    void Promise.all([
      api<User>('/auth/me'),
      api<{ plugins: Plugin[] }>('/plugins'),
      api<Workspace[]>('/workspaces'),
    ]).then(([account, catalog, groups]) => {
      if (!active) return;
      const enabled = (id: string) => catalog.plugins.some(plugin => plugin.id === id && plugin.enabled);
      const canRead = account.is_root || account.permissions?.includes('*') || account.permissions?.includes('plugin.external-project-spider.read');
      setUser(account);
      setWorkspaces(groups);
      setAllowed(Boolean(enabled('external-project-spider') && enabled('iclinic-project-spider') && canRead));
      setReady(true);
    }).catch(() => { if (active) { setReady(true); setAllowed(false); } });
    return () => { active = false; };
  }, [router]);

  useEffect(() => { if (ready && !allowed) router.replace('/'); }, [ready, allowed, router]);
  if (!ready || !allowed) return <main className="flex min-h-screen items-center justify-center text-sm text-[#626f86]">Carregando rastreio…</main>;
  return <ExternalProjectSpiderPage user={user} workspaces={workspaces} />;
}
