import { Body, Controller, Delete, Get, HttpException, Inject, Param, Patch, Post, Put, Req } from "@nestjs/common";
import type { Request } from "express";
import { Db } from "../db";
import { AccessService } from "../access/access";
import { CARDS_HOST_ADAPTER, type CardsHostAdapter, type CardsHostTransaction } from "./cards-host.contract";

const uuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const hasControl = (value: string) => Array.from(value).some(character => { const code = character.codePointAt(0) || 0; return code < 32 || code === 127; });
const marketplaceTransitions: Record<string, string[]> = {
  draft: ["publication_pending", "archived"],
  publication_pending: ["published", "publication_failed", "draft"],
  publication_failed: ["publication_pending", "draft", "archived"],
  published: ["negotiation", "sold", "expired", "archived"],
  negotiation: ["published", "sold", "archived"],
  sold: ["archived"],
  expired: ["archived"],
  archived: [],
};

type ListingSummary = {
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
  "title", "description", "price_cents", "minimum_price_cents", "effective_price_cents",
  "external_category", "external_attributes", "selected_image_ids", "condition",
]);
function validateListingEdit(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new HttpException("Dados do anúncio inválidos.", 400);
  const body = input as Record<string, unknown>;
  if (!Object.keys(body).length || Object.keys(body).some(key => !editableMarketplaceFields.has(key))) throw new HttpException("Campo do anúncio não permitido.", 400);
  for (const [key, limit] of [["title", 90], ["description", 6000], ["external_category", 120], ["condition", 120]] as const) {
    if (!(key in body)) continue;
    const value = body[key];
    if (value !== null && (typeof value !== "string" || value.length > limit || key === "title" && !value.trim())) throw new HttpException(`Campo ${key} inválido.`, 400);
    if (typeof value === "string") body[key] = value.trim();
  }
  for (const key of ["price_cents", "minimum_price_cents", "effective_price_cents"] as const) {
    if (key in body && body[key] !== null && (!Number.isSafeInteger(body[key]) || Number(body[key]) < 0 || Number(body[key]) > 2147483647)) throw new HttpException(`Campo ${key} inválido.`, 400);
  }
  if ("external_attributes" in body) {
    const attributes = body.external_attributes;
    if (!attributes || typeof attributes !== "object" || Array.isArray(attributes) || Object.keys(attributes).length > 100 || JSON.stringify(attributes).length > 20000 ||
      Object.entries(attributes as Record<string, unknown>).some(([key, value]) => !key.trim() || key.length > 120 || hasControl(key) || typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean" || typeof value === "string" && (value.length > 2000 || hasControl(value)) || typeof value === "number" && !Number.isFinite(value)))
      throw new HttpException("Atributos externos inválidos.", 400);
  }
  if ("selected_image_ids" in body && (!Array.isArray(body.selected_image_ids) || body.selected_image_ids.length > 6 || body.selected_image_ids.some(id => !uuid(id)) || new Set(body.selected_image_ids).size !== body.selected_image_ids.length))
    throw new HttpException("Selecione no máximo 6 imagens válidas.", 400);
  return body;
}

export class RumoMarketplaceCardsService {
  constructor(
    @Inject(Db) private readonly db: Db,
    @Inject(CARDS_HOST_ADAPTER) private readonly host: CardsHostAdapter,
  ) {}

  private async board(cardId: string, ownerId: string, write = false) {
    if (!uuid(cardId)) throw new HttpException("Cartão inválido.", 400);
    const boardId = await this.host.resolveCardBoard(cardId, ownerId);
    if (await this.host.resolveCardType(cardId, ownerId) !== "rumo-marketplace-listing") throw new HttpException("Cartão de anúncio não encontrado.", 404);
    const permission = write ? "boards.write" : "boards.read";
    if (!await this.host.boardPermission(boardId, ownerId, permission))
      throw new HttpException("Você não tem acesso a este cartão.", 404);
    return boardId;
  }

  async listings(ownerId: string) {
    return this.db.query<ListingSummary>(
      `SELECT l.id,l.product_id,l.title,l.description,l.price_cents,l.minimum_price_cents,l.effective_price_cents,l.external_category,l.external_attributes,l.selected_image_ids,
          p.condition,l.local_state,l.external_state,l.marketplace_state,l.sync_state,l.external_id,l.external_url,l.last_sync,l.updated_at
       FROM rumo_sale_listings l JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id
       WHERE l.owner_id=$1 ORDER BY l.updated_at DESC LIMIT 200`,
      [ownerId],
    );
  }

  async products(ownerId: string) {
    return this.db.query<{id:string;name:string;condition:string|null;asking_price_cents:number|null}>(
      `SELECT id,name,condition,asking_price_cents FROM rumo_sale_products
       WHERE owner_id=$1 AND availability IN ('available','reserved')
       ORDER BY updated_at DESC LIMIT 200`, [ownerId],
    );
  }

  async createLocalListing(cardId: string, ownerId: string, productId: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    if (!uuid(productId)) throw new HttpException("Produto inválido.", 400);
    try {
      await this.host.transaction(async (client: CardsHostTransaction) => {
      const listing = await client.query<ListingSummary>(
        `INSERT INTO rumo_sale_listings(owner_id,product_id,title,description,price_cents,local_state)
         SELECT p.owner_id,p.id,p.name,
           concat_ws(E'\\n',NULLIF(concat_ws(' ',p.brand,p.model),''),NULLIF(p.condition,''),NULLIF(p.notes,'')),
           p.asking_price_cents,'draft'
         FROM rumo_sale_products p WHERE p.id=$1 AND p.owner_id=$2
         RETURNING id,title,price_cents,local_state,external_state,marketplace_state,sync_state,
           external_id,external_url,last_sync,updated_at`, [productId,ownerId],
      );
      const created = listing.rows[0];
      if (!created) throw new HttpException("Produto local não encontrado.",404);
      await client.query(
        "INSERT INTO rumo_marketplace_card_links(card_id,listing_id,owner_id) VALUES($1,$2,$3)",
        [cardId,created.id,ownerId],
      );
      return created;
      });
      this.host.boardChanged(boardId,"marketplace-card-created");
      return this.get(cardId,ownerId);
    } catch(error) {
      if (error instanceof HttpException) throw error;
      if (error && typeof error === "object" && "code" in error && error.code === "23505")
        throw new HttpException("O cartão ou produto já está vinculado a outro anúncio.",409);
      throw error;
    }
  }

  async get(cardId: string, ownerId: string) {
    const boardId = await this.board(cardId, ownerId);
    const listing = await this.db.one<ListingSummary>(
      `SELECT l.id,l.product_id,l.title,l.description,l.price_cents,l.minimum_price_cents,l.effective_price_cents,l.external_category,l.external_attributes,l.selected_image_ids,
          p.condition,l.local_state,l.external_state,l.marketplace_state,l.sync_state,l.external_id,l.external_url,l.last_sync,l.updated_at
       FROM rumo_marketplace_card_links link
       JOIN rumo_sale_listings l ON l.id=link.listing_id AND l.owner_id=link.owner_id
       JOIN rumo_sale_products p ON p.id=l.product_id AND p.owner_id=l.owner_id
       WHERE link.card_id=$1 AND link.owner_id=$2`,
      [cardId, ownerId],
    );
    return { card_id: cardId, board_id: boardId, listing: listing || null };
  }

  async productImages(productId: string, ownerId: string) {
    if (!uuid(productId)) throw new HttpException("Produto inválido.", 400);
    const images = await this.db.query<{id:string;file_name:string;mime_type:string;size_bytes:number;created_at:Date}>(
      `SELECT i.id,i.file_name,i.mime_type,i.size_bytes,i.created_at FROM rumo_sale_images i
       JOIN rumo_sale_products p ON p.id=i.product_id AND p.owner_id=i.owner_id
       WHERE i.owner_id=$1 AND i.product_id=$2 ORDER BY i.created_at,i.id`, [ownerId, productId]);
    return images;
  }

  async updateListing(cardId: string, ownerId: string, input: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    const patch = validateListingEdit(input);
    const current = await this.get(cardId, ownerId);
    if (!current.listing) throw new HttpException("Vincule um anúncio antes de editá-lo.", 409);
    const listing = current.listing;
    const mappings: Record<string, string> = {
      title: "title", description: "description", price_cents: "price_cents", minimum_price_cents: "minimum_price_cents",
      effective_price_cents: "effective_price_cents", external_category: "external_category", external_attributes: "external_attributes",
      selected_image_ids: "selected_image_ids",
    };
    await this.host.transaction(async (client: CardsHostTransaction) => {
      const locked = (await client.query<{id:string;product_id:string}>(`SELECT l.id,l.product_id FROM rumo_sale_listings l
        JOIN rumo_marketplace_card_links link ON link.listing_id=l.id AND link.owner_id=l.owner_id
        WHERE link.card_id=$1 AND link.owner_id=$2 FOR UPDATE OF l`, [cardId, ownerId])).rows[0];
      if (!locked || locked.id !== listing.id) throw new HttpException("O anúncio mudou. Atualize o cartão.", 409);
      const active = (await client.query<{active:boolean}>(`SELECT EXISTS(SELECT 1 FROM rumo_sale_operations WHERE owner_id=$1 AND listing_id=$2
        AND state IN ('queued','running','awaiting_confirmation','intervention','inconclusive')) AS active`, [ownerId, listing.id])).rows[0]?.active;
      if (active) throw new HttpException("O anúncio tem uma operação ativa e não pode ser editado.", 409);
      if (Array.isArray(patch.selected_image_ids)) {
        const count = (await client.query<{count:number}>(`SELECT count(*)::int AS count FROM rumo_sale_images
          WHERE owner_id=$1 AND product_id=$2 AND id=ANY($3::uuid[])`, [ownerId, locked.product_id, patch.selected_image_ids])).rows[0]?.count || 0;
        if (count !== patch.selected_image_ids.length) throw new HttpException("Uma ou mais fotos não pertencem ao produto deste anúncio.", 400);
      }
      const listingFields = Object.keys(patch).filter(key => key in mappings);
      const changes: Record<string, {before:unknown;after:unknown}> = {};
      for (const key of listingFields) changes[key] = { before: listing[key as keyof ListingSummary] ?? null, after: patch[key] ?? null };
      if (listingFields.length) {
        const assignments = listingFields.map((key, index) => `${mappings[key]}=$${index + 3}`).join(",");
        await client.query(`UPDATE rumo_sale_listings SET ${assignments},updated_at=now() WHERE id=$1 AND owner_id=$2`, [listing.id, ownerId, ...listingFields.map(key => key === "external_attributes" ? JSON.stringify(patch[key]) : patch[key])]);
      }
      if ("condition" in patch) {
        const product = await client.query(`UPDATE rumo_sale_products SET condition=$3,updated_at=now() WHERE id=$1 AND owner_id=$2 RETURNING id`, [locked.product_id, ownerId, patch.condition]);
        if (product.rows.length === 0) throw new HttpException("Produto do anúncio não encontrado.", 404);
        changes.condition = { before: listing.condition, after: patch.condition };
      }
      await client.query(`INSERT INTO rumo_marketplace_card_history(listing_id,card_id,owner_id,actor_id,event_type,changes)
        VALUES($1,$2,$3,$3,'listing_updated',$4::jsonb)`, [listing.id, cardId, ownerId, JSON.stringify(changes)]);
    });
    this.host.boardChanged(boardId, "marketplace-card-updated");
    await this.host.record(ownerId, boardId, cardId, "card_updated", "atualizou os dados de um anúncio");
    return this.get(cardId, ownerId);
  }

  async link(cardId: string, ownerId: string, listingId: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    if (!uuid(listingId)) throw new HttpException("Anúncio inválido.", 400);
    const owned = await this.db.one("SELECT id FROM rumo_sale_listings WHERE id=$1 AND owner_id=$2", [listingId, ownerId]);
    if (!owned) throw new HttpException("Anúncio não encontrado.", 404);
    try {
      const saved = await this.db.one(
        `INSERT INTO rumo_marketplace_card_links(card_id,listing_id,owner_id)
         VALUES($1,$2,$3)
         ON CONFLICT(card_id) DO UPDATE SET listing_id=EXCLUDED.listing_id,updated_at=now()
         WHERE rumo_marketplace_card_links.owner_id=EXCLUDED.owner_id
         RETURNING card_id`,
        [cardId, listingId, ownerId],
      );
      if (!saved) throw new HttpException("O cartão já pertence a outro usuário.", 409);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (error && typeof error === "object" && "code" in error && error.code === "23505")
        throw new HttpException("Este anúncio já está vinculado a outro cartão.", 409);
      throw error;
    }
    this.host.boardChanged(boardId, "marketplace-card-linked");
    return this.get(cardId, ownerId);
  }

  async transition(cardId: string, ownerId: string, expectedState: unknown, nextState: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    if (typeof expectedState !== "string" || !Object.hasOwn(marketplaceTransitions, expectedState)
      || typeof nextState !== "string" || !Object.hasOwn(marketplaceTransitions, nextState))
      throw new HttpException("Estado do anúncio inválido.", 400);
    const current = await this.get(cardId, ownerId);
    if (!current.listing) throw new HttpException("Vincule um anúncio antes de alterar seu fluxo.", 409);
    if (current.listing.marketplace_state !== expectedState)
      throw new HttpException("O estado do anúncio mudou. Atualize o cartão antes de continuar.", 409);
    if (!marketplaceTransitions[expectedState].includes(nextState))
      throw new HttpException("Esta transição não é permitida no fluxo do anúncio.", 409);
    const changed = await this.db.one(
      `WITH changed AS (
       UPDATE rumo_sale_listings l SET marketplace_state=$4,updated_at=now()
       FROM rumo_marketplace_card_links link
       WHERE link.card_id=$1 AND link.owner_id=$2 AND l.id=link.listing_id AND l.owner_id=link.owner_id
         AND l.marketplace_state=$3 RETURNING l.id,l.owner_id,l.marketplace_state
       )
       INSERT INTO rumo_marketplace_card_history(listing_id,card_id,owner_id,actor_id,event_type,from_state,to_state)
       SELECT changed.id,$1,changed.owner_id,$2,'state_transition',$3,changed.marketplace_state FROM changed
       RETURNING id`,
      [cardId, ownerId, expectedState, nextState],
    );
    if (!changed) throw new HttpException("O estado do anúncio mudou. Atualize o cartão antes de continuar.", 409);
    this.host.boardChanged(boardId, "marketplace-card-state");
    return this.get(cardId, ownerId);
  }

  async history(cardId: string, ownerId: string) {
    await this.board(cardId,ownerId);
    return this.db.query(
      `SELECT h.id,h.event_type,h.from_state,h.to_state,h.amount_cents,h.message,h.changes,h.created_at
       FROM rumo_marketplace_card_history h
       JOIN rumo_marketplace_card_links link ON link.listing_id=h.listing_id AND link.card_id=h.card_id AND link.owner_id=h.owner_id
       WHERE h.card_id=$1 AND h.owner_id=$2 ORDER BY h.created_at DESC,h.id DESC LIMIT 100`,
      [cardId,ownerId],
    );
  }

  async addNegotiation(cardId: string, ownerId: string, input: unknown) {
    const boardId=await this.board(cardId,ownerId,true);
    if(!input||typeof input!=="object"||Array.isArray(input))throw new HttpException("Registro de negociação inválido.",400);
    const body=input as Record<string,unknown>;
    if(Object.keys(body).some(key=>!['kind','amount_cents','message'].includes(key))||!['offer','negotiation_note'].includes(String(body.kind)))
      throw new HttpException("Informe uma proposta ou uma anotação de negociação.",400);
    const message=body.message===undefined?"":body.message;
    if(typeof message!=="string"||message.includes("\0")||message.length>4000)throw new HttpException("A anotação excede 4.000 caracteres.",400);
    const amount=body.amount_cents;
    if(body.kind==='offer'&&(!Number.isSafeInteger(amount)||Number(amount)<0)||amount!==undefined&&(!Number.isSafeInteger(amount)||Number(amount)<0))
      throw new HttpException("Valor da proposta inválido.",400);
    if(body.kind==='negotiation_note'&&!message.trim())throw new HttpException("Escreva uma anotação de negociação.",400);
    const current=await this.get(cardId,ownerId);
    if(!current.listing)throw new HttpException("Vincule um anúncio antes de registrar uma negociação.",409);
    const row=await this.db.one(
      `INSERT INTO rumo_marketplace_card_history(listing_id,card_id,owner_id,actor_id,event_type,amount_cents,message)
       VALUES($1,$2,$3,$3,$4,$5,$6) RETURNING id,event_type,amount_cents,message,created_at`,
      [current.listing.id,cardId,ownerId,body.kind,amount??null,message],
    );
    this.host.boardChanged(boardId,"marketplace-card-negotiation");
    return row;
  }

  async unlink(cardId: string, ownerId: string) {
    const boardId = await this.board(cardId, ownerId, true);
    await this.db.query("DELETE FROM rumo_marketplace_card_links WHERE card_id=$1 AND owner_id=$2", [cardId, ownerId]);
    this.host.boardChanged(boardId, "marketplace-card-unlinked");
    return { card_id: cardId, listing: null };
  }
}

@Controller("marketplace-cards")
export class RumoMarketplaceCardsController {
  constructor(
    @Inject(RumoMarketplaceCardsService) private readonly service: RumoMarketplaceCardsService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}

  private async owner(req: Request) {
    const token = String(req.headers.authorization || "").replace(/^Bearer /, "");
    return (await this.access.authenticate(token)).id;
  }

  @Get("listings") async listings(@Req() req: Request) { return this.service.listings(await this.owner(req)); }
  @Get("products") async products(@Req() req: Request) { return this.service.products(await this.owner(req)); }
  @Get("products/:productId/images") async productImages(@Req() req:Request,@Param("productId") product:string){return this.service.productImages(product,await this.owner(req));}
  @Post("listings") async createLocalListing(@Req() req:Request,@Body() body:Record<string,unknown>) {
    if(Object.keys(body).some(key=>!['card_id','product_id'].includes(key))||!uuid(body.card_id))throw new HttpException("Informe o cartão e o produto local.",400);
    return this.service.createLocalListing(body.card_id,await this.owner(req),body.product_id);
  }
}

@Controller("cards/:cardId/marketplace")
export class RumoMarketplaceCardController {
  constructor(
    @Inject(RumoMarketplaceCardsService) private readonly service: RumoMarketplaceCardsService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}

  private async owner(req: Request) {
    const token = String(req.headers.authorization || "").replace(/^Bearer /, "");
    return (await this.access.authenticate(token)).id;
  }

  @Get() async get(@Req() req: Request, @Param("cardId") card: string) { return this.service.get(card, await this.owner(req)); }
  @Put() async link(@Req() req: Request, @Param("cardId") card: string, @Body() body: Record<string, unknown>) {
    if (Object.keys(body).length !== 1 || !Object.hasOwn(body, "listing_id")) throw new HttpException("Informe somente o anúncio a vincular.", 400);
    return this.service.link(card, await this.owner(req), body.listing_id);
  }
  @Patch() async transition(@Req() req: Request, @Param("cardId") card: string, @Body() body: Record<string, unknown>) {
    if (Object.keys(body).length !== 2 || !Object.hasOwn(body, "expected_state") || !Object.hasOwn(body, "next_state"))
      throw new HttpException("Informe somente o estado atual e o próximo estado.", 400);
    return this.service.transition(card, await this.owner(req), body.expected_state, body.next_state);
  }
  @Patch("details") async updateDetails(@Req() req:Request,@Param("cardId") card:string,@Body() body:unknown){return this.service.updateListing(card,await this.owner(req),body);}
  @Get("history") async history(@Req() req:Request,@Param("cardId") card:string){return this.service.history(card,await this.owner(req));}
  @Post("negotiations") async addNegotiation(@Req() req:Request,@Param("cardId") card:string,@Body() body:unknown){return this.service.addNegotiation(card,await this.owner(req),body);}
  @Delete() async unlink(@Req() req: Request, @Param("cardId") card: string) { return this.service.unlink(card, await this.owner(req)); }
}
