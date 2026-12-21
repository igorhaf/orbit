import {HttpException} from '@nestjs/common';
import type {AccessRequest,AccessService} from '../access/access';
import type {Db} from '../db';
import type {PluginRegistry} from '../execution/registries';
import {assertAiCodeDevelopmentPluginCanBeEnabled} from '../execution/runtime-code-policy';
import {LegacyPluginSettingsUseCases,PluginLifecycleUseCases,restoreLifecycleSnapshot,validateLifecycleToggle} from '../application/plugin-lifecycle';
import {PostgresPluginLifecycleStore,readPluginLifecycleSnapshot} from '../infrastructure/plugin-lifecycle-store';
import type {PluginSettingsNotify} from '../ports/plugin-lifecycle';
import type {PluginInstallationRequest,ProtectedPlugins} from '../domain/plugin-installation-policy';
export {pluginInstallationCatalog,type PluginInstallationRequest} from '../domain/plugin-installation-policy';

export function rejectPluginSetting(status:number,message:string):never{throw new HttpException(message,status)}
const policy={reject:rejectPluginSetting,assertRuntimeToggle:assertAiCodeDevelopmentPluginCanBeEnabled};
function lifecycle(db:Db,registry:PluginRegistry,notify:PluginSettingsNotify){return new PluginLifecycleUseCases(new PostgresPluginLifecycleStore(db),registry,notify,policy);}
export async function restorePluginLifecycle(db:Pick<Db,'query'>,registry:PluginRegistry){return restoreLifecycleSnapshot(await readPluginLifecycleSnapshot(db),registry)}
export function validatePluginToggle(registry:PluginRegistry,runtime:string,id:string,enabled:unknown):asserts enabled is boolean{validateLifecycleToggle(registry,policy,runtime,id,enabled)}
export function pluginSettingsAuthorizer(access: AccessService, request: AccessRequest) {
  const actor = request.orbitActor;
  if (!actor) rejectPluginSetting(401, 'Faça login para continuar.');
  const token = request.headers.authorization?.replace(/^Bearer /i, '');
  if (!token) rejectPluginSetting(401, 'Faça login para continuar.');
  return async () => {
    if ((await access.authenticate(token)).id !== actor) rejectPluginSetting(403, 'Acesso não autorizado.');
    await access.require(actor, 'plugins.manage');
  };
}
export function setLegacyPluginInstallation(db:Db,registry:PluginRegistry,notify:PluginSettingsNotify,request:PluginInstallationRequest,protectedPlugins:ProtectedPlugins={}){return lifecycle(db,registry,notify).install(request,protectedPlugins)}
export function setLegacyPluginEnabled(db:Db,registry:PluginRegistry,notify:PluginSettingsNotify,id:string,enabled:boolean){return lifecycle(db,registry,notify).toggle(id,enabled)}
export class LegacyPluginSettingsService extends LegacyPluginSettingsUseCases {
  constructor(db:Db,registry:PluginRegistry,runtime:string,notify:PluginSettingsNotify){super(lifecycle(db,registry,notify),runtime)}
}
