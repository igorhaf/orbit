/** Common notification payload accepted by Orbit plugin runtimes. Product-only
 * fields belong in an explicit child contract and must not be silently dropped. */
export type PluginNotificationInput = {
  kind: string;
  title: string;
  body?: string;
  boardId?: string | null;
  cardId?: string | null;
  targetUrl?: string | null;
};
