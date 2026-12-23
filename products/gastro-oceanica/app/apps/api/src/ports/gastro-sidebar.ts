import type { SidebarRecord } from '../domain/gastro-sidebar';
export interface ClinicSidebarPort {
  units(actor: string): Promise<{ id: string; name: string }[]>;
  patients(unit: string, actor: string, search: string): Promise<SidebarRecord[]>;
  appointments(
    actor: string,
    start: Date,
    end: Date,
  ): Promise<{ id: string; workspaceId: string; state: string; start: string; end: string }[]>;
}
