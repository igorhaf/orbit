import {createRequire} from 'node:module';
import {join} from 'node:path';
import {stable} from './host-sources.mjs';
import {supervisor} from './stable-sources.mjs';

export function parser(root) {
  for (const base of new Set([root, join(root,stable.forge), join(supervisor,stable.forge)])) {
    try { return createRequire(join(base, 'package.json'))('typescript'); } catch { /* try next local installation */ }
  }
  throw new Error('TypeScript parser unavailable. Install the Forge dependencies before building the catalog.');
}
