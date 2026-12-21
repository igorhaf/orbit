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

export type PluginNotificationPublication={ pluginId:string;userId:string;kind:string;title:string;body:string;targetUrl:string|null;boardId:string|null;cardId:string|null };

/** Core notification publisher: independent of any specific product or card. */
export async function publishPluginNotification<T>(
  pluginId: string,
  userId: string,
  input: PluginNotificationInput,
  store: {
    notificationsEnabled(userId: string): Promise<boolean>;
    insert(params: PluginNotificationPublication): Promise<T>;
  },
): Promise<T | null> {
  if (!/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/.test(pluginId)) throw new Error('ID de plugin inválido.');
  const kind = input.kind.trim();
  const title = input.title.trim();
  const targetUrl = input.targetUrl?.trim() || null;
  if (!kind || kind.length > 32 || !title || title.length > 300 || (input.body?.length || 0) > 12_000) throw new Error('Notificação inválida.');
  if (targetUrl && (!targetUrl.startsWith('/') || targetUrl.startsWith('//'))) throw new Error('Destino de notificação inválido.');
  if (!await store.notificationsEnabled(userId)) return null;
  return store.insert({pluginId,userId,kind,title,body:input.body || '',targetUrl,boardId:input.boardId || null,cardId:input.cardId || null});
}
