export type RecordWriteAccess = {
  write: boolean;
  writeKinds?: string[];
};

/** An explicit kind list narrows writes; an omitted list preserves older hosts' broad write contract. */
export function writableRecordKindIds(access: RecordWriteAccess, kinds: string[]) {
  if (access.writeKinds !== undefined) {
    const allowed = new Set(access.writeKinds);
    return kinds.filter(kind => allowed.has(kind));
  }
  return access.write ? [...kinds] : [];
}

export function editableRecordKindIds(access: RecordWriteAccess, kinds: string[], kindFilter: string, selfCreateKind: boolean) {
  const base = selfCreateKind
    ? kindFilter ? [kindFilter] : []
    : writableRecordKindIds(access, kinds);
  return kindFilter ? base.filter(kind => kind === kindFilter) : base;
}
