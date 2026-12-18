export type CardsHistoryHost = {
  query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]): Promise<T[]>;
};

/** Read the immutable, monotonic Core revision ledger after host authorization. */
export function getCardRevisionsWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsHistoryHost,
  cardId: string,
): Promise<T[]> {
  return host.query<T>('SELECT card_id,revision,snapshot,content_hash,created_at FROM card_revisions WHERE card_id=$1 ORDER BY revision DESC LIMIT 100',[cardId]);
}
