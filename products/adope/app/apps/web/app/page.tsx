'use client';

import { useEffect, useState } from 'react';
import Home from '@/components/adope-public-home';
import { api } from '@/lib/api';

type CmsPage = { content: string };
type SiteBundle = { content: Parameters<typeof Home>[0]['content']; articles: Parameters<typeof Home>[0]['articles'] };
type PublicNavItem = { label: string; url: string };
type PublicPost = { slug: string; category: string; title: string; excerpt: string; featured_media_url: string | null };
type PublicEvent = { title: string; category: string; event_date: string; event_time: string | null; end_date: string | null; end_time: string | null; all_day: boolean; place: string; display_status: string; description: string; source_url: string | null };

function eventDateParts(value: string) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00.000Z`);
  return { date: new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(date).replace('.', '').toLocaleUpperCase('pt-BR'), year: value.slice(0, 4) };
}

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
      api<PublicEvent[]>('/public/adope/events'),
    ]).then(([page, menu, posts, events]) => {
      const parsed = JSON.parse(page.content) as SiteBundle;
      if (active) {
        setBundle({
          ...parsed,
          content: {
            ...parsed.content,
            events: events.map(event => ({
              title: event.title,
              category: event.category,
              ...eventDateParts(event.event_date),
              ...(event.end_date ? { endDate: eventDateParts(event.end_date).date, endYear: eventDateParts(event.end_date).year } : {}),
              time: event.all_day ? '' : (event.event_time || '').slice(0, 5),
              endTime: event.all_day ? '' : (event.end_time || '').slice(0, 5),
              place: event.place,
              status: event.display_status,
              description: event.description,
              source: event.source_url || '',
            })),
          },
          articles: posts.length ? posts.map(post => ({slug:post.slug,category:post.category,title:post.title,summary:post.excerpt,published_label:post.category,featured_media_url:post.featured_media_url})) : parsed.articles,
        });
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
