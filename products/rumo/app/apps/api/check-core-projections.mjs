import { existsSync, readFileSync } from 'node:fs';

const files = [
  'execution/editorial-authorization-generation.ts',
  'execution/editorial-plugin-settings-writer.ts',
  'execution/editorial-plugin-settings-orchestration.ts',
  'execution/editorial-plugin-settings-recovery.ts',
  'access/management.ts',
];

const here = new URL('.', import.meta.url);
// A separate checkout must validate against Core from the same stage.
const product = new URL('../../../', here);
const separate = /\/products\/(dev|hom)\/[^/]+\/$/.test(product.pathname)
  || existsSync(new URL('.git', product));
const source = separate
  ? new URL('../core/src/', product)
  : new URL('../../../../../packages/orbit-core/src/', here);
for (const filename of files) {
  const canonical = new URL(filename, source);
  const projection = new URL('src/' + filename, here);
  try {
    if (readFileSync(canonical).equals(readFileSync(projection))) continue;
    console.error(`DEV Core projection differs: ${filename}`);
  } catch {
    console.error(`DEV Core projection or canonical source missing: ${filename}`);
  }
  process.exitCode = 1;
}
