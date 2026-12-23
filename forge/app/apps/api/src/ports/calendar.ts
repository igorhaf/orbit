import type { CalendarSourceProvider } from '../calendar/types';
import type { sourcePatch } from '../domain/calendar';
export interface CalendarProviders {
  all(): CalendarSourceProvider[];
  get(id: string): CalendarSourceProvider;
}
export interface CalendarAccess {
  member(board: string, owner: string): Promise<unknown>;
  cardBoard(card: string, owner: string): Promise<unknown>;
}
export type SourceRef = { id: string; provider_id: string };
export type LinkTarget = { cardId: string } | { listId: string; title: boolean; description: boolean };
export interface CalendarStore {
  sources(owner: string): Promise<Record<string, unknown>[]>;
  updateSource(owner: string, id: string, patch: ReturnType<typeof sourcePatch>): Promise<void>;
  source(owner: string, id: string): Promise<{ provider_id: string } | null>;
  itemProvider(owner: string, id: string): Promise<{ provider_id: string } | null>;
  selected(owner: string, requested: string[]): Promise<SourceRef[]>;
  availabilitySources(owner: string, ids: string[]): Promise<SourceRef[]>;
  link(owner: string, id: string, target: LinkTarget | null): Promise<string | null>;
}
