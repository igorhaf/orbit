export type CardRevisionSnapshot = Record<string, unknown>;

export type CardRevisionChange = {
  key: string;
  label: string;
  before: string;
  after: string;
};

const trackedFields: ReadonlyArray<{ key: string; label: string }> = [
  { key: 'title', label: 'Título' },
  { key: 'description', label: 'Descrição' },
  { key: 'kind', label: 'Tipo do cartão' },
  { key: 'start_date', label: 'Início' },
  { key: 'due_date', label: 'Prazo' },
  { key: 'recurrence', label: 'Recorrência' },
  { key: 'schedule_start_at', label: 'Início agendado' },
  { key: 'schedule_end_at', label: 'Fim agendado' },
  { key: 'schedule_all_day', label: 'Dia inteiro' },
  { key: 'schedule_time_zone', label: 'Fuso horário' },
];

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '(vazio)';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '(valor não disponível)';
}

export function compareCardRevisionSnapshots(current: CardRevisionSnapshot, previous?: CardRevisionSnapshot): CardRevisionChange[] {
  if (!previous) return [];
  return trackedFields.flatMap(({ key, label }) => {
    const before = displayValue(previous[key]);
    const after = displayValue(current[key]);
    return before === after ? [] : [{ key, label, before, after }];
  });
}
