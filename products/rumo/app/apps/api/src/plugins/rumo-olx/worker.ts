import { Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { Db } from '../../db';
import { PostgresOlxWorkerStore } from '../../infrastructure/rumo-olx-worker';
import { ProcessOlxOperations } from '../../application/rumo-olx-worker';
import type { OlxOperationAdapter } from '../../ports/rumo-olx-worker';
export type { OlxOperationAdapter, AdapterResult } from '../../ports/rumo-olx-worker';
export { validateAdapterResult } from '../../domain/rumo-olx-worker';
import { PluginRegistry } from '../../execution/registries';
import { RumoOlxOperationLedger } from './operation-ledger';
import { PluginNotifications } from '../notifications';

/** A transport is trusted code, selected by the host, never by a user or model. */
export const OLX_OPERATION_ADAPTER = 'OLX_OPERATION_ADAPTER';
/** Serialized local polling; database lease also protects concurrent API processes. */
@Injectable()
export class RumoOlxWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private readonly processor: ProcessOlxOperations;
  private running = false;
  constructor(
    @Inject(Db) db: Db,
    @Inject(RumoOlxOperationLedger) ledger: RumoOlxOperationLedger,
    @Inject(PluginRegistry) private readonly plugins: PluginRegistry,
    @Inject(PluginNotifications) notifications: PluginNotifications,
    @Optional() @Inject(OLX_OPERATION_ADAPTER) adapter?: OlxOperationAdapter,
  ) {
    this.processor = new ProcessOlxOperations(new PostgresOlxWorkerStore(db), ledger, notifications, adapter);
  }
  onModuleInit() {
    this.timer = setInterval(() => {
      void this.tick().catch(() => undefined);
    }, 15_000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async tick() {
    if (this.running || !this.plugins.isEnabled('rumo-olx')) return;
    this.running = true;
    try {
      await this.processor.poll();
    } finally {
      this.running = false;
    }
  }
}
