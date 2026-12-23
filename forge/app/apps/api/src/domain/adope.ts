export class InvalidInput extends Error {}
const fail = (message: string): never => {
  throw new InvalidInput(message);
};
export function publicKind(kind?: string) {
  if (kind && kind !== 'page' && kind !== 'post') fail('Tipo de conteúdo inválido.');
  return kind || null;
}
type EventStatus = 'draft' | 'published' | 'archived';
export type EventInput = {
  title?: unknown;
  category?: unknown;
  eventDate?: unknown;
  eventTime?: unknown;
  endDate?: unknown;
  endTime?: unknown;
  allDay?: unknown;
  place?: unknown;
  displayStatus?: unknown;
  description?: unknown;
  sourceUrl?: unknown;
  publicationStatus?: unknown;
  position?: unknown;
};

const textValue = (value: unknown, label: string, max: number, required = false) => {
  if (typeof value !== 'string') return required ? fail(`${label} inválido.`) : '';
  const result = value.trim();
  if ((required && !result) || result.length > max) fail(`${label} inválido.`);
  return result;
};
const validDate = (value: unknown, label: string, required = false) => {
  const result = textValue(value, label, 10, required);
  if (!result) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result)) return fail(`${label} inválida.`);
  const parsed = new Date(`${result}T00:00:00.000Z`);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== result) return fail(`${label} inválida.`);
  return result;
};
const validTime = (value: unknown, label: string) => {
  const result = textValue(value, label, 8);
  if (!result) return '';
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(result);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59 || Number(match[3] || 0) > 59)
    return fail(`${label} inválido.`);
  return `${match[1]}:${match[2]}:${match[3] || '00'}`;
};
export const eventId = (value: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(value)) return fail('ID do evento inválido.');
  return value;
};
const statusValue = (value: unknown): EventStatus => {
  if (value === 'draft' || value === 'published' || value === 'archived') return value;
  return fail('Estado de publicação inválido.');
};
const sourceUrl = (value: unknown) => {
  const result = textValue(value, 'Link de referência', 2000);
  if (!result) return '';
  try {
    const parsed = new URL(result);
    if (!['http:', 'https:'].includes(parsed.protocol)) return fail('Use um link HTTP ou HTTPS.');
  } catch {
    return fail('Link de referência inválido.');
  }
  return result;
};
export function normalizeEvent(input: EventInput) {
  const title = textValue(input.title, 'Título', 180, true);
  const category = textValue(input.category, 'Categoria', 80);
  const eventDate = validDate(input.eventDate, 'Data do evento', true);
  const allDay = input.allDay === true;
  const eventTime = allDay ? '' : validTime(input.eventTime, 'Horário do evento');
  const endDate = validDate(input.endDate, 'Data final');
  const endTime = allDay ? '' : validTime(input.endTime, 'Horário final');
  if (endDate && endDate < eventDate) return fail('A data final não pode ser anterior à data do evento.');
  if (endDate === eventDate && eventTime && endTime && endTime < eventTime)
    return fail('O horário final não pode ser anterior ao horário do evento.');
  const publicationStatus = statusValue(input.publicationStatus);
  const position = Number.isInteger(input.position) ? Number(input.position) : 0;
  if (position < 0 || position > 10000) return fail('Posição inválida.');
  return {
    title,
    category,
    eventDate,
    eventTime: eventTime || null,
    endDate: endDate || null,
    endTime: endTime || null,
    allDay,
    place: textValue(input.place, 'Local', 300),
    displayStatus: textValue(input.displayStatus, 'Informação de status', 100),
    description: textValue(input.description, 'Descrição', 5000),
    sourceUrl: sourceUrl(input.sourceUrl),
    publicationStatus,
    position,
  };
}

const clean = (value: unknown, label: string, max: number, required = false) => {
  if (typeof value !== 'string') return required ? fail(`${label} inválido.`) : '';
  const result = value.trim();
  if ((required && !result) || result.length > max) fail(`${label} inválido.`);
  return result;
};
export const leadId = (value: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(value)) fail('ID inválido.');
  return value;
};

export function normalizeLead(body: Record<string, unknown>) {
  const name = clean(body.name, 'Nome', 120, true);
  const email = clean(body.email, 'E-mail', 254, true).toLowerCase();
  const city = clean(body.city, 'Cidade', 100, true);
  const subject = clean(body.subject, 'Assunto', 40, true);
  const message = clean(body.message, 'Mensagem', 2000, true);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('E-mail inválido.');
  if (!['encontrar-doula', 'associacao', 'formacao', 'contato'].includes(subject)) fail('Assunto inválido.');
  if (body.consent !== true) fail('É necessário consentir com o registro do contato.');
  return { name, email, city, subject, message };
}
