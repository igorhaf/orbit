import { createHash } from 'node:crypto';
import { HttpException, Inject, Injectable, OnModuleInit, Optional } from '@nestjs/common';
import { AccessService } from '../../access/access';
import { Db } from '../../db';
import { PluginRegistry } from '../../execution/registries';
import { AI_UNTRUSTED_TEXT, type UntrustedTextAssistance } from '../ai-port';
import {
  canonicalCrawlUrl,
  fetchPublicPage,
  MAX_SPIDER_DEPTH,
  MAX_SPIDER_PAGES,
  parsePublicDocument,
  redactSensitiveText,
  resolvePublicHttpTarget,
} from './crawler';
import { INTEGRATION_OBSERVER, type IntegrationObserver } from '../integration-observation';
import { EXTERNAL_PROJECT_SPIDER_ID } from './definition';
const fail = (message: string, status = 400): never => {
  throw new HttpException({ message }, status);
};
import { SpiderOperations } from '../../application/external-spider';
import { PostgresSpider } from '../../infrastructure/external-spider';
@Injectable()
export class ExternalProjectSpiderService extends SpiderOperations implements OnModuleInit {
  constructor(
    @Inject(Db) db: Db,
    @Inject(AccessService) access: AccessService,
    @Inject(PluginRegistry) plugins: PluginRegistry,
    @Inject(AI_UNTRUSTED_TEXT) ai: UntrustedTextAssistance,
    @Optional() @Inject(INTEGRATION_OBSERVER) observer?: IntegrationObserver,
  ) {
    super(new PostgresSpider(db), {
      fail,
      pluginId: EXTERNAL_PROJECT_SPIDER_ID,
      maxDepth: MAX_SPIDER_DEPTH,
      maxPages: MAX_SPIDER_PAGES,
      isEnabled: (id) => plugins.isEnabled(id),
      getById: (id) => plugins.getById(id),
      require: (...args) => access.require(...args),
      audit: (...args) => access.audit(...args),
      resolve: resolvePublicHttpTarget,
      canonical: canonicalCrawlUrl,
      async readPage(url, hostname) {
        const response = await fetchPublicPage(url, hostname, { observer });
        return {
          ...parsePublicDocument(response.body, response.url),
          url: response.url,
          status: response.status,
          digest: createHash('sha256').update(response.body).digest('hex'),
        };
      },
      fingerprint: (value) => createHash('sha256').update(value).digest('hex').slice(0, 16),
      available: () => ai.isAvailable(),
      redact: (value) => redactSensitiveText(value).text,
      draft: (prompt, userId) =>
        ai.completeUntrustedText(prompt, undefined, 'low', {
          actorId: userId,
          kind: 'plugin',
          title: 'Rascunhos de rastreio iClinic',
        }),
    });
  }
}
