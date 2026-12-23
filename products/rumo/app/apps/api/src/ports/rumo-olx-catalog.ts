import type { Payload, ListingSnapshot } from '../domain/rumo-olx-catalog';
export type SaleImage = { file_name: string; mime_type: string; data: Buffer; sha256: string; size_bytes: number };
export type DecodeImage = (data: unknown, mime: unknown, name: unknown, allowed: readonly string[]) => SaleImage;
export interface CatalogStore {
  products(owner: string): Promise<Payload[]>;
  listings(owner: string): Promise<Payload[]>;
  externalListing(owner: string, id: string): Promise<Payload | null>;
  link(owner: string, listingId: string, externalId: string, externalUrl: string): Promise<Payload | null>;
  settings(owner: string): Promise<{ sync_interval_minutes: number } | null>;
  saveSettings(owner: string, value: number): Promise<Payload | null>;
  aiImages(owner: string, id: string): Promise<{ file_name: string; mime_type: string; data: Buffer }[]>;
  facts(owner: string, id: string): Promise<Payload | null>;
  product(owner: string, productId: string): Promise<Payload | null>;
  observations(owner: string, productId: string): Promise<Payload[]>;
  summary(
    owner: string,
    productId: string,
  ): Promise<
    {
      region: string | null;
      count: string;
      minimum: number | null;
      median: number | null;
      maximum: number | null;
      oldest: string | null;
    }[]
  >;
  addObservation(
    owner: string,
    productId: string,
    externalId: string,
    sourceUrl: string,
    title: string,
    priceCents: number,
    b: Payload,
  ): Promise<Payload | null>;
  deleteObservation(owner: string, observationId: string): Promise<Payload | null>;
  overview(owner: string): Promise<{
    products: string;
    drafts: string;
    published: string;
    sold: string;
    conversations: string;
    unread: string;
    operations_pending: string;
    operations_failed: string;
    last_sync: string | null;
  } | null>;
  images(owner: string, productId: string): Promise<Payload[]>;
  image(owner: string, id: string): Promise<{ id: string; file_name: string; mime_type: string; data: Buffer } | null>;
  deleteImage(owner: string, id: string): Promise<Payload | null>;
  createProduct(owner: string, b: Payload): Promise<Payload | null>;
  updateProduct(owner: string, id: string, b: Payload): Promise<Payload | null>;
  createListing(owner: string, b: Payload): Promise<Payload | null>;
  updateListing(owner: string, id: string, b: Payload): Promise<Payload | null>;
  readiness(owner: string, id: string): Promise<ListingSnapshot | null>;
  addImage(owner: string, productId: string, file: SaleImage): Promise<Payload>;
}
