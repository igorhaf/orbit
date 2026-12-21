import {Body,Controller,Get,HttpException,Inject,Patch,Post,Req} from '@nestjs/common';
import type {Request} from 'express';
import {FeaturesService} from '../features';
import {CloudflareTunnelPlugin} from '../adapters/cloudflare-tunnel';

@Controller('plugins/cloudflare-tunnel')
export class CloudflareTunnelController {
  constructor(@Inject(CloudflareTunnelPlugin) private plugin:CloudflareTunnelPlugin,@Inject(FeaturesService) private features:FeaturesService) {}
  private async operation<T>(run:()=>Promise<T>) {try{return await run();}catch(error){if(error instanceof HttpException)throw error;throw new HttpException(error instanceof Error&&/configura|cloudflared|token|tunnel|processo|Modo|Valor|Campo|Use |Opção|Quick|URL|Caminho/i.test(error.message)?error.message:'Operação do plugin indisponível.',409);}}
  @Get('status') status(@Req() req:Request) {const user=this.features.user(req);return this.operation(()=>this.plugin.status(user));}
  @Get('configuration') configuration(@Req() req:Request) {const user=this.features.user(req);return this.operation(()=>this.plugin.configuration(user));}
  @Patch('configuration') save(@Req() req:Request,@Body() body:Record<string,unknown>) {const user=this.features.user(req);return this.operation(()=>this.plugin.save(user,body));}
  @Post('detect') detect(@Req() req:Request) {const user=this.features.user(req);return this.operation(()=>this.plugin.action(user,'detect'));}
  @Post('validate') validate(@Req() req:Request) {const user=this.features.user(req);return this.operation(()=>this.plugin.action(user,'validate'));}
  @Post('start') start(@Req() req:Request) {const user=this.features.user(req);return this.operation(()=>this.plugin.action(user,'start'));}
  @Post('stop') stop(@Req() req:Request) {const user=this.features.user(req);return this.operation(()=>this.plugin.action(user,'stop'));}
  @Post('restart') restart(@Req() req:Request) {const user=this.features.user(req);return this.operation(()=>this.plugin.action(user,'restart'));}
}
