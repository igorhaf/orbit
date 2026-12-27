import {join} from 'node:path';
import {readStableRoots,supervisor} from './stable-sources.mjs';

export const stable=readStableRoots(supervisor);
export const forgePackage=join(supervisor,stable.forge,'package.json');
export const forgeApi=join(supervisor,stable.forge,'apps/api/package.json');
export const workspaceApi=join(supervisor,stable.workspace,'apps/api/package.json');
export const coreSource=join(supervisor,stable.core,'src');
export const architectureProjection=stable.workspace+'/apps/web/public/architecture-registry.json';
