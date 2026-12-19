import { api, send } from './api-client';
import type { AppNotification, Board, SearchResults, User } from './api-contract';

export const subscribeAccountSnapshot = (callback: () => void) => {
  window.addEventListener('account:changed', callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener('account:changed', callback);
    window.removeEventListener('storage', callback);
  };
};

export const getAccountSnapshot = () => typeof window === 'undefined' ? null : localStorage.getItem('orbit_user');
export const getServerAccountSnapshot = () => null;
export const parseAccountSnapshot = (snapshot: string | null): User | null => {
  try { return JSON.parse(snapshot || 'null'); } catch { return null; }
};

export const subscribeFavoriteIds = (callback: () => void) => {
  window.addEventListener('storage', callback);
  window.addEventListener('sidebar:favorite-order-changed', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('sidebar:favorite-order-changed', callback);
  };
};

export const getFavoriteIdsSnapshot = (): string => localStorage.getItem('orbit_sidebar_favorite_ids') || '';
export const getFavoriteIdsServerSnapshot = (): string => '';

export const loadShellNotifications = () => api<AppNotification[]>('/notifications');
export const markShellNotificationRead = (id: string) => send(`/notifications/${id}/read`, 'PATCH');
export const markAllShellNotificationsRead = () => send('/notifications/read-all', 'PATCH');
export const clearShellNotifications = () => send('/notifications', 'DELETE');

export function newUnreadShellNotifications(items: AppNotification[], knownIds: ReadonlySet<string>, initialized: boolean) {
  return initialized ? items.filter(item => !item.read_at && !knownIds.has(item.id)) : [];
}

export const searchShell = (query: string) => api<SearchResults>(`/search?q=${encodeURIComponent(query)}`);
export function visibleShellSearchResults(data: SearchResults): SearchResults {
  return { ...data, boards: data.boards.filter(board => !board.is_inbox && !board.is_collection) };
}
export function matchShellBoards(boards: Board[], query: string) {
  return boards.filter(board => !board.is_inbox && !board.is_collection && board.title.toLowerCase().includes(query.toLowerCase())).slice(0, 8);
}
