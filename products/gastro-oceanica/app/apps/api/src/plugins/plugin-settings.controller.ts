import {Body,Controller,Get,Inject,Param,Patch,Post,Req} from '@nestjs/common';
import {AccessService,type AccessRequest} from '../access/access';
import {protectedPluginSettings} from './plugin-settings-policy';
import {pluginSettingsAuthorizer,type PluginInstallationRequest} from './plugin-lifecycle';
import {PluginSettingsService,rejectPluginSettings} from './plugin-settings.service';

@Controller('plugins')
export class PluginSettingsController {
  constructor(
    @Inject(PluginSettingsService) private readonly settings: PluginSettingsService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}

  @Get('lifecycle')
  async installationCatalog(@Req() request:AccessRequest){
    await pluginSettingsAuthorizer(this.access,request)();
    return this.settings.installationCatalog(protectedPluginSettings);
  }

  @Post('lifecycle')
  changeInstallation(@Req() request:AccessRequest,@Body() body:PluginInstallationRequest={}){
    return this.settings.changeInstallation(body,pluginSettingsAuthorizer(this.access,request),protectedPluginSettings);
  }

  @Patch(':id')
  toggle(@Req() request: AccessRequest, @Param('id') id: string, @Body() body?: { enabled?: unknown }) {
    if (Object.hasOwn(protectedPluginSettings,id)) rejectPluginSettings(409,protectedPluginSettings[id]);
    return this.settings.toggle(id,body?.enabled,pluginSettingsAuthorizer(this.access,request));
  }
}
