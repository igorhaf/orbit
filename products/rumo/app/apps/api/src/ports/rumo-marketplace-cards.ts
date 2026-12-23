import type { ListingSummary, Negotiation } from '../domain/rumo-marketplace-cards';
export interface MarketplaceBoards {
  resolveCardBoard(cardId: string, actorId: string): Promise<string>;
  resolveCardType(cardId: string, actorId: string): Promise<string | null>;
  boardPermission(boardId: string, actorId: string, permission: 'boards.read' | 'boards.write'): Promise<boolean>;
  boardChanged(boardId: string, event: string): void;
  record(actorId: string, boardId: string, cardId: string, event: string, message: string): Promise<void>;
}
type Row = Record<string, unknown>;
export interface MarketplaceStore {
  listings(owner: string): Promise<ListingSummary[]>;
  products(
    owner: string,
  ): Promise<{ id: string; name: string; condition: string | null; asking_price_cents: number | null }[]>;
  create(card: string, owner: string, product: string): Promise<void>;
  get(card: string, owner: string): Promise<ListingSummary | null>;
  productImages(
    product: string,
    owner: string,
  ): Promise<{ id: string; file_name: string; mime_type: string; size_bytes: number; created_at: Date }[]>;
  edit(card: string, owner: string, listing: string, patch: Record<string, unknown>): Promise<void>;
  owns(listing: string, owner: string): Promise<boolean>;
  link(card: string, listing: string, owner: string): Promise<boolean>;
  transition(card: string, owner: string, expected: string, next: string, listing: string): Promise<boolean>;
  history(card: string, owner: string): Promise<Row[]>;
  negotiate(card: string, owner: string, listing: string, input: Negotiation): Promise<Row | null>;
  unlink(card: string, owner: string): Promise<void>;
}
