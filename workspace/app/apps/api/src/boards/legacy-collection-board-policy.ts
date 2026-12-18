import type { AccessService } from '../access/access';
import type { Db } from '../db';
import type { PluginRegistry } from '../execution/registries';

/** Keep persisted legacy collection boards inaccessible after the feature is retired. */
export function installLegacyCollectionBoardPolicy(db: Db, registry: PluginRegistry, access: AccessService) {
  access.registerBoardPolicy(async (boardId, user, permission, snapshot) => {
    const board = snapshot || await db.one<{ is_collection: boolean }>('SELECT is_collection FROM boards WHERE id=$1', [boardId]);
    if (!board?.is_collection) return true;
    return registry.isEnabled('collections') && access.has(user, `plugin.collections.${permission === 'boards.write' ? 'write' : 'read'}`);
  },'native-editorial-scope');
}
