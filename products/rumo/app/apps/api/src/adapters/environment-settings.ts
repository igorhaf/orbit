import {HttpException} from '@nestjs/common';
import type {PluginRegistry} from '../execution/registries';
import type {BackupService} from '../backup-service';
import type {Db} from '../db';
import {parseVaultReference,resolveVaultReference} from '../credential-store';
import {googleRedirectUri} from '../google/redirect-uri';
import {EnvironmentSettingsUseCases} from '../application/environment-settings';
import {FileEnvironmentSettingsStore} from '../infrastructure/environment-settings-store';

export function environmentSettingsUseCases(plugins:PluginRegistry,backups?:BackupService,db?:Db){
  return new EnvironmentSettingsUseCases(new FileEnvironmentSettingsStore(),{
    plugin(id){
      try{if(!plugins.isInstalled(id))throw new Error('Not installed');return plugins.getById(id);}
      catch{throw new HttpException('Plugin não encontrado.',404);}
    },
    oauthRedirectUri(id){
      const service=id==='google_drive'?'drive':id==='google_calendar'?'calendar':id==='gmail'?'gmail':null;
      return service?googleRedirectUri(service):undefined;
    },
    isVaultReference:value=>Boolean(parseVaultReference(value)),
    resolveVaultReference:db?(value,owner)=>resolveVaultReference(db,value,owner):undefined,
    backupConfigs:backups?()=>backups.syncConfigs():undefined,
  },(message,status)=>{throw new HttpException(message,status);});
}
