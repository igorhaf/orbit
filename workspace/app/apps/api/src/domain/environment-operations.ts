import type { EnvironmentAction, ProjectInput, OperationBody } from '../ports/environment-operations';
export function validAction(value: unknown): value is EnvironmentAction {
  return value === 'start' || value === 'stop' || value === 'restart';
}
export function metricDays(input: string | null) {
  const days = Number(input || 30);
  return [7, 30, 90].includes(days) ? days : null;
}
export function isProjectInput(body: OperationBody): body is ProjectInput {
  const required = ['requestId', 'title', 'groupId', 'environmentId'];
  return (
    !Array.isArray(body) &&
    required.every((key) => typeof body[key] === 'string') &&
    Object.keys(body).every((key) => required.includes(key) || ['lists', 'sourceJobId', 'demandIds'].includes(key)) &&
    (body.sourceJobId === undefined || typeof body.sourceJobId === 'string') &&
    [body.lists, body.demandIds].every(
      (field) => field === undefined || (Array.isArray(field) && field.every((v) => typeof v === 'string')),
    )
  );
}
