export type AssistantAuthState='checking'|'authenticated'|'unauthenticated'|'unavailable';

export function assistantSessionFailureState(reason:unknown):Extract<AssistantAuthState,'unauthenticated'|'unavailable'>{
  return reason&&typeof reason==='object'&&(reason as {status?:unknown}).status===401?'unauthenticated':'unavailable';
}
