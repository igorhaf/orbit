'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ExternalLink, ImagePlus, Plus, Save, Trash2 } from 'lucide-react';
import { api, send } from '@/lib/api';

type AreaId = 'homepage' | 'courses' | 'membership' | 'faq' | 'assets';
type Media = { id: string; name: string; url: string; alt_text: string; mime_type?: string };
type Asset = { src: string; alt: string; caption: string; sourceUrl: string; width: number; height: number };
type HeadingBlock = { eyebrow: string; title: string; emphasis: string };
type CopyBlock = HeadingBlock & { description: string };
type Pillar = { title: string; description: string };
type JourneyCard = { number: string; title: string; text: string; label: string; subject: string };
type Course = { title: string; tag: string; description: string; status: string; topics: string[]; source?: string };
type Question = { question: string; answer: string };
type Areas = {
  homepage: {
    brand: { name: string; fullName: string; instagram: string; tagline: string; notice: string };
    hero: { eyebrow: string; title: string; emphasis: string; description: string };
    about: { eyebrow: string; title: string; description: string; pillars: Pillar[] };
    editorial: {
      heroNote: { first: string; second: string };
      values: string[];
      aboutNote: string[];
      journey: HeadingBlock & { cards: JourneyCard[] };
      agenda: CopyBlock;
      knowledge: Omit<CopyBlock, 'description'>;
      closing: CopyBlock & { action: string };
      footer: string;
    };
  };
  courses: { courses: Course[]; editorial: { formation: CopyBlock } };
  membership: { membership: { title: string; description: string; benefits: string[]; note: string }; editorial: { membershipEyebrow: string } };
  faq: { faq: Question[]; privacy: { title: string; paragraphs: string[] }; editorial: { faq: CopyBlock } };
  assets: { media: { logo: Asset; hero: Asset; courses: Asset[]; membership: Asset; articles: Record<string, Asset> } };
};
type AreaResponse<K extends AreaId> = { revision: number; value: Areas[K] };
const areaOptions: Array<{ id: AreaId; label: string; description: string }> = [
  { id: 'homepage', label: 'Apresentação', description: 'Identidade, chamada principal, história e rodapé.' },
  { id: 'courses', label: 'Formação', description: 'Textos e dados de cada curso exibido no site.' },
  { id: 'membership', label: 'Associação', description: 'Benefícios e convite para fazer parte da ADOPE.' },
  { id: 'faq', label: 'Dúvidas e privacidade', description: 'Perguntas frequentes e informações de privacidade.' },
  { id: 'assets', label: 'Imagens', description: 'Arquivos, textos alternativos e imagens de cada seção.' },
];
const fieldClass = 'mt-1 w-full rounded-lg border border-[#c1c7d0] bg-white px-3 py-2.5 text-sm font-normal text-[#172b4d]';

function Field({ label, value, onChange, multiline = false, type = 'text', hint }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean; type?: string; hint?: string }) {
  return <label className="block text-xs font-semibold text-[#44546f]">{label}
    {multiline ? <textarea rows={3} value={value ?? ''} onChange={event => onChange(event.target.value)} className={fieldClass}/> : <input type={type} value={value ?? ''} onChange={event => onChange(event.target.value)} className={fieldClass}/>}
    {hint && <span className="mt-1 block font-normal text-[#626f86]">{hint}</span>}
  </label>;
}

function TextList({ label, items, onChange, itemLabel = 'Item', multiline = false }: { label: string; items: string[]; onChange: (items: string[]) => void; itemLabel?: string; multiline?: boolean }) {
  return <section className="space-y-3 rounded-lg border border-[#dfe1e6] p-4">
    <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold">{label}</h3><button type="button" onClick={() => onChange([...items, ''])} className="inline-flex items-center gap-1 rounded-lg border border-[#c1c7d0] px-2.5 py-1.5 text-xs font-semibold"><Plus size={14}/>Adicionar</button></div>
    {items.map((item, index) => <div key={`${label}-${index}`} className="flex items-start gap-2">
      {multiline ? <textarea aria-label={`${itemLabel} ${index + 1}`} rows={2} value={item} onChange={event => onChange(items.map((value, position) => position === index ? event.target.value : value))} className={fieldClass}/> : <input aria-label={`${itemLabel} ${index + 1}`} value={item} onChange={event => onChange(items.map((value, position) => position === index ? event.target.value : value))} className={fieldClass}/>}
      <button type="button" onClick={() => onChange(items.filter((_, position) => position !== index))} aria-label={`Remover ${itemLabel.toLocaleLowerCase()} ${index + 1}`} className="mt-1 rounded-lg p-2 text-[#ae2a19] hover:bg-[#ffebe6]"><Trash2 size={16}/></button>
    </div>)}
    {items.length === 0 && <p className="text-xs text-[#626f86]">Nenhum item cadastrado.</p>}
  </section>;
}

function AssetEditor({ label, asset, media, onChange, onUpload }: { label: string; asset: Asset; media: Media[]; onChange: (asset: Asset) => void; onUpload: (file: File, alt: string) => Promise<Asset> }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  async function upload(file?: File) {
    if (!file) return;
    setUploadError('');
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) { setUploadError('Use uma imagem PNG, JPEG, WebP ou GIF.'); return; }
    if (file.size > 8 * 1024 * 1024) { setUploadError('A imagem deve ter até 8 MB.'); return; }
    setUploading(true);
    try { onChange(await onUpload(file, asset.alt)); }
    catch (error) { setUploadError(error instanceof Error ? error.message : 'Não foi possível enviar a imagem.'); }
    finally { setUploading(false); }
  }
  const currentIsInLibrary = media.some(item => item.url === asset.src);
  return <article className="grid gap-4 rounded-lg border border-[#dfe1e6] p-4 md:grid-cols-[180px_minmax(0,1fr)]">
    <div className="space-y-2">
      <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-[#f1f2f4]">
        {asset.src ? <Image src={asset.src} alt={asset.alt || label} width={480} height={360} unoptimized className="h-full w-full object-contain"/> : <span className="px-3 text-center text-xs text-[#626f86]">Nenhuma imagem selecionada</span>}
      </div>
      <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#c1c7d0] px-3 py-2 text-xs font-semibold hover:bg-[#f7f8fa]">
        <ImagePlus size={15}/>{uploading ? 'Enviando…' : 'Enviar arquivo'}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploading} onChange={event => { void upload(event.target.files?.[0]); event.currentTarget.value = ''; }} className="sr-only"/>
      </label>
      {uploadError && <p role="alert" className="text-xs text-[#ae2a19]">{uploadError}</p>}
    </div>
    <div className="grid content-start gap-3 sm:grid-cols-2">
      <label className="block text-xs font-semibold text-[#44546f] sm:col-span-2">Arquivo da biblioteca
        <select value={asset.src} onChange={event => { const selected = media.find(item => item.url === event.target.value); onChange({ ...asset, src: event.target.value, ...(selected?.alt_text ? { alt: selected.alt_text } : {}) }); }} className={fieldClass}>
          <option value="">Sem imagem</option>{asset.src && !currentIsInLibrary && <option value={asset.src}>Imagem atual</option>}{media.map(item => <option key={item.id} value={item.url}>{item.name}</option>)}
        </select>
      </label>
      <Field label="Texto alternativo" value={asset.alt} onChange={value => onChange({ ...asset, alt: value })}/>
      <Field label="Legenda" value={asset.caption} onChange={value => onChange({ ...asset, caption: value })}/>
      <Field label="Link da publicação original" value={asset.sourceUrl} onChange={value => onChange({ ...asset, sourceUrl: value })} type="url" hint="Deixe em branco quando a imagem não tiver uma referência externa."/>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Largura" value={String(asset.width || 1200)} onChange={value => onChange({ ...asset, width: Number(value) || 1 })} type="number"/>
        <Field label="Altura" value={String(asset.height || 800)} onChange={value => onChange({ ...asset, height: Number(value) || 1 })} type="number"/>
      </div>
      {asset.src.startsWith('data:') && <p className="sm:col-span-2 text-xs text-[#626f86]">O arquivo enviado entra na biblioteca do CMS. Salve esta seção para atualizar a página pública.</p>}
    </div>
  </article>;
}

export function AdopeHomeEditor({ initialArea = 'homepage' }: { initialArea?: AreaId }) {
  const [sections, setSections] = useState<Areas | null>(null);
  const [revision, setRevision] = useState(0);
  const [media, setMedia] = useState<Media[]>([]);
  const [active, setActive] = useState<AreaId>(initialArea);
  const [courseAssetsNeedSave, setCourseAssetsNeedSave] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [homepage, courses, membership, faq, assets, library] = await Promise.all([
          api<AreaResponse<'homepage'>>('/adope/site/homepage'),
          api<AreaResponse<'courses'>>('/adope/site/courses'),
          api<AreaResponse<'membership'>>('/adope/site/membership'),
          api<AreaResponse<'faq'>>('/adope/site/faq'),
          api<AreaResponse<'assets'>>('/adope/site/assets'),
          api<Media[]>('/adope/site/assets/library'),
        ]);
        const revisions = [homepage.revision, courses.revision, membership.revision, faq.revision, assets.revision];
        if (revisions.some(value => value !== revisions[0])) throw new Error('As seções mudaram durante o carregamento. Atualize a página e tente novamente.');
        setSections({ homepage: homepage.value, courses: courses.value, membership: membership.value, faq: faq.value, assets: assets.value });
        setRevision(revisions[0]);
        setMedia(library);
        setError('');
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível carregar o conteúdo da página.'); }
    }
    void load();
  }, []);

  // The site page can deep-link to a child CMS plugin through its settings contribution.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setActive(initialArea); }, [initialArea]);

  function update<K extends AreaId>(area: K, change: (value: Areas[K]) => void) {
    setSections(current => {
      if (!current) return current;
      const next = structuredClone(current);
      change(next[area]);
      return next;
    });
    setNotice('');
    setError('');
  }

  function updateCourseStructure(change: (courses: Course[], images: Asset[], defaultImage: Asset) => void) {
    setSections(current => {
      if (!current) return current;
      const next = structuredClone(current);
      const images = Array.from({ length: next.courses.courses.length }, (_, index) => next.assets.media.courses[index] || structuredClone(next.assets.media.hero));
      change(next.courses.courses, images, next.assets.media.hero);
      next.assets.media.courses = images;
      return next;
    });
    setCourseAssetsNeedSave(true);
    setNotice('');
    setError('');
  }

  async function uploadAsset(file: File, alt: string): Promise<Asset> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
      reader.readAsDataURL(file);
    });
    const dimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const image = new window.Image();
      image.onload = () => resolve({ width: image.naturalWidth || 1200, height: image.naturalHeight || 800 });
      image.onerror = () => reject(new Error('O arquivo selecionado não é uma imagem válida.'));
      image.src = dataUrl;
    });
    const saved = await send<Media>('/site/media', 'POST', { name: file.name, dataUrl, mimeType: file.type, alt });
    setMedia(current => [saved, ...current.filter(item => item.id !== saved.id)]);
    const imageUrl = `/api/public/adope/media/${saved.id}`;
    setMedia(current => current.map(item => item.id === saved.id ? { ...item, url: imageUrl } : item));
    return { src: imageUrl, alt, caption: '', sourceUrl: '', ...dimensions };
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sections) return;
    setBusy(true); setError(''); setNotice('');
    let coursesSaved: AreaResponse<'courses'> | null = null;
    try {
      const result = await send<AreaResponse<typeof active>>(`/adope/site/${active}`, 'PATCH', { expectedRevision: revision, value: sections[active] });
      let nextRevision = result.revision;
      let savedAssets: AreaResponse<'assets'> | null = null;
      if (active === 'courses' && courseAssetsNeedSave) {
        coursesSaved = result as AreaResponse<'courses'>;
        savedAssets = await send<AreaResponse<'assets'>>('/adope/site/assets', 'PATCH', { expectedRevision: nextRevision, value: sections.assets });
        nextRevision = savedAssets.revision;
      }
      setSections(current => current ? { ...current, [active]: result.value, ...(savedAssets ? { assets: savedAssets.value } : {}) } as Areas : current);
      setRevision(nextRevision);
      if (active === 'assets' || savedAssets) setCourseAssetsNeedSave(false);
      setNotice(`Seção “${areaOptions.find(area => area.id === active)?.label}” salva na versão ${nextRevision}.`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Não foi possível salvar esta seção.';
      if (coursesSaved) {
        setRevision(coursesSaved.revision);
        setError('A formação foi salva, mas as imagens vinculadas não puderam ser atualizadas. Salve novamente para concluir ou recarregue se outra sessão alterou a página.');
      } else setError(message.includes('409') || message.toLocaleLowerCase().includes('alterada por outra sessão') ? 'Outra sessão alterou a página. Recarregue antes de salvar para preservar as duas edições.' : message);
    } finally { setBusy(false); }
  }

  if (error && !sections) return <p role="alert" className="rounded-lg bg-[#ffebe6] p-4 text-sm text-[#ae2a19]">{error}</p>;
  if (!sections) return <p className="rounded-lg border border-[#dfe1e6] bg-white p-5 text-sm text-[#626f86]">Carregando as seções do site…</p>;

  const home = sections.homepage;
  const formation = sections.courses;
  const association = sections.membership;
  const questions = sections.faq;
  const assets = sections.assets.media;
  const updateAsset = (path: 'logo' | 'hero' | 'membership', value: Asset) => update('assets', section => { section.media[path] = value; });
  const updateCourseAsset = (index: number, value: Asset) => update('assets', section => { while (section.media.courses.length <= index) section.media.courses.push(structuredClone(section.media.hero)); section.media.courses[index] = value; });
  const articleAssets = Object.entries(assets.articles);
  const courseAssetCount = Math.max(assets.courses.length, formation.courses.length);

  return <section className="space-y-5 rounded-xl border border-[#dfe1e6] bg-white p-4 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-wide text-[#a8432b]">Gerenciador do site</p><h2 className="mt-1 text-xl font-bold">Página inicial</h2><p className="mt-1 max-w-2xl text-sm text-[#626f86]">Cada área tem um formulário próprio. As alterações preservam o histórico da página e não exigem editar JSON.</p></div>
      <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-[#dfe1e6] px-3 py-2 text-sm font-semibold"><ExternalLink size={15}/>Ver site</a>
    </div>
    <p className="rounded-lg bg-[#f8f1e9] p-3 text-sm text-[#6c5d53]">Os eventos e suas datas são administrados no subplugin <Link className="font-semibold underline" href="/site/events">Agenda de eventos</Link>.</p>
    {error && <p role="alert" className="rounded-lg bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-[#e3fcef] p-3 text-sm text-[#216e4e]">{notice}</p>}

    <nav className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5" aria-label="Áreas editoriais da página inicial">
      {areaOptions.map(area => <button key={area.id} type="button" onClick={() => { setActive(area.id); setError(''); setNotice(''); }} aria-current={active === area.id ? 'page' : undefined} className={`rounded-lg border p-3 text-left ${active === area.id ? 'border-[#a8432b] bg-[#fbf1ec]' : 'border-[#dfe1e6] hover:bg-[#f7f8fa]'}`}><strong className="block text-sm">{area.label}</strong><span className="mt-1 block text-xs text-[#626f86]">{area.description}</span></button>)}
    </nav>

    <form onSubmit={save} className="space-y-5">
      {active === 'homepage' && <div className="space-y-5">
        <section className="space-y-4 rounded-lg border border-[#dfe1e6] p-4"><div><h3 className="font-bold">Identidade e chamada principal</h3><p className="mt-1 text-xs text-[#626f86]">Informações exibidas no topo, no rodapé e na apresentação do site.</p></div>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Nome curto" value={home.brand.name} onChange={value => update('homepage', section => { section.brand.name = value; })}/><Field label="Nome institucional" value={home.brand.fullName} onChange={value => update('homepage', section => { section.brand.fullName = value; })}/><Field label="Instagram" value={home.brand.instagram} type="url" onChange={value => update('homepage', section => { section.brand.instagram = value; })}/><Field label="Frase institucional do rodapé" value={home.brand.tagline} onChange={value => update('homepage', section => { section.brand.tagline = value; })}/><Field label="Aviso no topo" value={home.brand.notice} onChange={value => update('homepage', section => { section.brand.notice = value; })} multiline/><Field label="Chamada curta" value={home.hero.eyebrow} onChange={value => update('homepage', section => { section.hero.eyebrow = value; })}/><Field label="Título principal" value={home.hero.title} onChange={value => update('homepage', section => { section.hero.title = value; })}/><Field label="Destaque do título" value={home.hero.emphasis} onChange={value => update('homepage', section => { section.hero.emphasis = value; })}/><div className="md:col-span-2"><Field label="Texto de apresentação" value={home.hero.description} onChange={value => update('homepage', section => { section.hero.description = value; })} multiline/></div></div>
        </section>
        <section className="space-y-4 rounded-lg border border-[#dfe1e6] p-4"><div><h3 className="font-bold">Sobre a associação</h3><p className="mt-1 text-xs text-[#626f86]">Apresentação institucional e pilares exibidos na página.</p></div>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Chamada da seção" value={home.about.eyebrow} onChange={value => update('homepage', section => { section.about.eyebrow = value; })}/><Field label="Título" value={home.about.title} onChange={value => update('homepage', section => { section.about.title = value; })}/><div className="md:col-span-2"><Field label="Texto de apresentação" value={home.about.description} onChange={value => update('homepage', section => { section.about.description = value; })} multiline/></div></div>
          <div className="space-y-3"><div className="flex items-center justify-between"><h4 className="text-sm font-semibold">Pilares</h4><button type="button" onClick={() => update('homepage', section => { section.about.pillars.push({ title: '', description: '' }); })} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"><Plus size={14}/>Adicionar pilar</button></div>{home.about.pillars.map((pillar, index) => <div key={`pillar-${index}`} className="grid gap-3 rounded-lg bg-[#f7f8fa] p-3 md:grid-cols-[1fr_1fr_auto]"><Field label={`Pilar ${index + 1} · título`} value={pillar.title} onChange={value => update('homepage', section => { section.about.pillars[index].title = value; })}/><Field label="Descrição" value={pillar.description} onChange={value => update('homepage', section => { section.about.pillars[index].description = value; })} multiline/><button type="button" onClick={() => update('homepage', section => { section.about.pillars = section.about.pillars.filter((_, position) => position !== index); })} aria-label={`Remover pilar ${index + 1}`} className="self-end rounded-lg p-2 text-[#ae2a19]"><Trash2 size={16}/></button></div>)}</div>
        </section>
        <section className="space-y-4 rounded-lg border border-[#dfe1e6] p-4"><div><h3 className="font-bold">Percurso, agenda e saberes</h3><p className="mt-1 text-xs text-[#626f86]">A agenda e suas datas continuam no formulário dedicado de eventos.</p></div>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Frase de destaque" value={home.editorial.heroNote.first} onChange={value => update('homepage', section => { section.editorial.heroNote.first = value; })}/><Field label="Complemento do destaque" value={home.editorial.heroNote.second} onChange={value => update('homepage', section => { section.editorial.heroNote.second = value; })}/><Field label="Texto de apoio · linha 1" value={home.editorial.aboutNote[0] || ''} onChange={value => update('homepage', section => { section.editorial.aboutNote[0] = value; })}/><Field label="Texto de apoio · linha 2" value={home.editorial.aboutNote[1] || ''} onChange={value => update('homepage', section => { section.editorial.aboutNote[1] = value; })}/></div>
          <TextList label="Valores em destaque" items={home.editorial.values} onChange={items => update('homepage', section => { section.editorial.values = items; })} itemLabel="Valor"/>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Chamada do percurso" value={home.editorial.journey.eyebrow} onChange={value => update('homepage', section => { section.editorial.journey.eyebrow = value; })}/><Field label="Título do percurso" value={home.editorial.journey.title} onChange={value => update('homepage', section => { section.editorial.journey.title = value; })}/><Field label="Destaque do título" value={home.editorial.journey.emphasis} onChange={value => update('homepage', section => { section.editorial.journey.emphasis = value; })}/></div>
          <div className="space-y-3"><div className="flex items-center justify-between"><h4 className="text-sm font-semibold">Etapas do percurso</h4><button type="button" onClick={() => update('homepage', section => { section.editorial.journey.cards.push({ number: '', title: '', text: '', label: '', subject: 'contato' }); })} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold"><Plus size={14}/>Adicionar etapa</button></div>{home.editorial.journey.cards.map((card, index) => <div key={`journey-${index}`} className="grid gap-3 rounded-lg bg-[#f7f8fa] p-3 md:grid-cols-2"><Field label="Número" value={card.number} onChange={value => update('homepage', section => { section.editorial.journey.cards[index].number = value; })}/><Field label="Título" value={card.title} onChange={value => update('homepage', section => { section.editorial.journey.cards[index].title = value; })}/><Field label="Texto" value={card.text} onChange={value => update('homepage', section => { section.editorial.journey.cards[index].text = value; })} multiline/><Field label="Rótulo do link" value={card.label} onChange={value => update('homepage', section => { section.editorial.journey.cards[index].label = value; })}/><Field label="Ação do formulário" value={card.subject} onChange={value => update('homepage', section => { section.editorial.journey.cards[index].subject = value; })} hint="Use encontrar-doula, associacao, formacao ou contato."/><button type="button" onClick={() => update('homepage', section => { section.editorial.journey.cards = section.editorial.journey.cards.filter((_, position) => position !== index); })} className="inline-flex items-center gap-1 text-xs font-semibold text-[#ae2a19]"><Trash2 size={14}/>Remover etapa</button></div>)}</div>
          <div className="grid gap-4 md:grid-cols-2"><Field label="Chamada da agenda" value={home.editorial.agenda.eyebrow} onChange={value => update('homepage', section => { section.editorial.agenda.eyebrow = value; })}/><Field label="Título da agenda" value={home.editorial.agenda.title} onChange={value => update('homepage', section => { section.editorial.agenda.title = value; })}/><Field label="Destaque do título da agenda" value={home.editorial.agenda.emphasis} onChange={value => update('homepage', section => { section.editorial.agenda.emphasis = value; })}/><Field label="Descrição da agenda" value={home.editorial.agenda.description} onChange={value => update('homepage', section => { section.editorial.agenda.description = value; })} multiline/><Field label="Chamada de saberes" value={home.editorial.knowledge.eyebrow} onChange={value => update('homepage', section => { section.editorial.knowledge.eyebrow = value; })}/><Field label="Título de saberes" value={home.editorial.knowledge.title} onChange={value => update('homepage', section => { section.editorial.knowledge.title = value; })}/><Field label="Destaque do título de saberes" value={home.editorial.knowledge.emphasis} onChange={value => update('homepage', section => { section.editorial.knowledge.emphasis = value; })}/></div>
        </section>
        <section className="space-y-4 rounded-lg border border-[#dfe1e6] p-4"><h3 className="font-bold">Chamada final e rodapé</h3><div className="grid gap-4 md:grid-cols-2"><Field label="Chamada final" value={home.editorial.closing.eyebrow} onChange={value => update('homepage', section => { section.editorial.closing.eyebrow = value; })}/><Field label="Título final" value={home.editorial.closing.title} onChange={value => update('homepage', section => { section.editorial.closing.title = value; })}/><Field label="Destaque do título final" value={home.editorial.closing.emphasis} onChange={value => update('homepage', section => { section.editorial.closing.emphasis = value; })}/><Field label="Texto do botão final" value={home.editorial.closing.action} onChange={value => update('homepage', section => { section.editorial.closing.action = value; })}/><div className="md:col-span-2"><Field label="Assinatura do rodapé" value={home.editorial.footer} onChange={value => update('homepage', section => { section.editorial.footer = value; })}/></div></div></section>
      </div>}

      {active === 'courses' && <div className="space-y-5">
        <section className="grid gap-4 rounded-lg border border-[#dfe1e6] p-4 md:grid-cols-2"><div className="md:col-span-2"><h3 className="font-bold">Seção de formação</h3><p className="mt-1 text-xs text-[#626f86]">Estes campos controlam a chamada e a apresentação dos cursos.</p></div><Field label="Chamada" value={formation.editorial.formation.eyebrow} onChange={value => update('courses', section => { section.editorial.formation.eyebrow = value; })}/><Field label="Título" value={formation.editorial.formation.title} onChange={value => update('courses', section => { section.editorial.formation.title = value; })}/><Field label="Destaque do título" value={formation.editorial.formation.emphasis} onChange={value => update('courses', section => { section.editorial.formation.emphasis = value; })}/><Field label="Descrição" value={formation.editorial.formation.description} onChange={value => update('courses', section => { section.editorial.formation.description = value; })} multiline/></section>
        <div className="flex items-center justify-between gap-3"><div><h3 className="font-bold">Cursos</h3><p className="mt-1 text-xs text-[#626f86]">Inclua tópicos, situação e referência de cada formação.</p></div><button type="button" onClick={() => updateCourseStructure((courses, images, defaultImage) => { courses.push({ title: '', tag: '', description: '', status: '', topics: [], source: '' }); images.push(structuredClone(defaultImage)); })} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold"><Plus size={14}/>Adicionar curso</button></div>
        {formation.courses.map((course, index) => <article key={`course-${index}`} className="space-y-4 rounded-lg border border-[#dfe1e6] p-4"><div className="flex items-start justify-between gap-3"><div><h4 className="font-semibold">Curso {index + 1}</h4><p className="text-xs text-[#626f86]">A imagem desta formação acompanha a inclusão ou remoção do curso.</p></div><button type="button" onClick={() => updateCourseStructure((courses, images) => { courses.splice(index, 1); images.splice(index, 1); })} aria-label={`Remover curso ${index + 1}`} className="rounded-lg p-2 text-[#ae2a19]"><Trash2 size={16}/></button></div><div className="grid gap-4 md:grid-cols-2"><Field label="Nome do curso" value={course.title} onChange={value => update('courses', section => { section.courses[index].title = value; })}/><Field label="Categoria ou formato" value={course.tag} onChange={value => update('courses', section => { section.courses[index].tag = value; })}/><Field label="Descrição" value={course.description} onChange={value => update('courses', section => { section.courses[index].description = value; })} multiline/><Field label="Situação exibida" value={course.status} onChange={value => update('courses', section => { section.courses[index].status = value; })}/><Field label="Link de referência" value={course.source || ''} onChange={value => update('courses', section => { section.courses[index].source = value; })} type="url"/></div><TextList label="Tópicos do curso" items={course.topics} onChange={items => update('courses', section => { section.courses[index].topics = items; })} itemLabel="Tópico"/></article>)}
        {formation.courses.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-[#626f86]">Nenhum curso cadastrado.</p>}
      </div>}

      {active === 'membership' && <div className="space-y-5">
        <section className="grid gap-4 rounded-lg border border-[#dfe1e6] p-4 md:grid-cols-2"><div className="md:col-span-2"><h3 className="font-bold">Convite para associação</h3><p className="mt-1 text-xs text-[#626f86]">Conteúdo apresentado junto à imagem da associação.</p></div><Field label="Chamada da seção" value={association.editorial.membershipEyebrow} onChange={value => update('membership', section => { section.editorial.membershipEyebrow = value; })}/><Field label="Título" value={association.membership.title} onChange={value => update('membership', section => { section.membership.title = value; })}/><div className="md:col-span-2"><Field label="Descrição" value={association.membership.description} onChange={value => update('membership', section => { section.membership.description = value; })} multiline/></div><div className="md:col-span-2"><TextList label="Benefícios" items={association.membership.benefits} onChange={items => update('membership', section => { section.membership.benefits = items; })} itemLabel="Benefício"/></div><div className="md:col-span-2"><Field label="Observação abaixo do botão" value={association.membership.note} onChange={value => update('membership', section => { section.membership.note = value; })} multiline/></div></section>
        <AssetEditor label="Imagem da associação" asset={assets.membership} media={media} onChange={value => updateAsset('membership', value)} onUpload={uploadAsset}/>
      </div>}

      {active === 'faq' && <div className="space-y-5">
        <section className="grid gap-4 rounded-lg border border-[#dfe1e6] p-4 md:grid-cols-2"><div className="md:col-span-2"><h3 className="font-bold">Seção de dúvidas</h3><p className="mt-1 text-xs text-[#626f86]">Título e texto que apresentam as respostas frequentes.</p></div><Field label="Chamada" value={questions.editorial.faq.eyebrow} onChange={value => update('faq', section => { section.editorial.faq.eyebrow = value; })}/><Field label="Título" value={questions.editorial.faq.title} onChange={value => update('faq', section => { section.editorial.faq.title = value; })}/><Field label="Destaque do título" value={questions.editorial.faq.emphasis} onChange={value => update('faq', section => { section.editorial.faq.emphasis = value; })}/><Field label="Descrição" value={questions.editorial.faq.description} onChange={value => update('faq', section => { section.editorial.faq.description = value; })} multiline/></section>
        <div className="flex items-center justify-between gap-3"><div><h3 className="font-bold">Perguntas frequentes</h3><p className="mt-1 text-xs text-[#626f86]">Pergunta e resposta aparecem em itens expansíveis.</p></div><button type="button" onClick={() => update('faq', section => { section.faq.push({ question: '', answer: '' }); })} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold"><Plus size={14}/>Adicionar pergunta</button></div>
        {questions.faq.map((item, index) => <article key={`faq-${index}`} className="grid gap-3 rounded-lg border border-[#dfe1e6] p-4 md:grid-cols-[1fr_1fr_auto]"><Field label={`Pergunta ${index + 1}`} value={item.question} onChange={value => update('faq', section => { section.faq[index].question = value; })}/><Field label="Resposta" value={item.answer} onChange={value => update('faq', section => { section.faq[index].answer = value; })} multiline/><button type="button" onClick={() => update('faq', section => { section.faq = section.faq.filter((_, position) => position !== index); })} aria-label={`Remover pergunta ${index + 1}`} className="self-end rounded-lg p-2 text-[#ae2a19]"><Trash2 size={16}/></button></article>)}
        <section className="space-y-4 rounded-lg border border-[#dfe1e6] p-4"><div><h3 className="font-bold">Privacidade e dados</h3><p className="mt-1 text-xs text-[#626f86]">Informações exibidas no diálogo de privacidade do site.</p></div><Field label="Título" value={questions.privacy.title} onChange={value => update('faq', section => { section.privacy.title = value; })}/><TextList label="Parágrafos de privacidade" items={questions.privacy.paragraphs} onChange={items => update('faq', section => { section.privacy.paragraphs = items; })} itemLabel="Parágrafo" multiline/></section>
      </div>}

      {active === 'assets' && <div className="space-y-5">
        <div><h3 className="font-bold">Biblioteca e imagens da página</h3><p className="mt-1 text-sm text-[#626f86]">Envie um arquivo ou selecione uma mídia cadastrada. Depois salve a seção para atualizar o site.</p></div>
        <AssetEditor label="Marca da associação" asset={assets.logo} media={media} onChange={value => updateAsset('logo', value)} onUpload={uploadAsset}/>
        <AssetEditor label="Imagem principal" asset={assets.hero} media={media} onChange={value => updateAsset('hero', value)} onUpload={uploadAsset}/>
        <AssetEditor label="Imagem da associação" asset={assets.membership} media={media} onChange={value => updateAsset('membership', value)} onUpload={uploadAsset}/>
        {Array.from({ length: courseAssetCount }, (_, index) => assets.courses[index] || assets.hero).map((asset, index) => <AssetEditor key={`course-image-${index}`} label={`Imagem da formação ${index + 1}${formation.courses[index]?.title ? ` · ${formation.courses[index].title}` : ''}`} asset={asset} media={media} onChange={value => updateCourseAsset(index, value)} onUpload={uploadAsset}/>)}
        {articleAssets.map(([slug, asset]) => <AssetEditor key={`article-image-${slug}`} label={`Imagem do artigo · ${slug}`} asset={asset} media={media} onChange={value => update('assets', section => { section.media.articles[slug] = value; })} onUpload={uploadAsset}/>)}
        <section className="rounded-lg border border-[#dfe1e6] bg-[#f7f8fa] p-4"><h4 className="text-sm font-bold">Biblioteca de mídia</h4><p className="mt-1 text-xs text-[#626f86]">{media.length} arquivos disponíveis. Os arquivos enviados ficam no armazenamento isolado do CMS deste produto.</p><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{media.slice(0, 12).map(item => <div key={item.id} className="flex min-w-0 items-center gap-2 rounded-lg border bg-white p-2"><Image src={item.url} alt={item.alt_text || item.name} width={48} height={48} unoptimized className="h-12 w-12 rounded object-cover"/><span className="truncate text-xs">{item.name}</span></div>)}</div></section>
      </div>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dfe1e6] pt-4"><span className="text-xs text-[#626f86]">Versão atual da página: {revision}</span><button disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-[#a8432b] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"><Save size={16}/>{busy ? 'Salvando…' : `Salvar ${areaOptions.find(area => area.id === active)?.label.toLocaleLowerCase()}`}</button></div>
    </form>
  </section>;
}
