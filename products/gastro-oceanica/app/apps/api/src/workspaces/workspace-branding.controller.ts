import {Body,Controller,Get,Inject,Param,Post,Put,Req} from '@nestjs/common';
import type {Request} from 'express';
import type {AccessRequest} from '../access/access';
import type {BrandingInput} from '../ports/workspace-branding';
import {WorkspaceBrandingService} from '../adapters/workspace-branding';

@Controller('workspaces/:workspace/branding')
export class WorkspaceBrandingController {
  constructor(@Inject(WorkspaceBrandingService) private readonly branding: WorkspaceBrandingService) {}
  @Get() read(@Req() req: AccessRequest, @Param('workspace') workspace: string) { return this.branding.read(req.orbitActor!, workspace); }
  @Put() update(@Req() req: AccessRequest, @Param('workspace') workspace: string, @Body() body: BrandingInput) { return this.branding.update(req.orbitActor!, workspace, body); }
  @Post('domain/verify') verify(@Req() req: AccessRequest, @Param('workspace') workspace: string) { return this.branding.verify(req.orbitActor!, workspace); }
}

@Controller('public/workspace-branding')
export class PublicWorkspaceBrandingController {
  constructor(@Inject(WorkspaceBrandingService) private readonly branding: WorkspaceBrandingService) {}
  @Get('host') current(@Req() req: Request) {
    if (!req.secure) return null;
    return this.branding.publicForHost(req.hostname);
  }
}
