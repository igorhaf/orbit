import {createRequire} from 'node:module';
import {join,resolve} from 'node:path';

export function parser(root) {
  for (const base of new Set([root, join(root, 'forge/app'), resolve(import.meta.dirname, '../../forge/app')])) {
    try { return createRequire(join(base, 'package.json'))('typescript'); } catch { /* try next local installation */ }
  }
  throw new Error('TypeScript parser unavailable. Run npm install in forge/app before building the catalog.');
}
