/** Numeric, content-free result of an actual validation attempt. */
export const validationCounterNames = ['validationChecksPlanned', 'validationChecksExecuted', 'validationChecksPassed',
  'validationChecksFailed', 'validationChecksCached', 'validationChecksBlocked', 'validationApprovals',
  'validationFailures', 'validationImpediments'] as const;

export type ValidationSummary = Record<typeof validationCounterNames[number], number>;

export function isValidationSummary(value: unknown): value is ValidationSummary {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== validationCounterNames.length) return false;
  const counters = value as ValidationSummary;
  if (!validationCounterNames.every(name => Object.hasOwn(counters, name) && Number.isSafeInteger(counters[name]) && counters[name] >= 0 && counters[name] <= 1_000_000_000)) return false;
  const { validationChecksPlanned: planned, validationChecksExecuted: executed, validationChecksPassed: passed,
    validationChecksFailed: failed, validationChecksCached: cached, validationChecksBlocked: blocked,
    validationApprovals: approved, validationFailures: failures, validationImpediments: impediments } = counters;
  return planned === passed + failed + cached + blocked && executed === passed + failed
    && approved + failures + impediments === 1 && failures === Number(failed > 0)
    && (approved === 0 || planned > 0 && blocked === 0 && failed === 0);
}
