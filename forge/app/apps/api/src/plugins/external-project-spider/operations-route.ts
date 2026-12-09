/** The Forge service endpoint belongs to the spider, not Workspace administration. */
export function operationsRoutePlugin(path: string): string | undefined {
  return /^\/spider-operations(?:\/|$)/.test(path) ? 'external-project-spider' : undefined;
}
