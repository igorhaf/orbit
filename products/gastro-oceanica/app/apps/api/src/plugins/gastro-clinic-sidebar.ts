import { Controller, Get, HttpException, Inject, Injectable, Query, Req } from '@nestjs/common';
import type { PluginDefinition } from './contract';
import type { AccessRequest } from '../access/access';
import { ExtensionRecords } from './records/records.service';
import { GastroUnitsService } from './gastro-units/units-api';

type SidebarRecord = {
  id: string;
  workspace_id: string;
  title: string;
  state: string;
  created_at?: string;
  updated_at?: string;
  payload?: Record<string, unknown>;
};

@Injectable()
export class GastroClinicSidebarService {
  constructor(
    @Inject(ExtensionRecords) private readonly records: ExtensionRecords,
    @Inject(GastroUnitsService) private readonly units: GastroUnitsService,
  ) {}

  private async visibleUnits(actor: string, requestedUnitId?: string) {
    const { units } = await this.units.context(actor);
    if (requestedUnitId && !units.some(unit => unit.id === requestedUnitId))
      throw new HttpException('Unidade não encontrada ou sem acesso.', 403);
    return requestedUnitId ? units.filter(unit => unit.id === requestedUnitId) : units;
  }

  async recentRecords(actor: string, requestedLimit: number, requestedUnitId?: string) {
    const units = await this.visibleUnits(actor, requestedUnitId);
    const results: Array<{ id: string; workspaceId: string; title: string; state: string; updatedAt: string; unitName: string }> = [];
    for (const unit of units) {
      const records = await this.records.list('gastro-clinic', unit.id, actor, '', 'patient');
      for (const record of records as SidebarRecord[]) {
        results.push({
          id: record.id,
          workspaceId: record.workspace_id,
          title: typeof record.payload?.display_name === 'string' && record.payload.display_name.trim()
            ? record.payload.display_name
            : record.title,
          state: record.state,
          updatedAt: record.updated_at || record.created_at || '',
          unitName: unit.name,
        });
      }
    }
    return results
      .sort((a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0))
      .slice(0, requestedLimit);
  }

  async upcomingAppointments(actor: string, requestedLimit: number, requestedUnitId?: string) {
    const units = await this.visibleUnits(actor, requestedUnitId);
    const allowedUnits = new Map(units.map(unit => [unit.id, unit.name]));
    const start = new Date();
    const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
    const records = await this.records.calendarWindow('gastro-clinic', 'appointment', actor, start, end, 'starts_at', 'ends_at');
    return records
      .filter(record => allowedUnits.has(record.workspaceId) && ['scheduled', 'confirmed', 'waiting'].includes(record.state))
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
      .slice(0, requestedLimit)
      .map(record => ({
        id: record.id,
        workspaceId: record.workspaceId,
        startsAt: record.start,
        endsAt: record.end,
        state: record.state,
        unitName: allowedUnits.get(record.workspaceId) || '',
      }));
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
  handlesRoute: path => path === route,
  // ExtensionRecords rechecks each record against the actor and resource ACL.
  routePermission: () => null,
  capabilities: [{ id: 'read', name: `Consultar ${name.toLocaleLowerCase('pt-BR')}`, permissions: ['plugin.gastro-clinic.read'] }],
});

export const gastroRecentRecordsPlugin = sidebarPlugin('gastro-recent-records', 'Prontuários recentes', '/gastro/sidebar/recent-records');
export const gastroUpcomingAppointmentsPlugin = sidebarPlugin('gastro-upcoming-appointments', 'Próximas consultas', '/gastro/sidebar/upcoming-appointments');
