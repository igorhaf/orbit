'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Instagram } from 'lucide-react';
import { api } from '@/lib/api';
import defaults from '@/data/adope-site-defaults.json';

type PublicEntry = {
  title: string;
  slug: string;
  kind: 'page' | 'post';
  category: string;
  excerpt: string;
  content: string;
  featured_media_url: string | null;
};

type NavItem = { label: string; url: string; position: number };
const references = defaults.articles as Array<{ slug: string; source_url: string }>;

export default function PublicArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const [entry, setEntry] = useState<PublicEntry | null>(null);
  const [navigation, setNavigation] = useState<NavItem[]>([]);
  const [error, setError] = useState('Carregando…');

  useEffect(() => {
    let active = true;
    api<PublicEntry>(`/public/adope/entries/${encodeURIComponent(slug)}`)
      .then(value => { if (active) { setEntry(value); setError(''); } })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Não foi possível carregar este conteúdo.'); });
    api<NavItem[]>('/public/adope/navigation/primary').then(value => { if (active) setNavigation(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [slug]);

  if (!entry) return <main className="adope-public editorial"><Link href="/" className="text-link"><ArrowLeft size={16}/> Voltar para a ADOPE</Link><h1>{error}</h1></main>;

  const source = references.find(item => item.slug === entry.slug)?.source_url;
  return <div className="adope-public">
    <div className="site-bar"><span>Associação de Doulas de Pernambuco</span><span>Pernambuco, Brasil</span></div>
    <header>
      <Link href="/" className="brand" aria-label="ADOPE início"><Image src={defaults.content.media.logo.src} alt={defaults.content.media.logo.alt} width={64} height={64} unoptimized/><strong>ADOPE<span>Associação de Doulas<br/>de Pernambuco</span></strong></Link>
      <nav className="nav" aria-label="Principal">{navigation.map((item,index)=><a key={`${item.url}:${index}`} href={item.url}>{item.label}</a>)}</nav>
    </header>
    <main className="editorial article-page">
      <Link href="/#saberes" className="text-link"><ArrowLeft size={16}/> Voltar para Saberes</Link>
      <div className="article-body">
        <span className="eyebrow">{entry.category || (entry.kind === 'page' ? 'ADOPE' : 'Saberes')}</span>
        <h1>{entry.title}</h1>
        {entry.excerpt && <p className="lead">{entry.excerpt}</p>}
        {entry.featured_media_url && <Image src={entry.featured_media_url} alt={entry.title} width={1200} height={800} unoptimized className="article-image"/>}
        {entry.content.split(/\n\s*\n/).filter(Boolean).map((paragraph,index)=><p key={`${index}:${paragraph}`}>{paragraph}</p>)}
        {source && <div className="source">Veja também a publicação original da ADOPE. <a className="inline" href={source} target="_blank" rel="noreferrer">Abrir no Instagram <Instagram size={14}/><ArrowUpRight size={13}/></a></div>}
        <Link className="button" href="/#saberes">Continuar explorando <ArrowUpRight size={16}/></Link>
      </div>
    </main>
  </div>;
}
