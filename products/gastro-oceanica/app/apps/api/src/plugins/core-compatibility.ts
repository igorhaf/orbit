import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {assertCompatibleCore,type CoreCompatibility,type CoreApiIdentity} from '../domain/core-compatibility-policy';
export {inheritedCoreCompatibility,type CoreCompatibility} from '../domain/core-compatibility-policy';
export const coreVersion=JSON.parse(readFileSync(resolve(__dirname,'../../core-version.json'),'utf8')) as CoreApiIdentity;
export function assertCoreCompatibility(plugin:{id:string;coreCompatibility?:CoreCompatibility},core=coreVersion){return assertCompatibleCore(plugin,core);}
