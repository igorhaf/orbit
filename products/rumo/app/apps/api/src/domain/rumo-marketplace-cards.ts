export class MarketplaceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export const uuid = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const hasControl = (value: string) =>
  Array.from(value).some((character) => {
    const code = character.codePointAt(0) || 0;
    return code < 32 || code === 127;
  });
const marketplaceTransitions: Record<string, string[]> = {
  draft: ['publication_pending', 'archived'],
  publication_pending: ['published', 'publication_failed', 'draft'],
  publication_failed: ['publication_pending', 'draft', 'archived'],
  published: ['negotiation', 'sold', 'expired', 'archived'],
  negotiation: ['published', 'sold', 'archived'],
  sold: ['archived'],
  expired: ['archived'],
  archived: [],
};

export type ListingSummary = {
  id: string;
  title: string;
  price_cents: number | null;
  local_state: string;
  external_state: string | null;
  marketplace_state: keyof typeof marketplaceTransitions;
  sync_state: string;
  external_id: string | null;
  external_url: string | null;
  last_sync: Date | null;
  updated_at: Date;
  product_id: string;
  condition: string | null;
  description: string;
  minimum_price_cents: number | null;
  effective_price_cents: number | null;
  external_category: string | null;
  external_attributes: Record<string, unknown> | null;
  selected_image_ids: string[];
};
const editableMarketplaceFields = new Set([
  'title',
  'description',
  'price_cents',
  'minimum_price_cents',
  'effective_price_cents',
  'external_category',
  'external_attributes',
  'selected_image_ids',
  'condition',
]);
export function validateListingEdit(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new MarketplaceError('Dados do anúncio inválidos.', 400);
  const body = { ...input } as Record<string, unknown>;
  if (!Object.keys(body).length || Object.keys(body).some((key) => !editableMarketplaceFields.has(key)))
    throw new MarketplaceError('Campo do anúncio não permitido.', 400);
  for (const [key, limit] of [
    ['title', 90],
    ['description', 6000],
    ['external_category', 120],
    ['condition', 120],
  ] as const) {
    if (!(key in body)) continue;
    const value = body[key];
    if (
      (key === 'title' && value === null) ||
      (value !== null && (typeof value !== 'string' || value.length > limit || (key === 'title' && !value.trim())))
    )
      throw new MarketplaceError(`Campo ${key} inválido.`, 400);
    if (typeof value === 'string') body[key] = value.trim();
  }
  for (const key of ['price_cents', 'minimum_price_cents', 'effective_price_cents'] as const) {
    if (
      key in body &&
      body[key] !== null &&
      (!Number.isSafeInteger(body[key]) || Number(body[key]) < 0 || Number(body[key]) > 2147483647)
    )
      throw new MarketplaceError(`Campo ${key} inválido.`, 400);
  }
  if ('external_attributes' in body) {
    const attributes = body.external_attributes;
    if (
      !attributes ||
      typeof attributes !== 'object' ||
      Array.isArray(attributes) ||
      Object.keys(attributes).length > 100 ||
      JSON.stringify(attributes).length > 20000 ||
      Object.entries(attributes as Record<string, unknown>).some(
        ([key, value]) =>
          !key.trim() ||
          key.length > 120 ||
          hasControl(key) ||
          (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') ||
          (typeof value === 'string' && (value.length > 2000 || hasControl(value))) ||
          (typeof value === 'number' && !Number.isFinite(value)),
      )
    )
      throw new MarketplaceError('Atributos externos inválidos.', 400);
  }
  if (
    'selected_image_ids' in body &&
    (!Array.isArray(body.selected_image_ids) ||
      body.selected_image_ids.length > 6 ||
      body.selected_image_ids.some((id) => !uuid(id)) ||
      new Set(body.selected_image_ids).size !== body.selected_image_ids.length)
  )
    throw new MarketplaceError('Selecione no máximo 6 imagens válidas.', 400);
  return body;
}

export function transitionTarget(expectedState: unknown, nextState: unknown) {
  if (
    typeof expectedState !== 'string' ||
    !Object.hasOwn(marketplaceTransitions, expectedState) ||
    typeof nextState !== 'string' ||
    !Object.hasOwn(marketplaceTransitions, nextState)
  )
    throw new MarketplaceError('Estado do anúncio inválido.', 400);
  return { expectedState, nextState };
}
export function assertTransition(expectedState: string, nextState: string) {
  if (!marketplaceTransitions[expectedState].includes(nextState))
    throw new MarketplaceError('Esta transição não é permitida no fluxo do anúncio.', 409);
}
export function negotiation(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new MarketplaceError('Registro de negociação inválido.', 400);
  const body = input as Record<string, unknown>;
  if (
    Object.keys(body).some((key) => !['kind', 'amount_cents', 'message'].includes(key)) ||
    (body.kind !== 'offer' && body.kind !== 'negotiation_note')
  )
    throw new MarketplaceError('Informe uma proposta ou uma anotação de negociação.', 400);
  const message = body.message === undefined ? '' : body.message;
  if (typeof message !== 'string' || message.includes('\0') || message.length > 4000)
    throw new MarketplaceError('A anotação excede 4.000 caracteres.', 400);
  const amount = body.amount_cents;
  if (
    (typeof amount === 'number' && amount > 2147483647) ||
    (body.kind === 'offer' && (!Number.isSafeInteger(amount) || Number(amount) < 0)) ||
    (amount !== undefined && (!Number.isSafeInteger(amount) || Number(amount) < 0))
  )
    throw new MarketplaceError('Valor da proposta inválido.', 400);
  if (body.kind === 'negotiation_note' && !message.trim())
    throw new MarketplaceError('Escreva uma anotação de negociação.', 400);
  return { kind: body.kind, amount: amount ?? null, message };
}
export type Negotiation = ReturnType<typeof negotiation>;
