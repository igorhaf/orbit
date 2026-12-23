import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  Inject,
  Injectable,
  OnModuleInit,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { Db } from '../../db';
import { AccessRequest, AccessService, id, text } from '../../access/access';

import { ClinicUnits } from '../../application/clinic-units';
import { ClinicUnitRepository } from '../../infrastructure/clinic-units';

@Injectable()
export class GastroUnitsService extends ClinicUnits implements OnModuleInit {
  constructor(
    @Inject(Db) db: Db,
    @Inject(AccessService) private readonly host: AccessService,
  ) {
    super(new ClinicUnitRepository(db), host, (message, status) => new HttpException(message, status), id, text);
  }
  onModuleInit() {
    this.host.registerPermissions(['gastro-units.read'], 'gastro-units');
    this.host.registerRoutes('/units');
  }
}
@Controller('units')
export class GastroUnitsController {
  constructor(@Inject(GastroUnitsService) private readonly service: GastroUnitsService) {}
  @Get('context') context(@Req() req: AccessRequest) {
    return this.service.context(req.orbitActor!);
  }
  @Get() list(@Req() req: AccessRequest) {
    return this.service.list(req.orbitActor!);
  }
  @Get(':id/members') members(@Req() req: AccessRequest, @Param('id') unitId: string) {
    return this.service.members(req.orbitActor!, unitId);
  }
  @Put(':id/members/:userId') addMember(
    @Req() req: AccessRequest,
    @Param('id') unitId: string,
    @Param('userId') targetId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.addMember(req.orbitActor!, unitId, targetId, body);
  }
  @Delete(':id/members/:userId') removeMember(
    @Req() req: AccessRequest,
    @Param('id') unitId: string,
    @Param('userId') targetId: string,
  ) {
    return this.service.removeMember(req.orbitActor!, unitId, targetId);
  }
  @Post() create(@Req() req: AccessRequest, @Body() body: Record<string, unknown>) {
    return this.service.create(req.orbitActor!, body);
  }
  @Post(':id/replace-matrix') replaceMatrix(@Req() req: AccessRequest, @Param('id') unitId: string) {
    return this.service.replaceMatrix(req.orbitActor!, unitId);
  }
  @Patch(':id') update(@Req() req: AccessRequest, @Param('id') unitId: string, @Body() body: Record<string, unknown>) {
    return this.service.update(req.orbitActor!, unitId, body);
  }
}
