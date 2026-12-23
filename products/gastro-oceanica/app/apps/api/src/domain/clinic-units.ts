export type Unit = {
  id: string;
  name: string;
  owner_id: string;
  is_matrix: boolean;
  is_enabled: boolean;
  archived_at: Date | null;
  created_at: Date;
  board_count: number;
  patient_count?: number;
  professional_count?: number;
};

export type RejectUnit = (message: string, status: number) => Error;
export function selectRoles(
  body: Record<string, unknown>,
  text: (value: unknown, max: number) => string,
  reject: RejectUnit,
) {
  const rawRoleIds = Array.isArray(body.role_ids) ? body.role_ids : body.role_id === undefined ? [] : [body.role_id];
  const roleIds = [...new Set(rawRoleIds.map((value) => text(value, 80)))];
  if (!roleIds.length || roleIds.length > 20) throw reject('Selecione de 1 a 20 papéis para esta unidade.', 400);
  return roleIds;
}
export function validateUnitChange(
  current: Unit,
  requestedEnabled: boolean | undefined,
  activeCount: number,
  reject: RejectUnit,
) {
  if (requestedEnabled === false && current.is_matrix) throw reject('A unidade matriz não pode ser desativada.', 409);
  if (requestedEnabled === false && current.is_enabled) {
    if (activeCount <= 1) throw reject('A última unidade ativa não pode ser desativada.', 409);
  }
}
export function eligibleMatrix(target: Unit | undefined, current: Unit | undefined, reject: RejectUnit) {
  if (!target || !target.is_enabled || target.archived_at)
    throw reject('Ative uma unidade válida antes de substituir a matriz.', 409);
  if (!current) throw reject('A unidade matriz atual não foi encontrada.', 409);
  if (current.id === target.id) throw reject('Esta unidade já é a matriz.', 409);
  return { target, current };
}
