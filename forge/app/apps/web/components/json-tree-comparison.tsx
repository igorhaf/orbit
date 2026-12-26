'use client';

import { useId, useMemo, useState } from 'react';
import { compareJsonTrees, compareTextLines, type JsonDiffKind, type JsonDiffNode, type JsonValue } from '@/lib/json-tree-diff';

const labels: Record<JsonDiffKind, string> = {
  unchanged: 'Sem alteração', added: 'Adicionado', removed: 'Removido',
  modified: 'Modificado', 'type-changed': 'Tipo alterado', moved: 'Movido',
};

function valueText(value: JsonValue | undefined): string {
  if (value === undefined) return 'Ausente';
  if (value !== null && typeof value === 'object') return Array.isArray(value) ? `Lista · ${value.length} itens` : 'Objeto';
  const text = JSON.stringify(value);
  return text.length > 500 ? text.slice(0, 500) + '…' : text;
}

function nodes(root: JsonDiffNode): JsonDiffNode[] {
  return [root, ...root.children.flatMap(nodes)];
}

export function JsonTreeComparison({ before, after, beforeLabel, afterLabel }: {
  before: JsonValue; after: JsonValue; beforeLabel: string; afterLabel: string;
}) {
  const comparisonId = useId().replace(/:/g, '');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['']));
  const [onlyChanges, setOnlyChanges] = useState(false);
  const [search, setSearch] = useState('');
  const [raw, setRaw] = useState(false);
  const [position, setPosition] = useState(-1);
  const result = useMemo(() => {
    try { return { tree: compareJsonTrees(before, after), error: '' }; }
    catch (error) { return { tree: null, error: error instanceof Error ? error.message : 'Falha ao comparar JSON.' }; }
  }, [before, after]);
  const all = useMemo(() => result.tree ? nodes(result.tree) : [], [result.tree]);
  const changed = useMemo(() => all.filter(node => node.kind !== 'unchanged'), [all]);
  const query = search.trim().toLocaleLowerCase();
  const parents = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of all) for (const child of node.children) map.set(child.key, node.key);
    return map;
  }, [all]);
  const ancestors = (key: string) => {
    const path = [key];
    while (parents.has(key)) {
      key = parents.get(key)!;
      path.push(key);
    }
    return path;
  };
  const matches = useMemo(() => {
    if (!query) return null;
    const found = all.filter(node => (node.pointer + ' ' + node.label + ' ' + valueText(node.before) + ' ' + valueText(node.after))
      .toLocaleLowerCase().includes(query));
    const result = new Set<string>();
    for (const node of found) {
      let key = node.key;
      result.add(key);
      while (parents.has(key)) {
        key = parents.get(key)!;
        result.add(key);
      }
    }
    return result;
  }, [all, parents, query]);
  function toggle(pointer: string) {
    setExpanded(previous => {
      const next = new Set(previous);
      if (next.has(pointer)) next.delete(pointer); else next.add(pointer);
      return next;
    });
  }
  function navigate(offset: number) {
    if (!changed.length) return;
    const index = position < 0 ? (offset > 0 ? 0 : changed.length - 1) : (position + offset + changed.length) % changed.length;
    const target = changed[index];
    setExpanded(new Set(ancestors(target.key)));
    setRaw(false);
    setSearch('');
    setPosition(index);
    requestAnimationFrame(() => document.getElementById(`json-diff-${comparisonId}-${index}`)?.scrollIntoView({ block: 'nearest' }));
  }
  function row(node: JsonDiffNode, depth: number): React.ReactNode {
    if ((onlyChanges && node.changes === 0) || (matches && !matches.has(node.key))) return null;
    const hasChildren = node.children.length > 0;
    const isOpen = expanded.has(node.key) || !!query;
    const index = changed.indexOf(node);
    const textDiff = typeof node.before === 'string' && typeof node.after === 'string' &&
      (node.before.length > 500 || node.after.length > 500)
      ? compareTextLines(node.before, node.after) : null;
    return <div key={node.key}>
      <div id={index >= 0 ? `json-diff-${comparisonId}-${index}` : undefined} className="grid grid-cols-2 border-b border-[#dfe1e6] text-xs dark:border-[#46515c]">
        {[node.before, node.after].map((value, side) => <div key={side} className="min-w-0 border-r border-[#dfe1e6] p-2 dark:border-[#46515c]">
          <div style={{ paddingInlineStart: Math.min(depth, 8) * 12 }} className="flex flex-wrap items-center gap-1">
            {side === 0 && hasChildren && <button type="button" aria-expanded={isOpen} onClick={() => toggle(node.key)} className="min-h-8 min-w-8 rounded border">{isOpen ? '−' : '+'}<span className="sr-only">{isOpen ? 'Recolher' : 'Expandir'} {node.label}</span></button>}
            <strong className="break-all">{node.label}</strong>
            <span className="rounded bg-[#f1f2f4] px-1 dark:bg-[#37434a]">{node.kind === 'unchanged' && node.changes > 0 ? 'Contém alterações' : labels[node.kind]}{node.changes > 0 && ` · ${node.changes}`}</span>
          </div>
          {value !== null && typeof value === 'object' && !hasChildren
            ? <details className="mt-1"><summary>{valueText(value)}</summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify(value, null, 2)}</pre></details>
            : typeof value === 'string' && value.length > 500
            ? <details className="mt-1"><summary className="cursor-pointer whitespace-pre-wrap break-all">{valueText(value)}</summary><p className="whitespace-pre-wrap break-all">{value}</p></details>
            : <div className="mt-1 whitespace-pre-wrap break-all">{valueText(value)}</div>}
          <code className="break-all text-[#44546f] dark:text-[#b6c2cf]">{node.pointer || '/'}</code>
        </div>)}
      </div>
      {textDiff && <details className="border-b p-2 text-xs"><summary>Diff textual por linhas</summary>
        <p>{textDiff.unchangedBefore} linhas iniciais e {textDiff.unchangedAfter} finais sem alteração.</p>
        <div className="grid grid-cols-2 gap-2">
          <pre className="whitespace-pre-wrap break-all"><strong>Removido</strong>{'\n'}{textDiff.removed || '(vazio)'}</pre>
          <pre className="whitespace-pre-wrap break-all"><strong>Adicionado</strong>{'\n'}{textDiff.added || '(vazio)'}</pre>
        </div>
      </details>}
      {isOpen && node.children.map(child => row(child, depth + 1))}
    </div>;
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label>Pesquisar <input value={search} onChange={event => setSearch(event.target.value)} className="rounded border px-2 py-1" /></label>
      <label><input type="checkbox" checked={onlyChanges} onChange={event => setOnlyChanges(event.target.checked)} /> Apenas diferenças</label>
      <button type="button" onClick={() => setRaw(!raw)} className="min-h-9 rounded border px-2">{raw ? 'Árvore' : 'JSON bruto'}</button>
      <button type="button" disabled={!changed.length} onClick={() => navigate(-1)} className="min-h-9 rounded border px-2">Anterior</button>
      <button type="button" disabled={!changed.length} onClick={() => navigate(1)} className="min-h-9 rounded border px-2">Próxima</button>
      <span role="status">{changed.length} alterações</span>
    </div>
    {result.error && <p role="alert">{result.error}</p>}
    <div className="grid grid-cols-2 gap-2 font-semibold text-sm"><span>{beforeLabel}</span><span>{afterLabel}</span></div>
    {raw ? <div className="max-h-96 overflow-auto"><div className="grid grid-cols-2 gap-2">{[before, after].map((value, side) =>
      <pre key={side} className="whitespace-pre-wrap break-all rounded border p-2 text-xs">{JSON.stringify(value, null, 2)}</pre>)}</div></div> :
      <div className="max-h-[60vh] overflow-auto rounded border">{result.tree && row(result.tree, 0)}</div>}
  </div>;
}
