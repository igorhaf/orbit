import type { MailMessage, MailThread } from '../mail/types';
import type { MailFailure, MailResource } from '../ports/mail';
export function mailRules(fail: MailFailure) {
  const id = (value: unknown, label = 'ID') => {
    if (typeof value !== 'string' || !/^[0-9a-f-]{36}$/i.test(value)) return fail(`${label} inválido.`, 400);
    return value;
  };
  const text = (value: unknown, label: string, max: number) => {
    if (typeof value !== 'string' || !value.trim() || value.length > max) return fail(`${label} inválido.`, 400);
    return value.trim();
  };

  return { id, text };
}
export function mailResource(value: MailThread | MailMessage): MailResource {
  const isThread = !('threadId' in value);
  const message = isThread ? value.messages?.at(-1) : value;
  return {
    externalId: value.id,
    externalParentId: isThread ? null : value.threadId,
    resourceType: isThread ? 'mail_thread' : 'mail_message',
    subject: value.subject,
    preview: value.preview || message?.preview || '',
    sender: isThread ? message?.from : value.from,
    receivedAt: isThread ? value.lastMessageAt : value.receivedAt,
    url: value.externalUrl || message?.externalUrl,
  };
}
