import type { VoiceStore, VoiceResponse } from '../ports/voice-store';

export async function processVoiceRequest(
  store: Pick<VoiceStore, 'claimRequest' | 'getRequest' | 'completeRequest'>,
  { skill, id, owner, hash }: { skill: string; id: string; owner: string; hash: string },
  dispatch: () => Promise<VoiceResponse>,
  failure: (error: unknown) => VoiceResponse,
): Promise<{ kind: 'conflict' | 'processing' } | { kind: 'reply'; value: VoiceResponse }> {
  if (!(await store.claimRequest(skill, id, owner, hash))) {
    const previous = await store.getRequest(skill, id);
    if (previous?.owner_id !== owner || previous.request_hash !== hash) return { kind: 'conflict' };
    return previous.response ? { kind: 'reply', value: previous.response } : { kind: 'processing' };
  }
  let value: VoiceResponse,
    state = 'completed';
  try {
    value = await dispatch();
  } catch (error) {
    state = 'failed';
    value = failure(error);
  }
  await store.completeRequest(skill, id, state, value);
  return { kind: 'reply', value };
}
