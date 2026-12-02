'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Save } from 'lucide-react';
import { api, send } from '@/lib/api';

type Entry = { id: string; kind: 'page' | 'post'; title: string; slug: string; excerpt: string; content: string; status: string; template_slug: string; term_ids?: string[] };
type Media = { id: string; name: string; url: string; alt_text: string };
type HomeBundle = {
  content: {
    brand: { notice: string; tagline: string };
    hero: { eyebrow: string; title: string; emphasis: string; description: string };
    about: { eyebrow: string; title: string; description: string };
    membership: { title: string; description: string; note: string };
    editorial: { formation: { eyebrow: string; title: string; emphasis: string; description: string }; agenda: { eyebrow: string; title: string; emphasis: string; description: string }; knowledge: { eyebrow: string; title: string; emphasis: string }; faq: { eyebrow: string; title: string; emphasis: string; description: string }; closing: { eyebrow: string; title: string; emphasis: string; action: string }; footer: string };
  };
  articles: unknown[];
};

export function AdopeHomeEditor() {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [bundle, setBundle] = useState<HomeBundle | null>(null);
  const [fullContent, setFullContent] = useState('');
  const [media, setMedia] = useState<Media[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api<Entry[]>('/site/entries'), api<Media[]>('/site/media')]).then(([entries, assets]) => {
      const home = entries.find(item => item.slug === 'home');
      if (!home) throw new Error('A página inicial ainda não foi criada no CMS.');
      const parsed = JSON.parse(home.content) as HomeBundle;
      setEntry(home);
      setBundle(parsed);
      setFullContent(JSON.stringify(parsed, null, 2));
      setMedia(assets);
      setError('');
    }).catch(cause => setError(cause instanceof Error ? cause.message : 'Não foi possível carregar a página inicial.'));
  }, []);

  function update(path: string, value: string) {
    if (!bundle) return;
    const next = structuredClone(bundle);
    const keys = path.split('.');
    let target = next as unknown as Record<string, unknown>;
    for (const key of keys.slice(0, -1)) target = target[key] as Record<string, unknown>;
    target[keys.at(-1)!] = value;
    setBundle(next);
    setFullContent(JSON.stringify(next, null, 2));
    setNotice('');
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!entry || !bundle) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const parsed: unknown = JSON.parse(fullContent);
      if (!parsed || typeof parsed !== 'object' || !('content' in parsed) || !('articles' in parsed) || !Array.isArray(parsed.articles)) {
        throw new Error('O conteúdo precisa manter os campos content e articles.');
      }
      const completeBundle = parsed as HomeBundle;
      const saved = await send<Entry>(`/site/entries/${entry.id}`, 'PATCH', {
        kind: entry.kind,
        title: entry.title,
        slug: entry.slug,
        excerpt: entry.excerpt,
        content: JSON.stringify(completeBundle),
        status: entry.status,
        templateSlug: entry.template_slug,
        termIds: entry.term_ids || [],
      });
      setEntry(saved);
      setBundle(completeBundle);
      setFullContent(JSON.stringify(completeBundle, null, 2));
      setNotice('A página inicial foi salva. As revisões anteriores permanecem no histórico.');
    } catch (cause) {
      setError(cause instanceof SyntaxError ? 'O conteúdo completo não contém JSON válido. Revise a estrutura antes de salvar.' : cause instanceof Error ? cause.message : 'Não foi possível salvar as alterações.');
    } finally {
      setBusy(false);
    }
  }

  if (error && !bundle) return <p role="alert" className="rounded-lg bg-[#ffebe6] p-4 text-sm text-[#ae2a19]">{error}</p>;
  if (!entry || !bundle) return <p className="rounded-lg border border-[#dfe1e6] bg-white p-5 text-sm text-[#626f86]">Carregando a página inicial…</p>;

  const fields: Array<{ label: string; path: string; multiline?: boolean }> = [
    { label: 'Aviso no topo do site', path: 'content.brand.notice' },
    { label: 'Chamada principal', path: 'content.hero.eyebrow' },
    { label: 'Título principal', path: 'content.hero.title' },
    { label: 'Destaque do título', path: 'content.hero.emphasis' },
    { label: 'Apresentação da ADOPE', path: 'content.hero.description', multiline: true },
    { label: 'Título “A associação”', path: 'content.about.title' },
    { label: 'Texto “A associação”', path: 'content.about.description', multiline: true },
    { label: 'Título da formação', path: 'content.editorial.formation.title' },
    { label: 'Texto da formação', path: 'content.editorial.formation.description', multiline: true },
    { label: 'Título da agenda', path: 'content.editorial.agenda.title' },
    { label: 'Texto da agenda', path: 'content.editorial.agenda.description', multiline: true },
    { label: 'Título da associação', path: 'content.membership.title' },
    { label: 'Texto da associação', path: 'content.membership.description', multiline: true },
    { label: 'Título de saberes', path: 'content.editorial.knowledge.title' },
    { label: 'Título das dúvidas frequentes', path: 'content.editorial.faq.title' },
    { label: 'Mensagem final', path: 'content.editorial.closing.title' },
    { label: 'Assinatura do rodapé', path: 'content.editorial.footer' },
  ];
  const mediaFields: Array<{ label: string; path: string }> = [
    { label: 'Marca da associação', path: 'content.media.logo.src' },
    { label: 'Imagem principal', path: 'content.media.hero.src' },
    { label: 'Imagem da primeira formação', path: 'content.media.courses.0.src' },
    { label: 'Imagem do segundo curso', path: 'content.media.courses.1.src' },
    { label: 'Imagem da associação', path: 'content.media.membership.src' },
    { label: 'Imagem do artigo sobre doulagem', path: 'content.media.articles.uma-rede-que-acolhe.src' },
    { label: 'Imagem do artigo sobre formação', path: 'content.media.articles.caminhos-da-formacao.src' },
    { label: 'Imagem do artigo sobre atualização', path: 'content.media.articles.associar-para-fortalecer.src' },
  ];

  function valueAt(path: string) {
    return path.split('.').reduce<unknown>((value, key) => value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : '', bundle) as string;
  }

  return <form onSubmit={save} className="space-y-5 rounded-xl border border-[#dfe1e6] bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="font-bold">Página inicial</h2><p className="mt-1 text-sm text-[#626f86]">Edite os textos da página inicial da Adopê sem alterar a composição visual.</p></div>
      <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-[#dfe1e6] px-3 py-2 text-sm font-semibold"><ExternalLink size={15}/> Ver site</a>
    </div>
    {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-[#e3fcef] p-3 text-sm text-[#216e4e]">{notice}</p>}
    <div className="grid gap-4 md:grid-cols-2">
      {fields.map(field => <label key={field.path} className={`block text-xs font-semibold ${field.multiline ? 'md:col-span-2' : ''}`}>
        {field.label}
        {field.multiline
          ? <textarea rows={3} value={valueAt(field.path)} onChange={event => update(field.path, event.target.value)} className="mt-1 w-full rounded-lg border border-[#c1c7d0] p-2.5 text-sm font-normal"/>
          : <input value={valueAt(field.path)} onChange={event => update(field.path, event.target.value)} className="mt-1 w-full rounded-lg border border-[#c1c7d0] p-2.5 text-sm font-normal"/>}
      </label>)}
    </div>
    <section className="space-y-3 rounded-lg border border-[#dfe1e6] p-4">
      <div><h3 className="text-sm font-bold">Imagens do site</h3><p className="mt-1 text-xs text-[#626f86]">Selecione arquivos da biblioteca de mídia do CMS.</p></div>
      <div className="grid gap-4 md:grid-cols-2">
        {mediaFields.map(field => <label key={field.path} className="block text-xs font-semibold">{field.label}
          <select value={valueAt(field.path)} onChange={event => update(field.path, event.target.value)} className="mt-1 w-full rounded-lg border border-[#c1c7d0] bg-white p-2.5 text-sm font-normal">
            {media.map(asset => <option key={asset.id} value={asset.url}>{asset.name}</option>)}
          </select>
        </label>)}
      </div>
    </section>
    <details className="rounded-lg border border-[#dfe1e6] p-4">
      <summary className="cursor-pointer text-sm font-semibold">Editar todo o conteúdo da página</summary>
      <p className="my-3 text-xs leading-5 text-[#626f86]">Use o JSON para editar cursos, agenda, perguntas frequentes, benefícios, textos de privacidade e referências das imagens.</p>
      <textarea aria-label="Conteúdo completo da página inicial em JSON" rows={24} value={fullContent} onChange={event => { setFullContent(event.target.value); setNotice(''); }} spellCheck={false} className="w-full rounded-lg border border-[#c1c7d0] p-3 font-mono text-xs leading-5"/>
    </details>
    <button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-[#0c66e4] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"><Save size={16}/>{busy ? 'Salvando…' : 'Salvar página inicial'}</button>
  </form>;
}
