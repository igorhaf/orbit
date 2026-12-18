type RegistryPlugin = { id: string; capabilities?: Array<{ id: string }> };

/** Gastro has no AI plugin surface; block legacy controller routes even if their controllers remain in Core. */
export function isGastroAiRoute(path: string): boolean {
  return /^\/(?:ai|codex)(?:\/|$)/.test(path)
    || /^\/cards\/(?:ai\/merge|[^/]+\/(?:ai|comments\/ai|prompt(?:\/|$)|prompt-preview|prompt-contexts|prompt-notifications|prompt-settings|prompt-runs|runs)(?:\/|$))/.test(path)
    || /^\/boards\/[^/]+\/prompt-settings(?:\/|$)/.test(path)
    || /^\/prompt-contexts(?:\/|$)/.test(path)
    || /^\/comments\/[^/]+\/execute(?:\/|$)/.test(path)
    || path === '/tools/diagnostics';
}

/** Fail startup if a future composition change reintroduces AI in the Gastro plugin catalog. */
export function assertGastroAiRegistryPolicy(registry: { list(): RegistryPlugin[] }): void {
  const plugins = registry.list();
  if (plugins.some(plugin => plugin.id === 'ai')) {
    throw new Error('Gastro policy violation: plugin ai cannot be registered.');
  }
  const planner = plugins.find(plugin => plugin.id === 'planner');
  if (planner?.capabilities?.some(capability => capability.id === 'plan.suggest')) {
    throw new Error('Gastro policy violation: planner cannot expose AI suggestions.');
  }
}
