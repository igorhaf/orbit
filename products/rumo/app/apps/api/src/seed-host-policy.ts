import {resolveRumoBrandingSeed} from './branding-defaults';
import {defaultDatabaseSeedPolicy,type DatabaseSeedPolicy} from './seed-policy';
export const databaseSeedPolicy:DatabaseSeedPolicy={...defaultDatabaseSeedPolicy,branding:{resolve:resolveRumoBrandingSeed,update:'identity'}};
