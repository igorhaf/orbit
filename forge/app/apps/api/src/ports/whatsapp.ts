export const META_WHATSAPP_OPERATIONS = Symbol('META_WHATSAPP_OPERATIONS');
export interface MetaWhatsAppOperations {
  createCard(listId: string, userId: string, title: string): Promise<{ id: string }>;
  updateCard(cardId: string, userId: string, patch: Record<string, unknown>): Promise<unknown>;
}

import type { Config } from '../domain/whatsapp';
export type InboxItem = {
  message_id: string;
  sender_phone: string;
  user_id: string;
  list_id: string;
  message_text: string;
};
export type Reminder = { id: string; recipient_phone: string; reminder_text: string };
export interface WhatsAppStore {
  configuration(): Promise<{ owner_id: string; encrypted_configuration: string } | null>;
  save(actor: string, sealed: string): Promise<boolean>;
  options(actor: string): Promise<{ id: string; title: string; board_id: string; board_title: string }[]>;
  list(id: string): Promise<{ board_id: string } | null>;
  enqueue(item: InboxItem, receivedAt: string): Promise<boolean>;
  expire(): Promise<unknown>;
  claim(): Promise<InboxItem | undefined>;
  fail(id: string): Promise<unknown>;
  history(phone: string, user: string): Promise<{ role: string; content: string }[]>;
  board(id: string): Promise<{ board_id: string } | null>;
  remind(item: InboxItem, card: string, title: string, date: string): Promise<unknown>;
  record(phone: string, user: string, text: string): Promise<unknown>;
  finish(id: string): Promise<unknown>;
  last(phone: string, user: string): Promise<{ created_at: Date } | null>;
  due(): Promise<Reminder[]>;
  sent(id: string, message: string | null): Promise<unknown>;
  failedReminder(id: string): Promise<unknown>;
}
export interface WhatsAppHost {
  enabled(): boolean;
  open(value: string): Partial<Config>;
  seal(config: Config): string;
  fail(message: string, status?: number): never;
  canAssist(actor: string): Promise<boolean>;
  canWrite(board: string, actor: string): Promise<boolean>;
  complete(prompt: string, user: string): Promise<string>;
  warn(): void;
  graph(config: Config, to: string, payload: Record<string, unknown>): Promise<{ messages?: Array<{ id?: string }> }>;
  verifyToken(token: string, expected: string): boolean;
  signed(body: Buffer, signature: string, key: string): boolean;
}
