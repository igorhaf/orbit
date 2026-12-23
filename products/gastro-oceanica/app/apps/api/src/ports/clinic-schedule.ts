import type { Schedule } from '../domain/clinic-schedule';
export interface ClinicSchedulePort {
  workspace(unit: string): Promise<boolean>;
  patient(unit: string, patient: string): Promise<{ id: string } | null>;
  professionals(unit: string, professional: string): Promise<{ payload: Record<string, unknown> }[]>;
  schedules(unit: string, professional: string): Promise<{ payload: Schedule }[]>;
  service(unit: string, service: string): Promise<{ payload: Record<string, unknown> } | null>;
  invalidBusy(unit: string, professional: string): Promise<{ id: string } | null>;
  busy(unit: string, professional: string, now: Date, until: Date): Promise<{ starts_at: string; ends_at: string }[]>;
}
