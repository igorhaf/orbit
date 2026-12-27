import {Inject,Injectable,HttpException} from '@nestjs/common';
import type {Request} from 'express';
import {Db} from '../../db';
import {FeaturesService} from '../../features';
import {PluginRegistry} from '../../execution/registries';
import {decryptVaultPayload,encryptVaultPayload} from '../../vault-crypto';
import {id as uuid} from '../../access/access';
import {VaultItemsUseCases} from '../../application/vault-items';
import {PostgresVaultItemStore} from '../../infrastructure/vault-item-store';
import {refreshVaultEnvironment} from '../../credential-store';

const fail=(message:string,code=400):never=>{throw new HttpException({message},code)};
@Injectable()
export class VaultService extends VaultItemsUseCases {
  constructor(@Inject(Db) db:Db,@Inject(FeaturesService) private features:FeaturesService,@Inject(PluginRegistry) registry:PluginRegistry){
    super(new PostgresVaultItemStore(db),{
      isEnabled:()=>registry.isEnabled('vault'),validateId:uuid,
      encrypt:encryptVaultPayload,
      decrypt:encrypted=>{try{return decryptVaultPayload(encrypted)}catch{return fail('Não foi possível abrir esta credencial.',409)}},
      reject:fail,rejectCredential:(message,status)=>{throw new HttpException(message,status)},
      unavailable:()=>{throw new HttpException('O Cofre não está disponível nesta instância.',409)},
      refreshEnvironment:refreshVaultEnvironment,
    });
  }
  user(req:Request){return this.features.user(req)}
}
