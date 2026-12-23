import type { ReportRecord } from '../domain/gastro-reports';
export type Period = { start: string; until: string };
export interface ReportAccess {
  id(input: unknown): string;
  fail(message: string, status?: number): never;
  enabled(): boolean;
  require(user: string, permission: string, scope: 'workspace', workspaceId: string): Promise<unknown>;
  has(user: string, permission: string, scope: 'workspace', workspaceId: string): Promise<boolean>;
  read(id: string, user: string): Promise<ReportRecord | null>;
}
export interface ReportStore {
  active(workspaceId: string): Promise<boolean>;
  patients(workspaceId: string, maximumPatients: number): Promise<{ id: string }[]>;
  indicated(
    workspaceId: string,
    period: Period,
    maximumPatients: number,
  ): Promise<{ id: string; registered_on: string }[]>;
  coverage(workspaceId: string, patientIds: string[]): Promise<{ id: string; patient_id: string }[]>;
  agenda(
    workspaceId: string,
    range: Period,
    selectedProfessional: string | null,
    maximumScanned: number,
  ): Promise<{ id: string; state: string; appointment_at: string }[]>;
  professionals(workspaceId: string): Promise<{ id: string }[]>;
  appointments(
    workspaceId: string,
    period: Period,
    appointmentState: string,
    maximumScanned: number,
  ): Promise<{ id: string; appointment_at: string }[]>;
}
