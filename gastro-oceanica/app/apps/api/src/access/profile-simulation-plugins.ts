import type { PluginDefinition, ProfileSimulationExample } from '../plugins/contract';

export type ProfileSimulationPluginContext = {
  roleId: string;
  roleName: string;
  permissions: readonly string[];
};

/**
 * Domain plugins may add bounded synthetic examples to the ROOT simulation
 * popup. These values are presentation-only: this helper never writes them or
 * grants access to the plugin's real routes.
 */
export function profileSimulationPluginExamples(
  plugins: readonly PluginDefinition[],
  context: ProfileSimulationPluginContext,
  isEnabled: (pluginId: string) => boolean = () => true,
): ProfileSimulationExample[] {
  const examples: ProfileSimulationExample[] = [];
  const seenIds = new Set<string>();
  for (const plugin of plugins) {
    try { if (!isEnabled(plugin.id)) continue; } catch { continue; }
    const provide = plugin.contributions?.profileSimulationExamples;
    if (!provide) continue;
    let values: readonly ProfileSimulationExample[];
    try { values = provide(context); } catch { continue; }
    if (!Array.isArray(values)) continue;
    for (const item of values.slice(0, 12)) {
      if (!item || typeof item.id !== 'string' || !/^[a-z0-9][a-z0-9._:-]{0,119}$/i.test(item.id)
        || typeof item.title !== 'string' || typeof item.type !== 'string'
        || typeof item.state !== 'string' || typeof item.description !== 'string'
        || item.is_demo !== true) continue;
      const id = `${plugin.id}:${item.id}`.slice(0, 180);
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      examples.push({
        id,
        title: item.title.slice(0, 160), type: item.type.slice(0, 60),
        state: item.state.slice(0, 60), description: item.description.slice(0, 500), is_demo: true,
      });
      if (examples.length >= 60) return examples;
    }
  }
  return examples;
}

export function withProfileSimulationPluginExamples<T extends { records: Array<{ id: string }> }>(
  base: T,
  plugins: readonly PluginDefinition[],
  context: ProfileSimulationPluginContext,
  isEnabled?: (pluginId: string) => boolean,
): T {
  const existing = new Set(base.records.map(record => record.id));
  const additional = profileSimulationPluginExamples(plugins, context, isEnabled).filter(example => {
    if (existing.has(example.id)) return false;
    existing.add(example.id);
    return true;
  });
  return { ...base, records: [...base.records, ...additional] };
}
