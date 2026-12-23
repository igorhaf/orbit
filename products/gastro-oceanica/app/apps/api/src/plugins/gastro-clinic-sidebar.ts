import { Body, Controller, Get, HttpException, Inject, Injectable, Post, Query, Req } from '@nestjs/common';
import type { PluginDefinition } from './contract';
import type { AccessRequest } from '../access/access';
import { ExtensionRecords } from './records/records.service';
import { GastroUnitsService } from './gastro-units/units-api';

import {ClinicSidebar} from '../application/gastro-sidebar';
import type {SidebarRecord} from '../domain/gastro-sidebar';

@Injectable()
export class GastroClinicSidebarService extends ClinicSidebar {
  constructor(
    @Inject(ExtensionRecords) records: ExtensionRecords,
    @Inject(GastroUnitsService) units: GastroUnitsService,
  ) {
    super({
      units: async actor => (await units.context(actor)).units,
      patients: async (unit, actor, search) =>
        await records.list('gastro-clinic', unit, actor, search, 'patient') as SidebarRecord[],
      appointments: (actor, start, end) =>
        records.calendarWindow('gastro-clinic', 'appointment', actor, start, end, 'starts_at', 'ends_at'),
    }, (message, status) => new HttpException(message, status));
  }
}

@Controller('gastro/sidebar')
export class GastroClinicSidebarController {
  constructor(@Inject(GastroClinicSidebarService) private readonly service: GastroClinicSidebarService) {}

  private limit(value?: string) {
    const parsed = value && /^\d{1,3}$/.test(value) ? Number(value) : 8;
    return Math.min(100, Math.max(1, parsed));
  }

  @Get('recent-records') recent(@Req() req: AccessRequest, @Query('limit') limit?: string, @Query('unit') unitId?: string) {
    return this.service.recentRecords(req.orbitActor!, this.limit(limit), unitId);
  }

  @Get('upcoming-appointments') upcoming(@Req() req: AccessRequest, @Query('limit') limit?: string, @Query('unit') unitId?: string) {
    return this.service.upcomingAppointments(req.orbitActor!, this.limit(limit), unitId);
  }

  @Get('arrival-queue') arrivalQueue(@Req() req: AccessRequest, @Query('limit') limit?: string, @Query('offset') offset?: string, @Query('unit') unitId?: string) {
    const parsedOffset = offset && /^\d{1,4}$/.test(offset) ? Number(offset) : 0;
    return this.service.arrivalQueue(req.orbitActor!, Math.min(100, this.limit(limit)), Math.min(5000, parsedOffset), unitId);
  }

  @Post('patient-duplicates') patientDuplicates(@Req() req: AccessRequest, @Body() body: Record<string, unknown>) {
    const unitId = typeof body?.workspace_id === 'string' ? body.workspace_id : '';
    const cpf = typeof body?.cpf === 'string' ? body.cpf : '';
    if (!unitId) throw new HttpException('Selecione a unidade para verificar cadastros.', 400);
    return this.service.possiblePatientDuplicates(req.orbitActor!, unitId, cpf);
  }
}

const sidebarPlugin = (id: string, name: string, route: string): PluginDefinition => ({
  id,
  name,
  version: '1.0.0',
  parentPlugin: 'gastro-clinic',
  dependencies: ['gastro-clinic', 'gastro-units'],
  scope: 'workspace',
  coreCompatibility: { minVersion: '1.0.0', maxExclusive: '2.0.0', pluginApiVersion: 1 },
  description: 'Projeção de leitura da agenda clínica e dos prontuários autorizados para a navegação do Gastro.',
  handlesRoute: path => path === route
    || id === 'gastro-upcoming-appointments' && path === '/gastro/sidebar/arrival-queue'
    || id === 'gastro-recent-records' && path === '/gastro/sidebar/patient-duplicates',
  // ExtensionRecords rechecks each record against the actor and resource ACL.
  routePermission: () => null,
  capabilities: [{ id: 'read', name: 'Consultar dados clínicos', permissions: ['plugin.gastro-clinic.read'] }],
});

export const gastroRecentRecordsPlugin = sidebarPlugin('gastro-recent-records', 'Prontuários recentes', '/gastro/sidebar/recent-records');
export const gastroUpcomingAppointmentsPlugin = sidebarPlugin('gastro-upcoming-appointments', 'Próximas consultas', '/gastro/sidebar/upcoming-appointments');
