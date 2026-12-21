import type { MailAddress, MailProvider } from '../mail/types';
export type MailResource = {
  externalId: string;
  externalParentId: string | null;
  resourceType: string;
  subject: string;
  preview: string;
  sender?: MailAddress;
  receivedAt?: string;
  url?: string;
};
export type MailBinding = { ownerId: string; providerId: string; connectionId: string; resource: MailResource };
export type MailFailure = (message: string, status: number) => never;
export interface MailHost {
  fail: MailFailure;
  cardBoard(card: string, actor: string): Promise<unknown>;
  member(board: string, actor: string): Promise<unknown>;
  googleConnections(owner: string): Promise<{ id: string }[]>;
}
export interface MailProviders {
  list(): { id: string; name: string }[];
  get(id: string): MailProvider;
}
export interface MailStore {
  connections(owner: string, aliases: string[]): Promise<{ id: string }[]>;
  auditDelivery(owner: string, succeeded: boolean): Promise<void>;
  activeList(list: string): Promise<{ board_id: string } | null>;
  link(binding: MailBinding, card: string): Promise<Record<string, unknown> | null>;
  createCard(binding: MailBinding, list: string): Promise<{ cardId: string; created: boolean }>;
}
