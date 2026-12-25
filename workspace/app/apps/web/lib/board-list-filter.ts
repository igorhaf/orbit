import type { Card } from './api-contract';
import { matchesCustomFieldFilter } from '@/plugins/board-views/custom-field-filter';

export type BoardListFilter = {
  query: string;
  fieldFilter: string;
  labelFilter?: string;
  dueFilter?: string;
};

/** Keep board card visibility consistent across product hosts. */
export function filterBoardListCards(cards: readonly Card[], { query, fieldFilter, labelFilter = '', dueFilter = '' }: BoardListFilter): Card[] {
  const normalizedQuery = query.toLowerCase();
  const now = Date.now();
  return cards.filter(card => {
    const fieldMatch = matchesCustomFieldFilter(card.custom_values, fieldFilter);
    const due = card.due_date ? new Date(card.due_date).getTime() : null;
    const label = !labelFilter || card.labels.some(item => item.id === labelFilter);
    const dueMatch = dueFilter === '' || dueFilter === 'all'
      || (dueFilter === 'overdue' ? Boolean(due && due < now)
        : dueFilter === 'week' ? Boolean(due && due >= now && due <= now + 7 * 86400000)
          : due === null);
    return fieldMatch && label && dueMatch
      && (card.title.toLowerCase().includes(normalizedQuery)
        || card.card_code?.toLowerCase().includes(normalizedQuery)
        || card.project_code?.toLowerCase().includes(normalizedQuery)
        || card.description?.toLowerCase().includes(normalizedQuery));
  });
}
