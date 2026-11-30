export type CardMoveOperation = {
  path: '/cards/move';
  method: 'POST';
  body: { card_ids: string[]; list_id: string; position: number };
};

type MoveCard = { id: string; list_id: string; position: number };
type MoveList<Card extends MoveCard> = { id: string; cards: Card[] };

export type CardMovePlan<List extends MoveList<Card>, Card extends MoveCard> = {
  ids: string[];
  listId: string;
  position: number;
  nextLists: List[];
  undo: CardMoveOperation[];
  redo: CardMoveOperation[];
};

/** Builds one atomic move request and reversible operations from the current board snapshot. */
export function planCardMove<List extends MoveList<Card>, Card extends MoveCard>(
  lists: List[],
  activeCardId: string,
  selectedCardIds: string[],
  targetListId: string,
  targetCardId?: string,
): CardMovePlan<List, Card> | null {
  const movingIds = new Set(selectedCardIds.includes(activeCardId) && selectedCardIds.length > 1
    ? selectedCardIds
    : [activeCardId]);
  const boardCards = lists.flatMap(list => list.cards);
  const ids = boardCards.filter(card => movingIds.has(card.id)).map(card => card.id);
  const target = lists.find(list => list.id === targetListId);
  if (!ids.length || !target || (targetCardId && movingIds.has(targetCardId))) return null;

  const remainingTarget = target.cards.filter(card => !movingIds.has(card.id));
  const position = targetCardId
    ? remainingTarget.findIndex(card => card.id === targetCardId)
    : remainingTarget.length;
  if (position < 0) return null;

  const sourceGroups = new Map<string, { ids: string[]; position: number }>();
  for (const list of lists) {
    const selected = list.cards.filter(card => movingIds.has(card.id));
    if (!selected.length) continue;
    sourceGroups.set(list.id, {
      ids: selected.map(card => card.id),
      position: Math.min(...selected.map(card => list.cards.findIndex(cardInList => cardInList.id === card.id))),
    });
  }

  const nextLists = lists.map(list => ({
    ...list,
    cards: list.cards.filter(card => !movingIds.has(card.id)).map(card => ({ ...card })),
  })) as List[];
  const nextTarget = nextLists.find(list => list.id === targetListId)!;
  const movingCards = ids.map(id => boardCards.find(card => card.id === id)!)
    .map((card, offset) => ({ ...card, list_id: targetListId, position: position + offset })) as Card[];
  nextTarget.cards.splice(position, 0, ...movingCards);
  nextTarget.cards.forEach((card, index) => { card.position = index; });
  for (const list of nextLists) {
    if (list.id !== targetListId) list.cards.forEach((card, index) => { card.position = index; });
  }

  const operation = (cardIds: string[], listId: string, at: number): CardMoveOperation => ({
    path: '/cards/move',
    method: 'POST',
    body: { card_ids: cardIds, list_id: listId, position: at },
  });

  return {
    ids,
    listId: targetListId,
    position,
    nextLists,
    undo: [...sourceGroups].map(([listId, group]) => operation(group.ids, listId, group.position)),
    redo: [operation(ids, targetListId, position)],
  };
}
