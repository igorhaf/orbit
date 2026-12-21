import {Body,Controller,Get,HttpException,Inject,Patch,Req} from '@nestjs/common';
import type {Request} from 'express';
import {Db} from './db';
import {FeaturesService} from './features';
import {defaultInstanceBranding} from './branding-defaults';
import {InstanceBrandingService} from './application/instance-branding';
import {instanceBrandingStore} from './infrastructure/instance-branding-store';

@Controller('branding')
export class BrandingController {
  private readonly branding:InstanceBrandingService;
  constructor(@Inject(Db) db:Db,@Inject(FeaturesService) private features:FeaturesService){
    this.branding=new InstanceBrandingService(instanceBrandingStore(db),defaultInstanceBranding);
  }
  @Get()
  async publicBrand(){return this.branding.read()}
  @Patch()
  async update(@Req() req:Request,@Body() body:Record<string,unknown>){
    const result=await this.branding.update(this.features.user(req),body);
    if(!result.ok)throw new HttpException(result.message,result.status);
    return result.value;
  }
}
