import type { IncomingEvent } from '../domain/rumo-olx-chat';
type Row = Record<string, unknown>;
export type ReplyListing = {
  listing_id: string;
  product_name: string;
  title: string;
  description: string;
  price_cents: number | null;
};
export interface ChatStore {
  conversations(owner: string): Promise<Row[]>;
  assistantPendingContacts(owner: string): Promise<Row[]>;
  messages(owner: string, id: string): Promise<Row[]>;
  listing(owner: string, id: string): Promise<ReplyListing | null>;
  recent(owner: string, id: string): Promise<{ direction: string; body: string }[]>;
  draft(owner: string, id: string, text: string): Promise<Row | null>;
  claim(
    owner: string,
    conversation: string,
    message: string,
    external: string,
  ): Promise<{ chat_id: string; body: string } | null>;
  finish(
    owner: string,
    conversation: string,
    message: string,
    external: string,
    status: 'sent' | 'inconclusive',
  ): Promise<Row | null>;
  reconcile(owner: string, conversation: string, message: string, status: 'sent' | 'failed'): Promise<Row | null>;
  ingest(owner: string, event: IncomingEvent): Promise<'duplicate' | 'inserted' | 'unmatched'>;
  markRead(owner: string, id: string): Promise<Row | null>;
}
export interface ChatDelivery {
  nextId(): string;
  send(
    owner: string,
    input: { chatId: string; messageId: string; textMessage: string },
  ): Promise<{ state: 'sent' | 'inconclusive' }>;
}
