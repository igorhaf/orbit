import type { normalizeEvent, normalizeLead } from '../domain/adope';
export type Entry = Record<string, unknown>;
export type EventData = ReturnType<typeof normalizeEvent>;
export type Lead = ReturnType<typeof normalizeLead>;
export interface Agenda {
  publicEvents(): Promise<Entry[]>;
  managementList(): Promise<Entry[]>;
  create(actor: string, event: EventData): Promise<Entry | null>;
  update(actor: string, id: string, event: EventData): Promise<Entry | null>;
  archive(actor: string, id: string): Promise<Entry | null>;
}
export interface Leads {
  submit(lead: Lead): Promise<Entry | null>;
  list(): Promise<Entry[]>;
  review(actor: string, id: string): Promise<boolean>;
}
export interface Publications {
  home(): Promise<Entry | null>;
  entries(kind: string | null): Promise<Entry[]>;
  entry(slug: string): Promise<Entry | null>;
  navigation(location: string): Promise<unknown>;
}
