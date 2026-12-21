import type { CmsFailure, EntryInput, EntryData } from '../ports/cms';
export function cmsRules(fail: CmsFailure) {
  const clean = (value: unknown, label: string, max: number, required = false) => {
    if (typeof value !== 'string') return required ? fail(`${label} inválido.`) : '';
    const result = value.trim();
    if ((required && !result) || result.length > max) fail(`${label} inválido.`);
    return result;
  };
  const slugify = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 160);
  const id = (value: string | undefined) => {
    if (!value || !/^[0-9a-f-]{36}$/i.test(value)) return fail('ID inválido.');
    return value;
  };
  const statuses = new Set(['draft', 'published', 'scheduled', 'archived']);
  function entry(input: EntryInput): EntryData {
    const kind = input.kind === undefined ? 'page' : input.kind;
    if (kind !== 'page' && kind !== 'post') return fail('Tipo de conteúdo inválido.');
    const title = clean(input.title, 'Título', 180, true);
    const slug = slugify(clean(input.slug, 'Slug', 180) || title);
    if (!slug) return fail('Slug inválido.');
    const excerpt = clean(input.excerpt, 'Resumo', 500);
    const content = clean(input.content, 'Conteúdo', 500000);
    const status = input.status === undefined ? 'draft' : input.status;
    if (typeof status !== 'string' || !statuses.has(status)) return fail('Estado de publicação inválido.');
    const media = input.featuredMediaId === undefined ? null : input.featuredMediaId;
    if (media !== null && (typeof media !== 'string' || !/^[0-9a-f-]{36}$/i.test(media)))
      return fail('Mídia destacada inválida.');
    const templateSlug = slugify(clean(input.templateSlug, 'Template', 100) || `${kind}-default`);
    const scheduledAt =
      status === 'scheduled' ? new Date(clean(input.scheduledAt, 'Data de publicação', 40, true)) : null;
    if (scheduledAt && Number.isNaN(scheduledAt.valueOf())) fail('Data de publicação inválida.');
    let termIds: string[] | undefined;
    if (Array.isArray(input.termIds)) {
      termIds = [];
      for (const term of input.termIds) {
        if (typeof term !== 'string' || !/^[0-9a-f-]{36}$/i.test(term)) return fail('Classificação inválida.');
        termIds.push(term);
      }
    }
    return { kind, title, slug, excerpt, content, status, media, templateSlug, scheduledAt, termIds };
  }
  function media(body: Record<string, unknown>) {
    const name = clean(body.name, 'Nome', 220, true),
      url = clean(body.url, 'URL', 2000),
      dataUrl = clean(body.dataUrl, 'Arquivo', 12000000),
      mime = clean(body.mimeType, 'Tipo', 120);
    let source = url;
    if (dataUrl) {
      if (!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(dataUrl))
        fail('Envie uma imagem PNG, JPEG, WebP ou GIF válida.');
      source = dataUrl;
    } else if (!/^https?:\/\//i.test(url) && !url.startsWith('/'))
      fail('Informe uma URL pública, caminho do site ou arquivo de imagem.');
    return { name, source, mime, alt: clean(body.alt, 'Texto alternativo', 500) };
  }
  function taxonomy(body: Record<string, unknown>) {
    const name = clean(body.name, 'Nome', 100, true),
      type = body.type === 'tag' ? 'tag' : 'category',
      slug = slugify(clean(body.slug, 'Slug', 180) || name);
    return { name, slug, type };
  }
  function menu(body: Record<string, unknown>) {
    const name = clean(body.name, 'Nome', 100, true),
      location = clean(body.location, 'Local', 80) || 'primary';
    return { name, location };
  }
  function menuItem(body: Record<string, unknown>) {
    const label = clean(body.label, 'Rótulo', 100, true),
      url = clean(body.url, 'Link', 2000, true),
      position = Number.isInteger(body.position) ? (body.position as number) : 0;
    let safe = false;
    if (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) {
      try {
        safe = new URL(url, 'https://orbit.invalid').origin === 'https://orbit.invalid';
      } catch {
        safe = false;
      }
    } else {
      try {
        const parsed = new URL(url);
        safe = ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname);
      } catch {
        safe = false;
      }
    }
    if (!safe) fail('Informe um link interno ou uma URL HTTP/HTTPS válida.');
    return { label, url, position };
  }
  function saveTemplate(body: Record<string, unknown>) {
    const name = clean(body.name, 'Nome', 100, true),
      slug = slugify(clean(body.slug, 'Slug', 100) || name),
      layout =
        body.layout && typeof body.layout === 'object'
          ? JSON.stringify(body.layout)
          : JSON.stringify({ regions: ['header', 'content', 'footer'] });
    return { name, slug, layout };
  }
  return { clean, id, entry, media, taxonomy, menu, menuItem, saveTemplate };
}
