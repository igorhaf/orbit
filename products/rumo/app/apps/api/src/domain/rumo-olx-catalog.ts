export type Payload = Record<string, unknown>;
export const productKeys = [
  'name',
  'product_type',
  'category',
  'brand',
  'model',
  'condition',
  'characteristics',
  'notes',
  'postal_code',
  'original_price_cents',
  'asking_price_cents',
  'availability',
] as const;
export const listingKeys = [
  'product_id',
  'title',
  'description',
  'price_cents',
  'external_category',
  'external_attributes',
  'selected_image_ids',
] as const;
const isUuid = (v: unknown): v is string =>
  typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const hasControl = (value: string) =>
  Array.from(value).some((character) => {
    const code = character.codePointAt(0) || 0;
    return code < 32 || code === 127;
  });

export type Reject = (message: string, code?: number) => never;
export function catalogRules(fail: Reject) {
  function obj(input: unknown, keys: readonly string[]): Payload {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return fail('Dados inválidos.');
    const body = input as Payload;
    if (Object.keys(body).some((k) => !keys.includes(k))) return fail('Campo não permitido.');
    return body;
  }
  function text(body: Payload, key: string, limit: number, required = false) {
    if (!(key in body)) return;
    const v = body[key];
    if (v === null && !required) return;
    if (typeof v !== 'string' || v.length > limit || (required && !v.trim())) fail(`Campo ${key} inválido.`);
    body[key] = (v as string).trim();
  }
  function money(body: Payload, key: string) {
    if (
      key in body &&
      body[key] !== null &&
      (!Number.isSafeInteger(body[key]) || (body[key] as number) < 0 || (body[key] as number) > 2147483647)
    )
      fail(`Campo ${key} inválido.`);
  }
  function validateProduct(input: unknown, create: boolean): Payload {
    const b = { ...obj(input, productKeys) };
    if (create && typeof b.name !== 'string') fail('Informe o nome do produto.');
    for (const [key, max] of [
      ['name', 160],
      ['product_type', 120],
      ['category', 120],
      ['brand', 120],
      ['model', 120],
      ['condition', 120],
      ['characteristics', 10000],
      ['notes', 10000],
      ['postal_code', 8],
    ] as const)
      text(b, key, max, key === 'name');
    if (typeof b.postal_code === 'string' && !/^\d{8}$/.test(b.postal_code)) fail('Informe o CEP com 8 dígitos.');
    money(b, 'asking_price_cents');
    money(b, 'original_price_cents');
    if (
      'availability' in b &&
      (typeof b.availability !== 'string' || !['available', 'reserved', 'sold', 'unavailable'].includes(b.availability))
    )
      fail('Disponibilidade inválida.');
    if (!Object.keys(b).length) fail('Nenhuma alteração informada.');
    return b;
  }
  function validateListing(input: unknown, create: boolean): Payload {
    const b = { ...obj(input, listingKeys) };
    if ((create || 'product_id' in b) && !isUuid(b.product_id)) fail('Produto inválido.');
    if (b.title === null || b.description === null) fail('Título e descrição devem ser textos.');
    text(b, 'title', 90);
    text(b, 'description', 6000);
    text(b, 'external_category', 120);
    money(b, 'price_cents');
    if ('external_attributes' in b) {
      if (
        !b.external_attributes ||
        typeof b.external_attributes !== 'object' ||
        Array.isArray(b.external_attributes) ||
        Object.keys(b.external_attributes).length > 100 ||
        JSON.stringify(b.external_attributes).length > 20000 ||
        Object.entries(b.external_attributes as Record<string, unknown>).some(
          ([key, value]) =>
            !key.trim() ||
            key.length > 120 ||
            hasControl(key) ||
            (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') ||
            (typeof value === 'string' && value.length > 2000) ||
            (typeof value === 'number' && !Number.isFinite(value)),
        )
      )
        fail('Atributos externos inválidos.');
      b.external_attributes = JSON.stringify(b.external_attributes);
    }
    if ('selected_image_ids' in b) {
      if (
        !Array.isArray(b.selected_image_ids) ||
        b.selected_image_ids.length > 6 ||
        b.selected_image_ids.some((id) => !isUuid(id)) ||
        new Set(b.selected_image_ids.map((id) => id.toLowerCase())).size !== b.selected_image_ids.length
      )
        fail('Selecione no máximo 6 imagens para este anúncio OLX.');
    }
    if (!Object.keys(b).length) fail('Nenhuma alteração informada.');
    return b;
  }
  const uuid = (v: string) => {
    if (!isUuid(v)) fail('Identificador inválido.');
    return v;
  };

  return { obj, text, uuid, validateProduct, validateListing, fail };
}

export type ListingSnapshot = {
  id: string;
  title: string;
  description: string;
  price_cents: number | null;
  external_category: string | null;
  selected_image_ids: string[];
  availability: string;
  image_count: number;
  image_bytes: number;
  image_max_bytes: number;
};
export function publicationReadiness(row: ListingSnapshot) {
  const missing: string[] = [];
  if (!row.title.trim()) missing.push('título');
  if (!row.description.trim()) missing.push('descrição');
  if (!row.price_cents || row.price_cents <= 0) missing.push('preço positivo');
  if (!row.external_category?.trim()) missing.push('categoria OLX');
  if (!row.selected_image_ids?.length || row.image_count !== row.selected_image_ids.length)
    missing.push('ao menos uma imagem do produto selecionada');
  if (row.selected_image_ids?.length > 6) missing.push('no máximo 6 imagens para esta categoria');
  if (row.image_max_bytes > 5 * 1024 * 1024 || row.image_bytes > 30 * 1024 * 1024)
    missing.push('imagens com até 5 MB cada (limite total de 30 MB)');
  if (row.availability !== 'available') missing.push('produto disponível');
  return { ready: missing.length === 0, missing };
}
