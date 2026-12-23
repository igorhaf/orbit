import { Controller, Get, HttpException, Inject, Injectable, Param, Query, Req } from '@nestjs/common';
import type { AccessRequest } from './access/access';
import { AccessService, id } from './access/access';
import { Db } from './db';
import { PluginRegistry } from './execution/registries';

import { ClinicScheduleRepository } from './infrastructure/clinic-schedule';
import { suggestSlot } from './application/clinic-schedule';
export { nextFreeSlot } from './domain/clinic-schedule';

const fail = (message: string, status = 400): never => {
  throw new HttpException(message, status);
};
@Injectable()
export class GastroClinicSchedulingService {
  constructor(
    @Inject(Db) private readonly db: Db,
    @Inject(AccessService) private readonly access: AccessService,
    @Inject(PluginRegistry) private readonly plugins: PluginRegistry,
  ) {}

  async nextFreeSlot(workspaceId: string, user: string, patientId: string, professionalId: string, serviceId: string) {
    id(workspaceId);
    id(patientId);
    id(professionalId);
    id(serviceId);
    if (!this.plugins.isEnabled('gastro-clinic')) fail('O plugin da agenda está desativado.', 409);
    await this.access.require(user, 'plugin.gastro-clinic.appointment.write', 'workspace', workspaceId);
    return suggestSlot(new ClinicScheduleRepository(this.db), fail, workspaceId, patientId, professionalId, serviceId);
  }
}

@Controller('gastro-clinic')
export class GastroClinicSchedulingController {
  constructor(@Inject(GastroClinicSchedulingService) private readonly scheduling: GastroClinicSchedulingService) {}
  @Get('workspaces/:workspace/next-free-slot') nextFreeSlot(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('patient_id') patientId: string,
    @Query('professional_id') professionalId: string,
    @Query('service_id') serviceId: string,
  ) {
    if (!patientId || !professionalId || !serviceId)
      fail('Selecione uma pessoa atendida, um profissional e um procedimento/serviço antes de sugerir horário.');
    return this.scheduling.nextFreeSlot(workspace, String(req.orbitUser), patientId, professionalId, serviceId);
  }
}
