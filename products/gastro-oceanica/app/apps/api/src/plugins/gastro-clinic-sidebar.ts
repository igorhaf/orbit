import { Body, Controller, Get, HttpException, Inject, Injectable, Post, Query, Req } from '@nestjs/common';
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

const clinicTimezone = 'America/Recife';
const clinicDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: clinicTimezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function clinicDateParts(value: Date) {
  return Object.fromEntries(clinicDateFormatter.formatToParts(value).map(part => [part.type, part.value]));
}

function clinicLocalMidnight(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const desired = Date.UTC(year!, month! - 1, day!);
  let instant = desired;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = clinicDateParts(new Date(instant));
    const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    instant += desired - represented;
  }
  return new Date(instant);
}

function shiftClinicDate(date: string, days: number) {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(Date.UTC(year!, month! - 1, day! + days));
  return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
}

function validCpf(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!/^\d{11}$/.test(digits) || /^([0-9])\1{10}$/.test(digits)) return false;
  const checkDigit = (base: string, weight: number) => {
    const sum = [...base].reduce((total, digit, index) => total + Number(digit) * (weight - index), 0);
    const remainder = sum % 11;
    return remainder < 2 ? 0 : 11 - remainder;
  };
  return checkDigit(digits.slice(0, 9), 10) === Number(digits[9])
    && checkDigit(digits.slice(0, 10), 11) === Number(digits[10]);
}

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

  async arrivalQueue(actor: string, requestedLimit: number, requestedOffset: number, requestedUnitId?: string) {
    const units = await this.visibleUnits(actor, requestedUnitId);
    const allowedUnits = new Map(units.map(unit => [unit.id, unit.name]));
    const todayParts = clinicDateParts(new Date());
    const today = `${todayParts.year}-${todayParts.month}-${todayParts.day}`;
    const start = clinicLocalMidnight(today);
    const end = clinicLocalMidnight(shiftClinicDate(today, 1));
    const records = await this.records.calendarWindow('gastro-clinic', 'appointment', actor, start, end, 'starts_at', 'ends_at');
    const waiting = records
      .filter(record => allowedUnits.has(record.workspaceId) && record.state === 'waiting')
      .sort((left, right) => Date.parse(left.start) - Date.parse(right.start));
    return {
      date: today,
      total: waiting.length,
      rows: waiting.slice(requestedOffset, requestedOffset + requestedLimit).map(record => ({
        id: record.id, workspaceId: record.workspaceId, startsAt: record.start, endsAt: record.end,
        state: record.state, unitName: allowedUnits.get(record.workspaceId) || '',
      })),
    };
  }

  async possiblePatientDuplicates(actor: string, requestedUnitId: string, cpf: string) {
    const digits = typeof cpf === 'string' ? cpf.replace(/\D/g, '') : '';
    if (!validCpf(digits)) throw new HttpException('Informe um CPF válido para verificar possível duplicidade.', 400);
    const units = await this.visibleUnits(actor, requestedUnitId);
    const matches: Array<{ recordId: string; workspaceId: string; title: string }> = [];
    let truncated = false;
    for (const unit of units) {
      const records = await this.records.list('gastro-clinic', unit.id, actor, digits, 'patient') as SidebarRecord[];
      truncated ||= records.length >= 100;
      for (const record of records) {
        const candidateCpf = typeof record.payload?.cpf === 'string' ? record.payload.cpf.replace(/\D/g, '') : '';
        if (candidateCpf !== digits) continue;
        matches.push({
          recordId: record.id,
          workspaceId: record.workspace_id,
          title: typeof record.payload?.display_name === 'string' && record.payload.display_name.trim() ? record.payload.display_name : record.title,
        });
      }
    }
    return { matches, truncated };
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
  capabilities: [{ id: 'read', name: `Consultar ${name.toLocaleLowerCase('pt-BR')}`, permissions: ['plugin.gastro-clinic.read'] }],
});

export const gastroRecentRecordsPlugin = sidebarPlugin('gastro-recent-records', 'Prontuários recentes', '/gastro/sidebar/recent-records');
export const gastroUpcomingAppointmentsPlugin = sidebarPlugin('gastro-upcoming-appointments', 'Próximas consultas', '/gastro/sidebar/upcoming-appointments');
