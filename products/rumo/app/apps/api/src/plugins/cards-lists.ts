import type { CardsHostTransaction } from "./cards-host.contract";

export type CardsListHost = {
  transaction<T>(operation: (client: CardsHostTransaction) => Promise<T>): Promise<T>;
  positionIndex(value: unknown, length: number): number;
};

export async function createListWithCardsPlugin(
  host: CardsListHost,
  input: { boardId: string; title: string; parentId: string | null; requestedPosition: unknown },
) {
  return host.transaction(async client => {
    await client.query("SELECT id FROM boards WHERE id=$1 FOR UPDATE", [input.boardId]);
    const order = (await client.query<{id:string}>(
      "SELECT id FROM lists WHERE board_id=$1 AND parent_list_id IS NOT DISTINCT FROM $2 AND archived_at IS NULL ORDER BY position,created_at",
      [input.boardId, input.parentId],
    )).rows.map(row => row.id);
    const position = input.requestedPosition === undefined ? order.length : host.positionIndex(input.requestedPosition, order.length);
    const list = (await client.query<{id:string}>(
      "INSERT INTO lists(board_id,title,position,parent_list_id) VALUES($1,$2,$3,$4) RETURNING *",
      [input.boardId, input.title, position, input.parentId],
    )).rows[0];
    order.splice(position, 0, list.id);
    for (let index = 0; index < order.length; index++) {
      await client.query("UPDATE lists SET position=$2 WHERE id=$1", [order[index], index]);
    }
    return list;
  });
}

export async function updateListWithCardsPlugin(
  host: CardsListHost,
  input: {
    boardId: string;
    id: string;
    title: string | null;
    parentRequested: boolean;
    parentId: string | null | undefined;
    colorRequested: boolean;
    color: string | null;
    collapsed: boolean | null;
    requestedPosition: unknown;
  },
) {
  return host.transaction(async client => {
    await client.query("SELECT id FROM boards WHERE id=$1 FOR UPDATE", [input.boardId]);
    if (input.requestedPosition !== undefined || input.parentRequested) {
      const current = (await client.query<{parent_list_id:string|null}>("SELECT parent_list_id FROM lists WHERE id=$1", [input.id])).rows[0];
      const nextParent = input.parentRequested ? input.parentId : current.parent_list_id;
      const order = (await client.query<{id:string}>(
        "SELECT id FROM lists WHERE board_id=$1 AND parent_list_id IS NOT DISTINCT FROM $2 AND archived_at IS NULL AND id<>$3 ORDER BY position,created_at",
        [input.boardId, nextParent, input.id],
      )).rows.map(row => row.id);
      const position = input.requestedPosition === undefined ? order.length : host.positionIndex(input.requestedPosition, order.length);
      order.splice(position, 0, input.id);
      for (let index = 0; index < order.length; index++) {
        await client.query("UPDATE lists SET position=$2 WHERE id=$1", [order[index], index]);
      }
    }
    return (await client.query(
      "UPDATE lists SET title=COALESCE($2,title),parent_list_id=CASE WHEN $3::boolean THEN $4::uuid ELSE parent_list_id END,color=CASE WHEN $5::boolean THEN $6::varchar ELSE color END,collapsed=COALESCE($7,collapsed) WHERE id=$1 RETURNING *",
      [input.id, input.title, input.parentRequested, input.parentId, input.colorRequested, input.color, input.collapsed],
    )).rows[0];
  });
}
