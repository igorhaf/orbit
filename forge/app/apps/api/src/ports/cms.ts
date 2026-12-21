export type EntryInput = {
  kind?: unknown;
  title?: unknown;
  slug?: unknown;
  excerpt?: unknown;
  content?: unknown;
  status?: unknown;
  featuredMediaId?: unknown;
  termIds?: unknown;
  scheduledAt?: unknown;
  templateSlug?: unknown;
};
export type CmsFailure = (message: string, status?: number) => never;
export type EntryData = {
  kind: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  status: string;
  media: string | null;
  scheduledAt: Date | null;
  templateSlug: string;
  termIds?: string[];
};
export type EntryRow = Record<string, unknown> & { id: string; revision: number; published_at: Date | null };
type Row = Record<string, unknown>;
export interface CmsStore {
  list(kind?: string): Promise<Row[]>;
  get(id: string): Promise<Row | null>;
  hasTemplate(slug: string): Promise<boolean>;
  save(actor: string, entry: EntryData, id?: string): Promise<EntryRow | null>;
  archive(id: string): Promise<boolean>;
  published(slug: string): Promise<Row | null>;
  revisions(id: string): Promise<Row[]>;
  media(actor: string, name: string, source: string, mime: string, alt: string): Promise<Row | null>;
  listMedia(): Promise<Row[]>;
  taxonomy(name: string, slug: string, type: string): Promise<Row | null>;
  listTaxonomy(): Promise<Row[]>;
  menu(name: string, location: string): Promise<Row | null>;
  listMenus(): Promise<Row[]>;
  publicMenu(location: string): Promise<{ items: unknown[] } | null>;
  menuItem(menu: string, label: string, url: string, position: number): Promise<Row | null>;
  templates(): Promise<Row[]>;
  saveTemplate(name: string, slug: string, layout: string): Promise<Row | null>;
}
