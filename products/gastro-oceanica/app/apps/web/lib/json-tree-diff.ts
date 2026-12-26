export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type JsonDiffKind = 'unchanged' | 'added' | 'removed' | 'modified' | 'type-changed' | 'moved';

export type JsonDiffNode = {
  pointer: string;
  key: string;
  label: string;
  kind: JsonDiffKind;
  before?: JsonValue;
  after?: JsonValue;
  changes: number;
  children: JsonDiffNode[];
};

const missing = Symbol('missing');
type Value = JsonValue | typeof missing;
const pointerPart = (part: string) => part.replace(/~/g, '~0').replace(/\//g, '~1');
const typeOf = (value: Value) => value === missing ? 'missing' : value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;

function keyed(values: JsonValue[]): Map<string, { value: JsonValue; index: number }> | null {
  const result = new Map<string, { value: JsonValue; index: number }>();
  for (const [index, value] of values.entries()) {
    if (!value || Array.isArray(value) || typeof value !== 'object' ||
      (typeof value.id !== 'string' && typeof value.id !== 'number')) return null;
    const id = JSON.stringify(value.id);
    if (result.has(id)) return null;
    result.set(id, { value, index });
  }
  return result;
}

export function compareJsonTrees(before: JsonValue, after: JsonValue): JsonDiffNode {
  let remaining = 20000;
  function visit(left: Value, right: Value, pointer: string, label: string, moved = false, key = pointer): JsonDiffNode {
    if (pointer.split('/').length > 101) throw new Error('Documento excede a profundidade de comparação.');
    if (--remaining < 0) throw new Error('Documento excede o limite de comparação.');
    const leftType = typeOf(left), rightType = typeOf(right);
    let kind: JsonDiffKind = left === missing ? 'added' : right === missing ? 'removed' :
      leftType !== rightType ? 'type-changed' : moved ? 'moved' : 'unchanged';
    const children: JsonDiffNode[] = [];
    const keyPath = (part: string) => key + '/' + pointerPart(part);
    if (leftType === 'object' && rightType === 'object') {
      const a = left as Record<string, JsonValue>, b = right as Record<string, JsonValue>;
      for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) {
        children.push(visit(Object.hasOwn(a, key) ? a[key] : missing, Object.hasOwn(b, key) ? b[key] : missing,
          pointer + '/' + pointerPart(key), key, false, keyPath(key)));
      }
    } else if (Array.isArray(left) && Array.isArray(right)) {
      const a = keyed(left), b = keyed(right);
      if (a && b) {
        const ids = [...new Set([...a.keys(), ...b.keys()])];
        for (const id of ids) {
          const oldItem = a.get(id), newItem = b.get(id);
          const index = newItem?.index ?? oldItem!.index;
          children.push(visit(oldItem?.value ?? missing, newItem?.value ?? missing,
            pointer + '/' + index, id, !!oldItem && !!newItem && oldItem.index !== newItem.index, keyPath('id:' + id)));
        }
      } else {
        for (let i = 0; i < Math.max(left.length, right.length); i++) {
          children.push(visit(i < left.length ? left[i] : missing, i < right.length ? right[i] : missing,
            pointer + '/' + i, String(i), false, keyPath(String(i))));
        }
      }
    } else if (kind === 'unchanged' && !Object.is(left, right)) kind = 'modified';
    const changes = children.reduce((sum, child) => sum + child.changes, 0) + (kind === 'unchanged' ? 0 : 1);
    return { pointer, key, label, kind, ...(left === missing ? {} : { before: left }),
      ...(right === missing ? {} : { after: right }), changes, children };
  }
  return visit(before, after, '', '$');
}

/** A bounded common-prefix/suffix comparison keeps the complete changed text. */
export function compareTextLines(before: string, after: string) {
  const left = before.split('\n'), right = after.split('\n');
  let prefix = 0;
  while (prefix < left.length && prefix < right.length && left[prefix] === right[prefix]) prefix++;
  let suffix = 0;
  while (suffix < left.length - prefix && suffix < right.length - prefix &&
    left[left.length - 1 - suffix] === right[right.length - 1 - suffix]) suffix++;
  return {
    unchangedBefore: prefix,
    removed: left.slice(prefix, left.length - suffix).join('\n'),
    added: right.slice(prefix, right.length - suffix).join('\n'),
    unchangedAfter: suffix,
  };
}
