import { catalogRules, publicationReadiness, type Reject } from '../domain/rumo-olx-catalog';
import type { CatalogStore, DecodeImage } from '../ports/rumo-olx-catalog';
type PromptImage = { name: string; mimeType: string; data: Buffer };
export class OlxCatalog {
  private readonly rules: ReturnType<typeof catalogRules>;
  constructor(
    private readonly store: CatalogStore,
    private readonly decodeImage: DecodeImage,
    fail: Reject,
  ) {
    this.rules = catalogRules(fail);
  }
  products(owner: string) {
    return this.store.products(owner);
  }
  listings(owner: string) {
    return this.store.listings(owner);
  }
  async hasExternalListing(owner: string, id: string) {
    return Boolean(await this.store.externalListing(owner, this.rules.uuid(id)));
  }
  async linkExistingListing(owner: string, id: string, input: unknown) {
    const listingId = this.rules.uuid(id),
      body = this.rules.obj(input, ['external_url']);
    if (typeof body.external_url !== 'string' || body.external_url.length > 2048)
      this.rules.fail('URL OLX inválida.', 400);
    const externalUrl = body.external_url as string;
    let url: URL;
    try {
      url = new URL(externalUrl);
    } catch {
      return this.rules.fail('URL OLX inválida.', 400);
    }
    const externalId = url.pathname.match(/\/(?:vi\/)?(\d{4,32})(?:\.htm|\/|$)/)?.[1];
    if (
      url.protocol !== 'https:' ||
      !(url.hostname === 'olx.com.br' || url.hostname.endsWith('.olx.com.br')) ||
      url.username ||
      url.password ||
      !externalId
    )
      this.rules.fail('Informe a URL pública de um anúncio OLX.', 400);
    url.search = '';
    url.hash = '';
    const row = await this.store.link(owner, listingId, externalId!, url.toString());
    return row || this.rules.fail('Rascunho não encontrado, URL já vinculada ou operação ativa.', 409);
  }
  async syncSettings(owner: string) {
    const row = await this.store.settings(owner);
    return { sync_interval_minutes: row?.sync_interval_minutes || 0 };
  }
  async updateSyncSettings(owner: string, input: unknown) {
    if (
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input) ||
      Object.keys(input).some((key) => key !== 'sync_interval_minutes')
    )
      this.rules.fail('Configuração inválida.', 400);
    const value = (input as Record<string, unknown>).sync_interval_minutes;
    if (!Number.isInteger(value) || (Number(value) !== 0 && (Number(value) < 15 || Number(value) > 10080)))
      this.rules.fail('Use 0 para desativar ou um intervalo entre 15 e 10080 minutos.', 400);
    const row = await this.store.saveSettings(owner, Number(value));
    return row;
  }
  async productAiImages(owner: string, id: string): Promise<PromptImage[]> {
    const images = await this.store.aiImages(owner, this.rules.uuid(id));
    let total = 0;
    const result: PromptImage[] = [];
    for (const image of images) {
      if (image.data.length > 2 * 1024 * 1024 || total + image.data.length > 6 * 1024 * 1024) continue;
      total += image.data.length;
      result.push({ name: image.file_name, mimeType: image.mime_type, data: image.data });
    }
    return result;
  }
  async productAiFacts(owner: string, id: string) {
    const product = await this.store.facts(owner, this.rules.uuid(id));
    return product || this.rules.fail('Produto não encontrado.', 404);
  }
  async priceObservations(owner: string, id: string) {
    const productId = this.rules.uuid(id);
    if (!(await this.store.product(owner, productId))) this.rules.fail('Produto não encontrado.', 404);
    const rows = await this.store.observations(owner, productId);
    const summary = await this.store.summary(owner, productId);
    return {
      observations: rows,
      summary: {
        regions: summary.map((row) => ({
          region: row.region,
          count: Number(row.count),
          minimum: row.minimum ?? null,
          median: row.median ?? null,
          maximum: row.maximum ?? null,
          oldest: row.oldest ?? null,
        })),
        window_days: 90,
        price_kind: 'asking_price',
      },
    };
  }
  async addPriceObservation(owner: string, id: string, input: unknown) {
    const productId = this.rules.uuid(id);
    const b = this.rules.obj(input, ['source_url', 'title', 'price_cents', 'item_condition', 'region', 'observed_at']);
    if (
      typeof b.source_url !== 'string' ||
      b.source_url.length > 2048 ||
      typeof b.title !== 'string' ||
      !b.title.trim() ||
      b.title.length > 300 ||
      !Number.isSafeInteger(b.price_cents) ||
      Number(b.price_cents) <= 0 ||
      Number(b.price_cents) > 2147483647
    )
      this.rules.fail('Referência de preço inválida.', 400);
    const sourceUrl = b.source_url as string,
      title = b.title as string,
      priceCents = Number(b.price_cents);
    let source: URL;
    try {
      source = new URL(sourceUrl);
    } catch {
      return this.rules.fail('URL de referência inválida.', 400);
    }
    const externalId = source.pathname.match(/\/(?:vi\/)?(\d{1,32})(?:\.htm|\/|$)/)?.[1];
    if (
      source.protocol !== 'https:' ||
      !(source.hostname === 'olx.com.br' || source.hostname.endsWith('.olx.com.br')) ||
      source.username ||
      source.password ||
      !externalId
    )
      this.rules.fail('Informe uma URL pública válida de anúncio OLX.', 400);
    source.search = '';
    source.hash = '';
    for (const key of ['item_condition', 'region'] as const) this.rules.text(b, key, 120);
    if (
      b.observed_at !== undefined &&
      (typeof b.observed_at !== 'string' || !Number.isFinite(Date.parse(b.observed_at)))
    )
      this.rules.fail('Data da observação inválida.', 400);
    const row = await this.store.addObservation(
      owner,
      productId,
      externalId!,
      source.toString(),
      title.trim(),
      priceCents,
      b,
    );
    if (!row) this.rules.fail('Produto inexistente ou referência já cadastrada.', 409);
    return row;
  }
  async deletePriceObservation(owner: string, observationId: string) {
    const row = await this.store.deleteObservation(owner, this.rules.uuid(observationId));
    return row || this.rules.fail('Referência de preço não encontrada.', 404);
  }
  async overview(owner: string) {
    const r = await this.store.overview(owner);
    return {
      products: Number(r?.products || 0),
      drafts: Number(r?.drafts || 0),
      published: Number(r?.published || 0),
      pending: Number(r?.operations_pending || 0),
      sold: Number(r?.sold || 0),
      conversations: Number(r?.conversations || 0),
      unread: Number(r?.unread || 0),
      operations_pending: Number(r?.operations_pending || 0),
      operations_failed: Number(r?.operations_failed || 0),
      last_sync: r?.last_sync || null,
    };
  }
  async productImages(owner: string, productId: string) {
    this.rules.uuid(productId);
    if (!(await this.store.product(owner, productId))) return this.rules.fail('Produto não encontrado.', 404);
    return this.store.images(owner, productId);
  }
  async image(owner: string, id: string) {
    const row = await this.store.image(owner, this.rules.uuid(id));
    if (!row) return this.rules.fail('Imagem não encontrada.', 404);
    return { id: row.id, name: row.file_name, mime_type: row.mime_type, base64: row.data.toString('base64') };
  }
  async addProductImage(owner: string, productId: string, input: unknown) {
    this.rules.uuid(productId);
    const b = this.rules.obj(input, ['name', 'mime_type', 'base64']);
    const file = this.decodeImage(b.base64, b.mime_type, b.name, ['image/jpeg', 'image/png', 'image/webp']);
    return this.store.addImage(owner, productId, file);
  }
  async deleteImage(owner: string, id: string) {
    const row = await this.store.deleteImage(owner, this.rules.uuid(id));
    if (!row) return this.rules.fail('Imagem não encontrada ou bloqueada por operação ativa.', 409);
    return { ok: true };
  }
  async createProduct(owner: string, input: unknown) {
    const b = this.rules.validateProduct(input, true);
    return this.store.createProduct(owner, b);
  }
  async updateProduct(owner: string, id: string, input: unknown) {
    const b = this.rules.validateProduct(input, false);
    const row = await this.store.updateProduct(owner, this.rules.uuid(id), b);
    return row || this.rules.fail('Produto não encontrado ou bloqueado por operação ativa.', 409);
  }
  async createListing(owner: string, input: unknown) {
    const b = this.rules.validateListing(input, true);
    const row = await this.store.createListing(owner, b);
    return row || this.rules.fail('Produto não encontrado.', 404);
  }
  async updateListing(owner: string, id: string, input: unknown) {
    const b = this.rules.validateListing(input, false);
    const row = await this.store.updateListing(owner, this.rules.uuid(id), b);
    return row || this.rules.fail('Anúncio não encontrado ou bloqueado por operação ativa.', 409);
  }
  async publicationReadiness(owner: string, id: string) {
    const row = await this.store.readiness(owner, this.rules.uuid(id));
    if (!row) return this.rules.fail('Anúncio não encontrado.', 404);
    return publicationReadiness(row);
  }
}
