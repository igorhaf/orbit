import {Controller,Get,Patch,Body,Req,Inject,Optional,Param} from '@nestjs/common';
import type {Request} from 'express';
import {FeaturesService} from './features';
import {PluginRegistry} from './execution/registries';
import {BackupService} from './backup-service';
import {Db} from './db';
import {environmentSettingsUseCases} from './adapters/environment-settings';
import type {EnvironmentSettingsUseCases} from './application/environment-settings';

@Controller('settings/environment')
export class EnvironmentSettingsController {
  private readonly service:EnvironmentSettingsUseCases;
  constructor(@Inject(FeaturesService) private features:FeaturesService,@Inject(PluginRegistry) plugins:PluginRegistry,@Optional() @Inject(BackupService) backups?:BackupService,@Optional() @Inject(Db) db?:Db){
    this.service=environmentSettingsUseCases(plugins,backups,db);
  }
  @Get()
  async list(@Req() req:Request){this.features.user(req);return this.service.list();}

  @Get('plugins/:id')
  async pluginSettings(@Req() req:Request,@Param('id') id:string){this.features.user(req);return this.service.pluginSettings(id);}

  @Patch()
  async update(@Req() req:Request,@Body() body:Record<string,unknown>){return this.service.update(this.features.user(req),body);}

  @Patch('plugins/:id')
  async updatePlugin(@Req() req:Request,@Param('id') id:string,@Body() body:Record<string,unknown>){return this.service.updatePlugin(this.features.user(req),id,body);}
}
