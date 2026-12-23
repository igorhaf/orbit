import type { AdapterResult } from '../ports/rumo-olx-worker';
const validCode = /^[A-Z][A-Z0-9_]{0,63}$/;
const correlation = /^[A-Za-z0-9_-]{1,128}$/;
export function validateAdapterResult(input: unknown): AdapterResult {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return { state: 'inconclusive', errorCode: 'INVALID_ADAPTER_RESULT' };
  const result = input as Record<string, unknown>;
  if (
    result.state === 'published' &&
    typeof result.externalId === 'string' &&
    /^\d{1,32}$/.test(result.externalId) &&
    typeof result.url === 'string' &&
    Object.keys(result).every((k) => k === 'state' || k === 'externalId' || k === 'url')
  ) {
    try {
      const url = new URL(result.url);
      const pathId = url.pathname.match(/\/(\d{1,32})(?:\.htm|\/|$)/)?.[1];
      if (
        url.protocol === 'https:' &&
        (url.hostname === 'olx.com.br' || url.hostname.endsWith('.olx.com.br')) &&
        pathId === result.externalId
      )
        return { state: 'published', externalId: result.externalId, url: url.toString() };
    } catch {
      /* invalid adapter URL */
    }
  }
  if (
    result.state === 'synchronized' &&
    typeof result.externalId === 'string' &&
    /^\d{1,32}$/.test(result.externalId) &&
    typeof result.url === 'string' &&
    result.snapshot &&
    typeof result.snapshot === 'object' &&
    !Array.isArray(result.snapshot) &&
    Object.keys(result).every((k) => ['state', 'externalId', 'url', 'snapshot'].includes(k))
  ) {
    const snapshot = result.snapshot as Record<string, unknown>;
    if (
      Object.keys(snapshot).every((k) => ['title', 'description', 'priceCents', 'availability'].includes(k)) &&
      typeof snapshot.title === 'string' &&
      snapshot.title.length <= 300 &&
      (snapshot.description === null ||
        (typeof snapshot.description === 'string' && snapshot.description.length <= 10000)) &&
      (snapshot.priceCents === null ||
        (Number.isSafeInteger(snapshot.priceCents) && Number(snapshot.priceCents) >= 0)) &&
      (snapshot.availability === null ||
        (typeof snapshot.availability === 'string' && snapshot.availability.length <= 80))
    ) {
      try {
        const url = new URL(result.url);
        const pathId = url.pathname.match(/\/(\d{1,32})(?:\.htm|\/|$)/)?.[1];
        if (
          url.protocol === 'https:' &&
          (url.hostname === 'olx.com.br' || url.hostname.endsWith('.olx.com.br')) &&
          pathId === result.externalId
        )
          return {
            state: 'synchronized',
            externalId: result.externalId,
            url: url.toString(),
            snapshot: {
              title: snapshot.title,
              description: snapshot.description as string | null,
              priceCents: snapshot.priceCents as number | null,
              availability: snapshot.availability as string | null,
            },
          };
      } catch {
        /* invalid adapter URL */
      }
    }
  }
  if (
    result.state === 'awaiting_confirmation' &&
    typeof result.correlationId === 'string' &&
    correlation.test(result.correlationId) &&
    Object.keys(result).every((k) => k === 'state' || k === 'correlationId')
  )
    return { state: 'awaiting_confirmation', correlationId: result.correlationId };
  if (
    (result.state === 'intervention' || result.state === 'failed' || result.state === 'inconclusive') &&
    typeof result.errorCode === 'string' &&
    validCode.test(result.errorCode) &&
    Object.keys(result).every((k) => k === 'state' || k === 'errorCode')
  )
    return { state: result.state, errorCode: result.errorCode };
  return { state: 'inconclusive', errorCode: 'INVALID_ADAPTER_RESULT' };
}
