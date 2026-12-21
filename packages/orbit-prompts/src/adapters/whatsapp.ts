import { Injectable, Inject, Optional, Logger, HttpException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Db } from '../db';
import { FeaturesService } from '../features';
import { AI_TEXT, type TextAssistance } from '../plugins/ai-port';
import { SecretVault } from '../secrets';
import { PluginRegistry } from '../execution/registries';
import {
  INTEGRATION_OBSERVER,
  observedJsonRequest,
  type IntegrationObserver,
} from '../plugins/integration-observation';
import { WhatsAppAssistant } from '../application/whatsapp';
import { PostgresWhatsAppStore } from '../infrastructure/whatsapp';
import { PLUGIN_ID } from '../domain/whatsapp';
import { META_WHATSAPP_OPERATIONS, type MetaWhatsAppOperations } from '../ports/whatsapp';
@Injectable()
export class MetaWhatsAppAssistantService extends WhatsAppAssistant implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private cleanupTimer?: NodeJS.Timeout;
  private readonly repository: PostgresWhatsAppStore;
  constructor(
    @Inject(Db) db: Db,
    @Inject(SecretVault) vault: SecretVault,
    @Inject(AI_TEXT) ai: TextAssistance,
    @Inject(PluginRegistry) plugins: PluginRegistry,
    @Inject(FeaturesService) features: FeaturesService,
    @Inject(META_WHATSAPP_OPERATIONS) operations: MetaWhatsAppOperations,
    @Optional() @Inject(INTEGRATION_OBSERVER) observer?: IntegrationObserver,
  ) {
    const repository = new PostgresWhatsAppStore(db);
    const logger = new Logger('MetaWhatsAppAssistant');
    super(
      repository,
      {
        enabled: () => plugins.isEnabled(PLUGIN_ID),
        open: (value) => vault.open(value),
        seal: (config) => vault.seal(config),
        canAssist: async (actor) => Boolean(await features.access?.has(actor, 'ai.write')),
        canWrite: async (board, actor) => Boolean(await features.access?.boardPermission(board, actor, 'boards.write')),
        complete: (prompt, user) =>
          ai.complete(prompt, undefined, 'low', {
            actorId: user,
            kind: 'assistant',
            title: 'Assistente WhatsApp',
            sensitiveContent: true,
          }),
        warn: () => logger.warn('meta_whatsapp_message_processing_failed'),
        fail: (message, status = 400) => {
          throw new HttpException(message, status);
        },
        verifyToken: (token, expected) =>
          Buffer.byteLength(token) === Buffer.byteLength(expected) &&
          timingSafeEqual(Buffer.from(token), Buffer.from(expected)),
        signed: (body, signature, key) => {
          const expected = createHmac('sha256', key).update(body).digest();
          const supplied = Buffer.from(signature.slice(7), 'hex');
          return supplied.length === expected.length && timingSafeEqual(supplied, expected);
        },
        async graph(config, to, payload) {
          return observedJsonRequest(
            observer,
            'meta_whatsapp',
            `https://graph.facebook.com/${config.apiVersion}/${encodeURIComponent(config.phoneNumberId)}/messages`,
            {
              method: 'POST',
              headers: { authorization: `Bearer ${config.accessToken}`, 'content-type': 'application/json' },
              body: JSON.stringify({ messaging_product: 'whatsapp', to: to.replace(/^\+/, ''), ...payload }),
              signal: AbortSignal.timeout(10000),
            },
            async (response, json) => {
              if (!response.ok) throw new Error(`meta_graph_http_${response.status}`);
              return (await json()) as { messages?: Array<{ id?: string }> };
            },
            { sensitive: true },
          );
        },
      },
      operations,
    );
    this.repository = repository;
  }
  onModuleInit() {
    void this.repository.recover().catch(() => undefined);
    this.timer = setInterval(() => {
      void this.drain().catch(() => undefined);
      void this.sendDueReminders().catch(() => undefined);
    }, 5000);
    this.timer.unref();
    this.cleanupTimer = setInterval(() => void this.repository.cleanup().catch(() => undefined), 24 * 3600000);
    this.cleanupTimer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }
}
