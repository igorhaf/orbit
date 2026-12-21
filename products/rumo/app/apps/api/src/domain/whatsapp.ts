export const PLUGIN_ID = 'meta-whatsapp-assistant';
export const WEBHOOK = '/public/integrations/meta/whatsapp/webhook';
export type Recipient = { phone: string; userId: string; listId: string };
export type Config = {
  appSecret: string;
  verifyToken: string;
  accessToken: string;
  phoneNumberId: string;
  apiVersion: string;
  templateName: string;
  templateLanguage: string;
  recipients: Recipient[];
};
export const emptyConfig: Config = {
  appSecret: '',
  verifyToken: '',
  accessToken: '',
  phoneNumberId: '',
  apiVersion: 'v27.0',
  templateName: '',
  templateLanguage: 'pt_BR',
  recipients: [],
};
export const e164 = (value: unknown): value is string => typeof value === 'string' && /^\+[1-9]\d{7,14}$/.test(value);
export const isConfigured = (c: Config) =>
  Boolean(c.appSecret && c.verifyToken && c.accessToken && c.phoneNumberId && c.templateName && c.recipients.length);

export function reminderDate(value: unknown, now: number) {
  if (typeof value !== 'string') return null;
  const date = Date.parse(value);
  return Number.isFinite(date) && date > now && date < now + 365 * 86400000 ? new Date(date).toISOString() : null;
}
export function canReplyDirectly(last: Date | undefined, now: number) {
  if (!last) return false;
  const elapsed = now - new Date(last).getTime();
  return elapsed >= 0 && elapsed < 24 * 3600000;
}
