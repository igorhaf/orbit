'use client';

import { useEffect, useState } from 'react';
import Home from '@/components/adope-public-home';
import { api } from '@/lib/api';

type CmsPage = { content: string };
type SiteBundle = { content: Parameters<typeof Home>[0]['content']; articles: Parameters<typeof Home>[0]['articles'] };
type PublicNavItem = { label: string; url: string };
type PublicPost = { slug: string; category: string; title: string; excerpt: string; featured_media_url: string | null };

export default function PublicHomePage() {
  const [bundle, setBundle] = useState<SiteBundle | null>(null);
  const [navigation, setNavigation] = useState<PublicNavItem[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      api<CmsPage>('/public/adope/home'),
      api<PublicNavItem[]>('/public/adope/navigation/primary').catch(() => []),
      api<PublicPost[]>('/public/adope/entries?kind=post').catch(() => []),
    ]).then(([page, menu, posts]) => {
      const parsed = JSON.parse(page.content) as SiteBundle;
      if (active) {
        setBundle({...parsed, articles: posts.length ? posts.map(post => ({slug:post.slug,category:post.category,title:post.title,summary:post.excerpt,published_label:post.category,featured_media_url:post.featured_media_url})) : parsed.articles});
        setNavigation(menu);
      }
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o site.');
    });
    return () => { active = false; };
  }, []);

  if (bundle) return <Home content={bundle.content} articles={bundle.articles} navigation={navigation}/>;

  return <main className="adope-public mx-auto flex min-h-screen max-w-3xl flex-col items-start justify-center gap-5 px-6 py-20">
    <span className="eyebrow">ADOPE · Doulas de Pernambuco</span>
    <h1>{error ? 'O site está temporariamente indisponível.' : 'Carregando o site da ADOPE…'}</h1>
    {error && <><p>Não foi possível carregar o conteúdo agora. Tente novamente em instantes.</p><button className="button" onClick={() => window.location.reload()}>Tentar novamente</button></>}
  </main>;
}
