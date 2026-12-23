export type RecordIdentity = { id: string; workspace_id: string; kind: string; state: string; revision: number };
export type CardLink = { record_id: string; card_id: string; board_id: string };
export type Phase = { id: string; label: string };
export type Model = { id: string; phase: string; name: string; description: string; checklist: string[] };
export class RecordConflict extends Error {}
export function planPhases(
  state: string,
  phases: Phase[],
  existing: { phase_id: string; list_id: string }[],
  primaryList: string,
) {
  if (!phases.length || new Set(phases.map((p) => p.id)).size !== phases.length)
    throw new RecordConflict('Configuração de fases inválida.');
  const active = phases.some((p) => p.id === state) ? state : phases[0].id;
  return phases.map((phase, position) => {
    const known = existing.find((row) => row.phase_id === phase.id);
    return {
      ...phase,
      position,
      active: phase.id === active,
      bind: !known,
      list: known?.list_id ?? (!existing.length && phase.id === active ? primaryList : undefined),
    };
  });
}
