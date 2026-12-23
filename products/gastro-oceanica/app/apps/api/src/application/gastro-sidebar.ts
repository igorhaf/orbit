import { clinicDay, validCpf, patientTitle } from '../domain/gastro-sidebar';
import type { ClinicSidebarPort } from '../ports/gastro-sidebar';
export class ClinicSidebar {
  constructor(
    private source: ClinicSidebarPort,
    private reject: (message: string, status: number) => Error,
    private now = () => new Date(),
  ) {}
  private async visibleUnits(actor: string, requestedUnitId?: string) {
    const units = await this.source.units(actor);
    if (requestedUnitId && !units.some((unit) => unit.id === requestedUnitId))
      throw this.reject('Unidade não encontrada ou sem acesso.', 403);
    return requestedUnitId ? units.filter((unit) => unit.id === requestedUnitId) : units;
  }

  async recentRecords(actor: string, requestedLimit: number, requestedUnitId?: string) {
    const units = await this.visibleUnits(actor, requestedUnitId);
    const results: Array<{
      id: string;
      workspaceId: string;
      title: string;
      state: string;
      updatedAt: string;
      unitName: string;
    }> = [];
    for (const unit of units) {
      const records = await this.source.patients(unit.id, actor, '');
      for (const record of records) {
        if (record.workspace_id !== unit.id) continue;
        results.push({
          id: record.id,
          workspaceId: record.workspace_id,
          title: patientTitle(record),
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
    const allowedUnits = new Map(units.map((unit) => [unit.id, unit.name]));
    const start = this.now();
    const end = new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
    const records = units.length ? await this.source.appointments(actor, start, end) : [];
    return records
      .filter(
        (record) =>
          allowedUnits.has(record.workspaceId) && ['scheduled', 'confirmed', 'waiting'].includes(record.state),
      )
      .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
      .slice(0, requestedLimit)
      .map((record) => ({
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
    const allowedUnits = new Map(units.map((unit) => [unit.id, unit.name]));
    const { today, start, end } = clinicDay(this.now());
    const records = units.length ? await this.source.appointments(actor, start, end) : [];
    const waiting = records
      .filter((record) => allowedUnits.has(record.workspaceId) && record.state === 'waiting')
      .sort((left, right) => Date.parse(left.start) - Date.parse(right.start));
    return {
      date: today,
      total: waiting.length,
      rows: waiting.slice(requestedOffset, requestedOffset + requestedLimit).map((record) => ({
        id: record.id,
        workspaceId: record.workspaceId,
        startsAt: record.start,
        endsAt: record.end,
        state: record.state,
        unitName: allowedUnits.get(record.workspaceId) || '',
      })),
    };
  }

  async possiblePatientDuplicates(actor: string, requestedUnitId: string, cpf: string) {
    const digits = typeof cpf === 'string' ? cpf.replace(/\D/g, '') : '';
    if (!validCpf(digits)) throw this.reject('Informe um CPF válido para verificar possível duplicidade.', 400);
    const units = await this.visibleUnits(actor, requestedUnitId);
    const matches: Array<{ recordId: string; workspaceId: string; title: string }> = [];
    let truncated = false;
    for (const unit of units) {
      const records = await this.source.patients(unit.id, actor, digits);
      truncated ||= records.length >= 100;
      for (const record of records) {
        if (record.workspace_id !== unit.id) continue;
        const candidateCpf = typeof record.payload?.cpf === 'string' ? record.payload.cpf.replace(/\D/g, '') : '';
        if (candidateCpf !== digits) continue;
        matches.push({
          recordId: record.id,
          workspaceId: record.workspace_id,
          title: patientTitle(record),
        });
      }
    }
    return { matches, truncated };
  }
}
