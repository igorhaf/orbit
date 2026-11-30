function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
}

export function matchesBoardSearch(title: string, description: string, queries: readonly string[]) {
  const terms = queries.map(query => normalize(query.trim())).filter(Boolean);
  if (!terms.length) return true;
  const searchableText = normalize(`${title} ${description}`);
  return terms.every(term => searchableText.includes(term));
}
