import type { CardLink, RecordIdentity, Model } from '../domain/record-cards';
export type TemplateCard = { id: string; url_token: string };
export interface RecordTransaction {
  lock(plugin: string, record: RecordIdentity): Promise<string>;
  link(record: string): Promise<CardLink | undefined>;
  create(
    record: string,
    owner: string,
    title: string,
    label: string,
    description?: string,
    environment?: string,
  ): Promise<CardLink>;
  primary(link: CardLink): Promise<string>;
  phases(board: string): Promise<{ phase_id: string; list_id: string }[]>;
  bind(board: string, phase: string, title: string, position: number, bind: boolean, list?: string): Promise<string>;
  move(card: string, list: string): Promise<void>;
  previous(board: string, key: string): Promise<(TemplateCard & { template_id: string }) | undefined>;
  instantiate(link: CardLink, model: Model, key: string, user: string, structured: boolean): Promise<TemplateCard>;
}
export interface RecordTransactions {
  transaction<T>(run: (tx: RecordTransaction) => Promise<T>): Promise<T>;
}
