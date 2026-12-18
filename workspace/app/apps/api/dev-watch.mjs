import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDevelopmentApiSupervisor } from './dev-watch-core.mjs';

await startDevelopmentApiSupervisor({
  apiRoot: dirname(fileURLToPath(import.meta.url)),
  includeRemoteRuns: false,
});
