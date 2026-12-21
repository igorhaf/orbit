import type { CatalogPlugin } from '../ports/card-layouts';
export function impactValues(
  body: Record<string, unknown>,
  components: readonly { id: string }[],
  plugins: CatalogPlugin[],
  error: (message: string, status: number) => Error,
  external: boolean,
) {
  const { componentIds, pluginIds, coreAffected, rationale } = body;
  const allowed = new Set(components.map((c) => c.id));
  if (
    !Array.isArray(componentIds) ||
    componentIds.length > components.length ||
    componentIds.some((id) => !allowed.has(id))
  )
    throw error(
      external ? 'Componentes impactados inválidos para este ambiente.' : 'Componentes impactados inválidos.',
      400,
    );
  const known = new Set(plugins.map((p) => p.id));
  if (!Array.isArray(pluginIds) || pluginIds.length > 30 || pluginIds.some((id) => !known.has(id)))
    throw error(
      external ? 'Plugins impactados inválidos no catálogo conciliado do Forge.' : 'Plugins impactados inválidos.',
      400,
    );
  if (
    typeof coreAffected !== 'boolean' ||
    (rationale != null && (typeof rationale !== 'string' || rationale.length > 600))
  )
    throw error('Resumo do impacto inválido.', 400);
  return {
    components: [...new Set(componentIds as string[])],
    plugins: [...new Set(pluginIds as string[])],
    core: coreAffected,
    rationale: typeof rationale === 'string' ? rationale.trim() || null : null,
  };
}
export function describePlugins(plugins: CatalogPlugin[], ids: string[], manual: boolean) {
  const byId = new Map(plugins.map((p) => [p.id, p]));
  const versions: Record<string, string> = Object.fromEntries(ids.map((id) => [id, byId.get(id)!.version]));
  const metadata = Object.fromEntries(
    ids.map((id) => {
      const p = byId.get(id)!;
      return [
        id,
        {
          name: p.name,
          parentPlugin: p.parentPlugin || null,
          ...(manual
            ? { compatibilityOnly: p.compatibilityOnly || false, productRuntime: p.productRuntime || null }
            : {}),
        },
      ];
    }),
  );
  return { versions, metadata };
}
