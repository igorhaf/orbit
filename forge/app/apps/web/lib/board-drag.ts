import { closestCorners, pointerWithin, rectIntersection, type CollisionDetection } from '@dnd-kit/core';

export const boardCollisionDetection: CollisionDetection = (args) => {
  const sidebarTargets = args.droppableContainers.filter(container => ['inbox', 'collection'].includes(container.data.current?.type));
  if (args.active.data.current?.type === 'card') {
    const detectSidebar = args.pointerCoordinates ? pointerWithin : rectIntersection;
    const sidebarCollisions = detectSidebar({ ...args, droppableContainers: sidebarTargets });
    if (sidebarCollisions.length) return sidebarCollisions;
  }
  return closestCorners({
    ...args,
    droppableContainers: args.droppableContainers.filter(container => !['inbox', 'collection'].includes(container.data.current?.type)),
  });
};

type FavoriteDragId = string | number;
type FavoriteDragStart = { active: { id: FavoriteDragId } };
type FavoriteDragMove = {
  active: { id: FavoriteDragId };
  over: { id: FavoriteDragId } | null;
};

export function createFavoriteBoardDragAccessibility(
  labelForId: (id: string) => string,
) {
  const label = (id: FavoriteDragId) => labelForId(String(id)) || "quadro";
  const boardLabel = (id: FavoriteDragId) => `quadro ${label(id)}`;
  return {
    screenReaderInstructions: {
      draggable:
        "Para reordenar os favoritos, pressione Espaço. Use as setas para escolher a posição; pressione Espaço para soltar ou Escape para cancelar.",
    },
    announcements: {
      onDragStart: ({ active }: FavoriteDragStart) =>
        `Movendo ${boardLabel(active.id)}. Use as setas para escolher a posição.`,
      onDragOver: ({ active, over }: FavoriteDragMove) =>
        over
          ? `${boardLabel(active.id)} sobre ${boardLabel(over.id)}.`
          : undefined,
      onDragEnd: ({ active, over }: FavoriteDragMove) =>
        !over || active.id === over.id
          ? `${boardLabel(active.id)} permaneceu na posição anterior.`
          : `${boardLabel(active.id)} solto. Salvando a ordem dos favoritos.`,
      onDragCancel: ({ active }: FavoriteDragStart) =>
        `Reordenação de ${boardLabel(active.id)} cancelada.`,
    },
  };
}

type BoardDragData = {
  id: FavoriteDragId;
  data: { current?: Record<string, unknown> };
};
type BoardDragStart = { active: BoardDragData };
type BoardDragMove = { active: BoardDragData; over: BoardDragData | null };

function boardDragItemLabel(data: Record<string, unknown> | undefined) {
  if (data?.type === "inbox") return "Inbox";
  if (data?.type === "collection") return "coleção selecionada";
  const card = data?.card as { title?: unknown } | undefined;
  const list = data?.list as { title?: unknown } | undefined;
  if (typeof card?.title === "string" && card.title) return `cartão ${card.title}`;
  if (typeof list?.title === "string" && list.title) return `lista ${list.title}`;
  return "item";
}

export const boardDragAccessibility = {
  screenReaderInstructions: {
    draggable:
      "Para mover, pressione Espaço. Use as setas para escolher a posição, Espaço para soltar ou Escape para cancelar.",
  },
  announcements: {
    onDragStart: ({ active }: BoardDragStart) =>
      `Movendo ${boardDragItemLabel(active.data.current)}. Use as setas para escolher a posição.`,
    onDragOver: ({ active, over }: BoardDragMove) =>
      over
        ? `${boardDragItemLabel(active.data.current)} sobre ${boardDragItemLabel(over.data.current)}.`
        : undefined,
    onDragEnd: ({ active, over }: BoardDragMove) =>
      !over || active.id === over.id
        ? `${boardDragItemLabel(active.data.current)} não foi movido.`
        : `${boardDragItemLabel(active.data.current)} solto sobre ${boardDragItemLabel(over.data.current)}. A alteração está sendo salva.`,
    onDragCancel: ({ active }: BoardDragStart) =>
      `Movimentação de ${boardDragItemLabel(active.data.current)} cancelada.`,
  },
};
