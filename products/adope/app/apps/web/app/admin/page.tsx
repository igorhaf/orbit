'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileText, Image as ImageIcon, PanelsTopLeft, Plus, Send } from 'lucide-react';
import { AuthScreen } from '@/components/auth-screen';
import { AppHeader } from '@/components/ui';
import { api, clearSession, getToken, getUser, setUser, type User } from '@/lib/api';
import { useHydrated } from '@/lib/use-hydrated';
import { OrbitLoadingState } from '@/components/orbit-loading-state';

type CmsEntry = { id: string; title: string; slug: string; kind: 'page' | 'post'; status: 'draft' | 'published' | 'scheduled' | 'archived'; updated_at: string };
type CmsMedia = { id: string };

export default function Home() {
  const ready = useHydrated();
  const [user, setCurrentUser] = useState<User | null>(null);
  const [entries, setEntries] = useState<CmsEntry[]>([]);
  const [mediaCount, setMediaCount] = useState(0);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [content, media] = await Promise.all([
        api<CmsEntry[]>('/site/entries'),
        api<CmsMedia[]>('/site/media'),
      ]);
      setEntries(content);
      setMediaCount(media.length);
      setError('');
    } catch (cause) {
      setError((cause as Error).message);
    }
  }, []);

  useEffect(() => {
    const cached = getUser();
    if (getToken() && cached) {
      api<User>('/auth/me').then(account => {
        setCurrentUser(account);
        setUser(account);
        void load();
      }).catch(() => {
        clearSession();
        setCurrentUser(null);
      });
    }
    const refresh = () => void load();
    const accountChanged = () => { if (!getToken()) setCurrentUser(null); };
    window.addEventListener('data:changed', refresh);
    window.addEventListener('account:changed', accountChanged);
    return () => {
      window.removeEventListener('data:changed', refresh);
      window.removeEventListener('account:changed', accountChanged);
    };
  }, [load]);

  if (!ready) return <OrbitLoadingState />;
  if (!user) return <AuthScreen onDone={account => { setCurrentUser(account); void load(); }} />;

  const published = entries.filter(entry => entry.status === 'published').length;
  const drafts = entries.filter(entry => entry.status === 'draft').length;
  const recent = [...entries].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 6);

  return <main className="min-h-screen bg-[#f7f8fa] text-[#172b4d]"><AppHeader user={user}/>
    <header className="border-b border-[#dfe1e6] bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
        <div><p className="text-xs font-bold uppercase tracking-[.12em] text-[#626f86]">ADOPE · PUBLICAÇÃO</p><h1 className="mt-1 text-2xl font-bold">Seu site</h1><p className="mt-1 text-sm text-[#626f86]">Gerencie páginas, artigos, mídia e navegação em um só lugar.</p></div>
        <Link href="/site" className="inline-flex items-center gap-2 rounded-lg bg-[#0c66e4] px-4 py-2.5 text-sm font-bold text-white"><Plus size={16}/> Abrir editor</Link>
      </div>
    </header>
    <div className="mx-auto max-w-6xl px-5 py-7">
      {error && <p role="alert" className="mb-5 rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Resumo editorial">
        <Summary icon={<FileText size={18}/>} label="Conteúdos" value={entries.length} detail={`${drafts} rascunhos`}/>
        <Summary icon={<Send size={18}/>} label="Publicados" value={published} detail="Visíveis no site público"/>
        <Summary icon={<ImageIcon size={18}/>} label="Mídia" value={mediaCount} detail="Itens na biblioteca"/>
      </section>
      <section className="mt-6 overflow-hidden rounded-xl border border-[#dfe1e6] bg-white">
        <div className="flex items-center justify-between border-b border-[#f1f2f4] px-5 py-4"><div><h2 className="font-bold">Alterados recentemente</h2><p className="text-xs text-[#626f86]">Páginas e artigos editados por último</p></div><Link href="/site" className="inline-flex items-center gap-1 text-sm font-semibold text-[#0c66e4]">Todos os conteúdos <ArrowRight size={15}/></Link></div>
        {recent.length ? <div className="divide-y divide-[#f1f2f4]">{recent.map(entry => <Link key={entry.id} href="/site" className="flex items-center gap-3 px-5 py-3 hover:bg-[#f7f8fa]"><FileText size={17} className="shrink-0 text-[#626f86]"/><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{entry.title}</strong><span className="text-xs text-[#626f86]">{entry.kind === 'page' ? 'Página' : 'Artigo'} · /{entry.slug}</span></span><span className="rounded-full bg-[#f1f2f4] px-2 py-1 text-[11px] font-bold text-[#44546f]">{entry.status === 'published' ? 'Publicado' : entry.status === 'draft' ? 'Rascunho' : entry.status === 'scheduled' ? 'Agendado' : 'Arquivado'}</span></Link>)}</div> : <div className="px-5 py-12 text-center"><PanelsTopLeft className="mx-auto mb-3 text-[#0c66e4]"/><h3 className="font-bold">Comece pelo conteúdo do site</h3><p className="mx-auto mt-1 max-w-md text-sm text-[#626f86]">Crie uma página ou artigo. Depois, organize a navegação, a mídia e as categorias no editor.</p><Link href="/site" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#0c66e4] px-4 py-2 text-sm font-bold text-white"><Plus size={15}/> Criar conteúdo</Link></div>}
      </section>
    </div>
  </main>;
}

function Summary({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: number; detail: string }) {
  return <article className="rounded-xl border border-[#dfe1e6] bg-white p-5"><div className="flex items-center gap-2 text-sm font-semibold text-[#626f86]">{icon}{label}</div><p className="mt-3 text-3xl font-bold">{value}</p><p className="mt-1 text-xs text-[#626f86]">{detail}</p></article>;
}
