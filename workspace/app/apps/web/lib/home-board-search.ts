'use client';
import { useEffect, useState } from 'react';
import { api } from './api-client';
import type { SearchResults } from './api-contract';

const emptyResults: SearchResults = { boards: [], cards: [] };

/** The three board-based homes share the same debounced, read-only search. */
export function useHomeBoardSearch() {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResults>(emptyResults);
  const [searchResultsTerm, setSearchResultsTerm] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      api<SearchResults>(`/search?q=${encodeURIComponent(term)}`)
        .then(result => { if (active) { setSearchResults(result); setSearchResultsTerm(term); } })
        .catch(() => { if (active) { setSearchResults(emptyResults); setSearchResultsTerm(term); } })
        .finally(() => { if (active) setSearchLoading(false); });
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query]);
  return { query, setQuery, searchResults, searchResultsTerm, searchLoading };
}
