export type CardFacetName = 'management' | 'development';
export type CardFacet = {
  facet: CardFacetName;
  revision: number;
  content: Record<string, unknown>;
  empty: boolean;
  legacy_pending: boolean;
  origin?: string;
  provenance?: Record<string, unknown>;
};
export type CardFacets = Record<CardFacetName, CardFacet>;
