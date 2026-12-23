export type SpiderJob = {
  id: string;
  workspace_id: string;
  saas_plugin_id: string;
  source_url: string;
  allowed_hostname: string;
  status: string;
  max_depth: number;
  max_pages: number;
  pages_seen: number;
  pages_succeeded: number;
  last_error_code: string | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
};

export type Reject = (message: string, status?: number) => never;
export function spiderRules(fail: Reject) {
  const uuid = (value: unknown): string => {
    if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value))
      return fail('Identificador inválido.');
    return value;
  };
  const shortText = (value: unknown, max: number, label: string): string => {
    if (typeof value !== 'string') return fail(`${label} inválido.`);
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > max) return fail(`${label} inválido.`);
    return trimmed;
  };

  function review(input: Record<string, unknown>, approve: string) {
    if (
      !input ||
      Object.keys(input).length !== 1 ||
      !Object.hasOwn(input, 'review_state') ||
      (input.review_state !== approve && input.review_state !== 'rejected')
    )
      return fail('Estado de revisão inválido.');
    return input.review_state;
  }
  function bounds(input: Record<string, unknown>, MAX_SPIDER_DEPTH: number, MAX_SPIDER_PAGES: number) {
    const maxDepth = input.max_depth === undefined ? 2 : Number(input.max_depth);
    const maxPages = input.max_pages === undefined ? 30 : Number(input.max_pages);
    if (!Number.isInteger(maxDepth) || maxDepth < 0 || maxDepth > MAX_SPIDER_DEPTH)
      fail(`Profundidade deve estar entre 0 e ${MAX_SPIDER_DEPTH}.`);
    if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > MAX_SPIDER_PAGES)
      fail(`Páginas devem estar entre 1 e ${MAX_SPIDER_PAGES}.`);

    return { maxDepth, maxPages };
  }
  function eventCursor(value: unknown) {
    if (value === undefined || value === '') return '0';
    if (typeof value !== 'string' || !/^\d{1,19}$/.test(value) || BigInt(value) > 9223372036854775807n)
      return fail('Cursor operacional inválido.');
    return value;
  }
  return { uuid, shortText, review, bounds, eventCursor, fail };
}
