import {
  MarketplaceError,
  uuid,
  validateListingEdit,
  transitionTarget,
  assertTransition,
  negotiation,
} from '../domain/rumo-marketplace-cards';
import type { MarketplaceBoards, MarketplaceStore } from '../ports/rumo-marketplace-cards';
export class MarketplaceCards {
  constructor(
    private readonly store: MarketplaceStore,
    private readonly host: MarketplaceBoards,
  ) {}
  private async board(cardId: string, ownerId: string, write = false) {
    if (!uuid(cardId)) throw new MarketplaceError('Cartão inválido.', 400);
    const boardId = await this.host.resolveCardBoard(cardId, ownerId);
    if ((await this.host.resolveCardType(cardId, ownerId)) !== 'rumo-marketplace-listing')
      throw new MarketplaceError('Cartão de anúncio não encontrado.', 404);
    const permission = write ? 'boards.write' : 'boards.read';
    if (!(await this.host.boardPermission(boardId, ownerId, permission)))
      throw new MarketplaceError('Você não tem acesso a este cartão.', 404);
    return boardId;
  }

  listings(owner: string) {
    return this.store.listings(owner);
  }
  products(owner: string) {
    return this.store.products(owner);
  }
  async createLocalListing(cardId: string, ownerId: string, productId: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    if (!uuid(productId)) throw new MarketplaceError('Produto inválido.', 400);

    await this.store.create(cardId, ownerId, productId);
    this.host.boardChanged(boardId, 'marketplace-card-created');
    return this.get(cardId, ownerId);
  }
  async get(cardId: string, ownerId: string) {
    const boardId = await this.board(cardId, ownerId);
    const listing = await this.store.get(cardId, ownerId);
    return { card_id: cardId, board_id: boardId, listing: listing || null };
  }

  async productImages(productId: string, ownerId: string) {
    if (!uuid(productId)) throw new MarketplaceError('Produto inválido.', 400);
    return this.store.productImages(productId, ownerId);
  }
  async updateListing(cardId: string, ownerId: string, input: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    const patch = validateListingEdit(input);
    const current = await this.get(cardId, ownerId);
    if (!current.listing) throw new MarketplaceError('Vincule um anúncio antes de editá-lo.', 409);
    await this.store.edit(cardId, ownerId, current.listing.id, patch);
    this.host.boardChanged(boardId, 'marketplace-card-updated');
    await this.host.record(ownerId, boardId, cardId, 'card_updated', 'atualizou os dados de um anúncio');
    return this.get(cardId, ownerId);
  }

  async link(cardId: string, ownerId: string, listingId: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    if (!uuid(listingId)) throw new MarketplaceError('Anúncio inválido.', 400);
    const owned = await this.store.owns(listingId, ownerId);
    if (!owned) throw new MarketplaceError('Anúncio não encontrado.', 404);
    const saved = await this.store.link(cardId, listingId, ownerId);
    if (!saved) throw new MarketplaceError('O cartão já pertence a outro usuário.', 409);
    this.host.boardChanged(boardId, 'marketplace-card-linked');
    return this.get(cardId, ownerId);
  }

  async transition(cardId: string, ownerId: string, expected: unknown, next: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    const { expectedState, nextState } = transitionTarget(expected, next);
    const current = await this.get(cardId, ownerId);
    if (!current.listing) throw new MarketplaceError('Vincule um anúncio antes de alterar seu fluxo.', 409);
    if (current.listing.marketplace_state !== expectedState)
      throw new MarketplaceError('O estado do anúncio mudou. Atualize o cartão antes de continuar.', 409);
    assertTransition(expectedState, nextState);
    const changed = await this.store.transition(cardId, ownerId, expectedState, nextState, current.listing.id);
    if (!changed) throw new MarketplaceError('O estado do anúncio mudou. Atualize o cartão antes de continuar.', 409);
    this.host.boardChanged(boardId, 'marketplace-card-state');
    return this.get(cardId, ownerId);
  }

  async history(cardId: string, ownerId: string) {
    await this.board(cardId, ownerId);
    return this.store.history(cardId, ownerId);
  }
  async addNegotiation(cardId: string, ownerId: string, input: unknown) {
    const boardId = await this.board(cardId, ownerId, true);
    const note = negotiation(input);
    const current = await this.get(cardId, ownerId);
    if (!current.listing) throw new MarketplaceError('Vincule um anúncio antes de registrar uma negociação.', 409);
    const row = await this.store.negotiate(cardId, ownerId, current.listing.id, note);
    if (!row) throw new MarketplaceError('O anúncio mudou. Atualize o cartão.', 409);
    this.host.boardChanged(boardId, 'marketplace-card-negotiation');
    return row;
  }

  async unlink(cardId: string, ownerId: string) {
    const boardId = await this.board(cardId, ownerId, true);
    await this.store.unlink(cardId, ownerId);
    this.host.boardChanged(boardId, 'marketplace-card-unlinked');
    return { card_id: cardId, listing: null };
  }
}
