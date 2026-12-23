import type {
  AdapterResult,
  ClaimedOperation,
  OlxOperationAdapter,
  OlxWorkerLedger,
  OlxWorkerNotifications,
  OlxWorkerStore,
} from '../ports/rumo-olx-worker';
import { validateAdapterResult } from '../domain/rumo-olx-worker';
export class ProcessOlxOperations {
  constructor(
    private readonly store: OlxWorkerStore,
    private readonly ledger: OlxWorkerLedger,
    private readonly notifications: OlxWorkerNotifications,
    private readonly adapter?: OlxOperationAdapter,
  ) {}
  async poll() {
    await this.ledger.recoverExpired();
    await this.store.enqueueScheduledSyncs();
    const operation = await this.ledger.claim();
    if (operation) await this.process(operation);
  }
  private async process(operation: ClaimedOperation) {
    // Do not claim that a partially implemented connector can publish; make the
    // absence explicit without opening or decrypting another user's session.
    if (!this.adapter) {
      await this.ledger.workerResult(operation.id, operation.lease_id, 'intervention', 'ADAPTER_UNAVAILABLE');
      return;
    }

    const listing = await this.store.listing(operation);
    if (!listing) {
      await this.ledger.workerResult(operation.id, operation.lease_id, 'failed', 'LISTING_NOT_FOUND');
      return;
    }
    if (operation.kind === 'sync') {
      let result: AdapterResult;
      try {
        result = validateAdapterResult(await this.adapter.execute({ operation, listing, session: {} }));
      } catch {
        result = { state: 'inconclusive', errorCode: 'EXECUTION_INCONCLUSIVE' };
      }
      if (result.state === 'synchronized') {
        const synced = await this.ledger.workerSynchronized(operation, result.externalId, result.url, result.snapshot);
        await this.notifications.publish('rumo-olx', operation.owner_id, {
          kind: 'listing_synced',
          title: synced.sync_state === 'divergent' ? 'Dados da OLX divergem do rascunho' : 'Leitura OLX concluída',
          body:
            synced.sync_state === 'partial'
              ? 'O snapshot foi salvo; alguns campos não estavam disponíveis publicamente.'
              : synced.sync_state === 'divergent'
                ? 'O snapshot público difere dos campos locais; revise antes de editar.'
                : 'O snapshot público foi registrado sem alterar os campos locais.',
          targetUrl: '/olx',
        });
      } else {
        const notFound = 'errorCode' in result && result.errorCode === 'EXTERNAL_LISTING_NOT_FOUND';
        if (notFound) await this.ledger.workerListingNotFound(operation);
        else
          await this.ledger.workerResult(
            operation.id,
            operation.lease_id,
            result.state === 'published' || result.state === 'awaiting_confirmation' ? 'inconclusive' : result.state,
            result.state === 'published' || result.state === 'awaiting_confirmation'
              ? 'INVALID_SYNC_RESULT'
              : 'errorCode' in result
                ? result.errorCode
                : undefined,
          );
        await this.notifications.publish('rumo-olx', operation.owner_id, {
          kind: 'operation_attention',
          title: notFound ? 'Anúncio não localizado na OLX' : 'Não foi possível sincronizar o anúncio',
          body: notFound
            ? 'A leitura pública não encontrou o endereço vinculado. O cadastro local foi preservado; confira o endereço e o estado na OLX.'
            : 'A consulta não foi concluída. O cadastro local foi preservado; confira os detalhes em Operações antes de tentar novamente.',
          targetUrl: '/olx',
        });
      }
      return;
    }

    const entry = await this.store.session(operation.owner_id);
    if (entry.state !== 'valid') {
      await this.ledger.workerResult(
        operation.id,
        operation.lease_id,
        'intervention',
        entry.state === 'required' ? 'AUTHENTICATION_REQUIRED' : 'SESSION_UNAVAILABLE',
      );
      return;
    }
    const session = entry.value;
    // Secrets and untrusted adapter errors are deliberately excluded from logs and ledger.
    let result: AdapterResult;
    try {
      result = validateAdapterResult(await this.adapter.execute({ operation, listing, session }));
    } catch {
      result = { state: 'inconclusive', errorCode: 'EXECUTION_INCONCLUSIVE' };
    }
    if (result.state === 'published') {
      await this.ledger.workerPublished(operation, result.externalId, result.url);
      await this.notifications.publish('rumo-olx', operation.owner_id, {
        kind: operation.kind === 'update' ? 'listing_updated' : 'listing_published',
        title: operation.kind === 'update' ? 'Atualização confirmada na OLX' : 'Anúncio confirmado na OLX',
        body:
          operation.kind === 'update'
            ? 'A alteração foi confirmada e vinculada ao anúncio no Rumo.'
            : 'A publicação foi verificada e vinculada ao anúncio no Rumo.',
        targetUrl: '/olx',
      });
    } else if (result.state === 'synchronized')
      await this.ledger.workerResult(operation.id, operation.lease_id, 'inconclusive', 'UNEXPECTED_SYNC_RESULT');
    else if (result.state === 'awaiting_confirmation')
      await this.ledger.workerResult(operation.id, operation.lease_id, result.state, undefined, result.correlationId);
    else {
      await this.ledger.workerResult(operation.id, operation.lease_id, result.state, result.errorCode);
      await this.notifications.publish('rumo-olx', operation.owner_id, {
        kind: 'operation_attention',
        title: 'A operação OLX precisa de atenção',
        body: 'Abra operações para revisar o resultado e decidir se deve retomar ou conciliar.',
        targetUrl: '/olx',
      });
    }
  }
}
