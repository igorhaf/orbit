import type { CardsHostTransaction } from "./cards-host.contract";

export type CardsCreateKind = { kind: string; targetBoardId: string | null; linkUrl: string | null };
export type CardsCreatedRow = { id: string; title: string; card_revision?: number };
export type CardsCreateHost = {
  assertTextSafe(text: string): void;
  resolveListBoard(listId: string, userId: string): Promise<string>;
  classifyTitle(title: string, userId: string): Promise<CardsCreateKind>;
  dueDateFromTitle(title: string): Date | null;
  positionIndex(value: unknown, length: number): number;
  transaction<T>(operation: (client: CardsHostTransaction) => Promise<T>): Promise<T>;
  applyDefaultLabels(client: CardsHostTransaction, boardId: string, cardIds: string[]): Promise<void>;
  afterCreated(boardId: string, userId: string, titles: string[], cards: CardsCreatedRow[], enqueueAutorun: boolean): Promise<void>;
};

/** Generic card insertion and ordering live in the Cards plugin; the host only adapts DB, access, classification and optional contributions. */
export async function createCards(
  host: CardsCreateHost,
  listId: string,
  userId: string,
  titles: string[],
  requestedPosition: unknown,
  cardTypeId?: string,
  options: { initialDescription?: string; enqueueAutorun?: boolean } = {},
) {
  for (const title of titles) host.assertTextSafe(title);
  const boardId = await host.resolveListBoard(listId, userId);
  const kinds = await Promise.all(titles.map(title => host.classifyTitle(title, userId)));
  const cards = await host.transaction(async client => {
    await client.query("SELECT id FROM lists WHERE id=$1 FOR UPDATE", [listId]);
    const order = (await client.query<{id:string}>("SELECT id FROM cards WHERE list_id=$1 AND archived_at IS NULL ORDER BY position,created_at", [listId])).rows.map(row => row.id);
    const index = requestedPosition === undefined ? order.length :
      typeof requestedPosition === "number" && Number.isInteger(requestedPosition) && requestedPosition >= 0
        ? Math.min(requestedPosition, order.length)
        : host.positionIndex(requestedPosition, order.length);
    const created: CardsCreatedRow[] = [];
    for (let titleIndex = 0; titleIndex < titles.length; titleIndex++) {
      const title = titles[titleIndex], kind = kinds[titleIndex];
      const dueDate = kind.kind === "normal" ? host.dueDateFromTitle(title) : null;
      const description = titleIndex === 0 && options.initialDescription !== undefined ? options.initialDescription : title;
      const card = (await client.query<CardsCreatedRow>("INSERT INTO cards(list_id,title,description,position,due_date,kind,target_board_id,link_url) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *",
        [listId, title, description, order.length + created.length, dueDate, kind.kind, kind.targetBoardId, kind.linkUrl])).rows[0];
      if (cardTypeId && kind.kind === "normal") await client.query("INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,$2) ON CONFLICT(card_id) DO UPDATE SET card_type_id=EXCLUDED.card_type_id", [card.id, cardTypeId]);
      created.push(card);
    }
    order.splice(index, 0, ...created.map(card => card.id));
    for (let position = 0; position < order.length; position++) await client.query("UPDATE cards SET position=$2 WHERE id=$1", [order[position], position]);
    await host.applyDefaultLabels(client, boardId, created.map(card => card.id));
    return created;
  });
  await host.afterCreated(boardId, userId, titles, cards, options.enqueueAutorun !== false);
  return cards;
}
