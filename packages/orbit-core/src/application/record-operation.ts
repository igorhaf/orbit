import type { RecordStore, RecordTransaction } from '../ports/record-store';
export async function runRecordOperation<T>(
  store: Pick<RecordStore, 'transaction'>,
  {
    plugin,
    workspace,
    user,
    operation,
    hash,
  }: { plugin: string; workspace: string; user: string; operation: string; hash: string },
  work: (client: RecordTransaction) => Promise<T>,
  policy: { enabled(): boolean; open(value: T): T; seal(value: T): unknown; conflict(message: string): never },
): Promise<T> {
  const result = await store.transaction(async (client) => {
    await client.lockKey([`${workspace}:${plugin}:${user}:${operation}`]);
    const prior = (await client.priorOperation<T>([workspace, plugin, user, operation])).rows[0];
    if (prior) {
      if (prior.request_hash !== hash) policy.conflict('A chave de operação já foi usada com outro conteúdo.');
      return { prior: true, value: prior.response };
    }
    const result = await work(client);
    if (!policy.enabled()) policy.conflict('Plugin desativado durante a operação.');
    await client.saveOperation([workspace, plugin, user, operation, hash, JSON.stringify(policy.seal(result))]);
    return { prior: false, value: result };
  });
  return result.prior ? policy.open(result.value) : result.value;
}
