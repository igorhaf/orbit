'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api-client';
import QueuesContent from '@/plugins/ai/QueuesPage';

export default function QueuesPage() {
  const router = useRouter();
  const [available, setAvailable] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    void api<{ plugins: Array<{ id: string; enabled: boolean }> }>('/plugins')
      .then(({ plugins }) => {
        if (!active) return;
        const enabled = plugins.some(plugin => plugin.id === 'ai' && plugin.enabled);
        if (!enabled) router.replace('/');
        setAvailable(enabled);
        setChecked(true);
      })
      .catch(() => {
        if (active) router.replace('/');
      });
    return () => { active = false; };
  }, [router]);

  if (!checked || !available) return <main className="flex min-h-screen items-center justify-center text-sm text-[#626f86]">Carregando...</main>;
  return <QueuesContent />;
}
