import { api, send } from './api-client';
import type { Board } from './api-contract';
import { remember } from './history';

export async function loadBoardDirectory(includeClosed = true) {
  const [boards, closedBoards] = await Promise.all([
    api<Board[]>('/boards'),
    includeClosed ? api<Board[]>('/boards?status=closed') : [],
  ]);
  return { boards, closedBoards };
}

export async function toggleBoardFavorite(board: Board) {
  await send(`/boards/${board.id}`, 'PATCH', { starred: !board.starred });
  remember({
    label: board.starred ? 'remover favorito' : 'favoritar quadro',
    undo: [{ path: `/boards/${board.id}`, method: 'PATCH', body: { starred: board.starred } }],
    redo: [{ path: `/boards/${board.id}`, method: 'PATCH', body: { starred: !board.starred } }],
  });
}

export async function reorderBoardFavorites(boards: Board[], index: number, direction: -1 | 1) {
  const favorites = boards.filter(board => board.starred && !board.is_inbox && !board.is_collection);
  const target = index + direction;
  if (target < 0 || target >= favorites.length) return false;
  const previous = favorites.map(board => board.id);
  const reordered = [...previous];
  [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
  await send('/favorites/reorder', 'PATCH', { ids: reordered });
  remember({
    label: 'reordenar favoritos',
    undo: [{ path: '/favorites/reorder', method: 'PATCH', body: { ids: previous } }],
    redo: [{ path: '/favorites/reorder', method: 'PATCH', body: { ids: reordered } }],
  });
  return true;
}

export function selectBoardDirectory(boards: Board[], query: string) {
  const visibleBoards = boards.filter(board => !board.is_inbox && !board.is_collection);
  const filtered = visibleBoards.filter(board => board.title.toLowerCase().includes(query.toLowerCase()));
  const favorites = filtered.filter(board => board.starred);
  const recent = filtered
    .filter(board => board.visited_at)
    .sort((a, b) => new Date(b.visited_at!).getTime() - new Date(a.visited_at!).getTime())
    .slice(0, 4);
  return { visibleBoards, filtered, favorites, recent };
}
