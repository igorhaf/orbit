export class ChatError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export const uuid = (v: unknown): string => {
  if (typeof v !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v))
    throw new ChatError('Identificador inválido.', 400);
  return v;
};
export function draftText(body: unknown) {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).some((k) => k !== 'body') ||
    typeof (body as { body?: unknown }).body !== 'string'
  )
    throw new ChatError('Mensagem inválida.', 400);
  const text = (body as { body: string }).body.trim();
  if (!text || text.length > 10000) throw new ChatError('Mensagem inválida.', 400);
  return text;
}
export function confirmedStatus(input: unknown) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !['confirmed', 'outcome'].includes(key))
  )
    throw new ChatError('Confirmação inválida.', 400);
  const body = input as Record<string, unknown>;
  if (body.confirmed !== true || (body.outcome !== 'sent' && body.outcome !== 'not_sent'))
    throw new ChatError('Confirme o resultado que você verificou na OLX.', 400);
  return body.outcome === 'sent' ? 'sent' : 'failed';
}
export function incomingEvent(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ChatError('Evento inválido.', 400);
  const value = body as Record<string, unknown>;
  if (
    typeof value.chatId !== 'string' ||
    !value.chatId.trim() ||
    value.chatId.length > 256 ||
    typeof value.messageId !== 'string' ||
    !value.messageId.trim() ||
    value.messageId.length > 256 ||
    typeof value.message !== 'string' ||
    !value.message.trim() ||
    value.message.length > 10000 ||
    typeof value.listId !== 'string' ||
    !/^\d{1,32}$/.test(value.listId) ||
    value.origin !== 'buyer' ||
    value.senderType !== 'account' ||
    typeof value.messageTimestamp !== 'string' ||
    !Number.isFinite(Date.parse(value.messageTimestamp))
  )
    throw new ChatError('Evento de chat OLX inválido.', 400);
  const counterpart = typeof value.name === 'string' ? value.name.trim().slice(0, 160) || null : null;
  const externalAt = new Date(value.messageTimestamp).toISOString();
  return {
    counterpart,
    externalAt,
    listId: value.listId,
    chatId: value.chatId.trim(),
    messageId: value.messageId.trim(),
    message: value.message.trim(),
  };
}
export type IncomingEvent = ReturnType<typeof incomingEvent>;
