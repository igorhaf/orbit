import { selectRoles, eligibleMatrix, validateUnitChange, type RejectUnit } from '../domain/clinic-units';
import type { UnitAccess, UnitStore } from '../ports/clinic-units';
export class ClinicUnits {
  constructor(
    private store: UnitStore,
    protected access: UnitAccess,
    private reject: RejectUnit,
    private id: (value: string) => string,
    private text: (value: unknown, max?: number) => string,
  ) {}
  async context(actor: string) {
    const root = await this.access.isRootForAuthorization(actor);
    const [counts, units] = await this.store.visible(actor, root);
    const visibleUnits = units;
    if (!root && visibleUnits.length === 0) throw this.reject('Nenhuma unidade autorizada para este usuário.', 403);
    const activeUnitCount = Number(counts?.active_unit_count ?? 0);
    const soleActiveUnitId = visibleUnits.length === 1 ? visibleUnits[0].id : null;
    return { units: visibleUnits, activeUnitCount, showUnitSelector: visibleUnits.length > 1, soleActiveUnitId };
  }

  async list(actor: string) {
    await this.requireRoot(actor);
    return this.store.list();
  }
  async members(actor: string, unitId: string) {
    await this.requireRoot(actor);
    unitId = this.id(unitId).toLowerCase();
    const unit = await this.store.owner(unitId);
    if (!unit) throw this.reject('Unidade não encontrada.', 404);
    const members = await this.store.members(unitId, unit.owner_id);
    const availableUsers = await this.store.available();
    const availableRoles = (await this.access.roles()).map(({ id: roleId, name }) => ({ id: roleId, name }));
    return { members, availableUsers, availableRoles };
  }

  async addMember(actor: string, unitId: string, targetId: string, body: Record<string, unknown>) {
    await this.requireRoot(actor);
    unitId = this.id(unitId).toLowerCase();
    targetId = this.id(targetId).toLowerCase();
    const roleIds = selectRoles(body, this.text, this.reject);
    await this.store.transaction(false, async (tx) => {
      const unit = await tx.unit(unitId);
      if (!unit) throw this.reject('Unidade não encontrada.', 404);
      const target = await tx.target(targetId);
      if (!target || target.disabled) throw this.reject('Usuário não encontrado ou desativado.', 404);
      if (target.is_root) throw this.reject('A conta ROOT é protegida.', 403);
      const roles = await tx.roles(roleIds);
      if (roles.length !== roleIds.length) throw this.reject('Um ou mais papéis não existem.', 400);
      await tx.assign(unitId, targetId, roleIds);
    });
    this.access.revoke(targetId);
    await this.access.audit(actor, 'gastro.unit.member.updated', `${unitId}:${targetId}`, {
      type: 'workspace',
      id: unitId,
    });
    return { ok: true };
  }

  async removeMember(actor: string, unitId: string, targetId: string) {
    await this.requireRoot(actor);
    unitId = this.id(unitId).toLowerCase();
    targetId = this.id(targetId).toLowerCase();
    await this.store.transaction(false, async (tx) => {
      const unit = await tx.unit(unitId);
      if (!unit) throw this.reject('Unidade não encontrada.', 404);
      if (unit.owner_id === targetId) throw this.reject('O proprietário da unidade não pode ser removido.', 409);
      await tx.remove(unitId, targetId);
    });
    this.access.revoke(targetId);
    await this.access.audit(actor, 'gastro.unit.member.removed', `${unitId}:${targetId}`, {
      type: 'workspace',
      id: unitId,
    });
    return { ok: true };
  }

  async create(actor: string, body: Record<string, unknown>) {
    await this.requireRoot(actor);
    const name = this.text(body.name);
    const row = await this.store.transaction(true, (tx) => tx.create(actor, name));
    await this.access.audit(actor, 'gastro.unit.created', row.id);
    return row;
  }

  async replaceMatrix(actor: string, targetId: string) {
    await this.requireRoot(actor);
    targetId = this.id(targetId).toLowerCase();
    return this.store.transaction(true, async (tx) => {
      const { target, current } = eligibleMatrix(await tx.unit(targetId), await tx.matrix(), this.reject);
      const previousId = current.id;
      const scopedGrants = await tx.grants(previousId);
      if (scopedGrants > 0)
        throw this.reject(
          'A matriz atual tem papéis de acesso vinculados. Revise esses acessos antes de substituí-la.',
          409,
        );
      if (await tx.hasLinks(previousId))
        throw this.reject(
          'A matriz atual contém dados ou acessos vinculados. Transfira-os antes de substituí-la.',
          409,
        );
      const movedBoards = await tx.replace(actor, previousId, target.id);
      return { ok: true, matrix_unit_id: targetId, retired_unit_id: previousId, moved_boards: movedBoards };
    });
  }

  async update(actor: string, unitId: string, body: Record<string, unknown>) {
    await this.requireRoot(actor);
    unitId = this.id(unitId).toLowerCase();
    if (body.is_enabled !== undefined && typeof body.is_enabled !== 'boolean')
      throw this.reject('Estado inválido.', 400);
    const name = body.name === undefined ? null : this.text(body.name);
    const requestedEnabled = body.is_enabled as boolean | undefined;
    const row = await this.store.transaction(true, async (tx) => {
      const current = await tx.unit(unitId);
      if (!current) throw this.reject('Unidade não encontrada.', 404);
      const count = requestedEnabled === false && current.is_enabled && !current.is_matrix ? await tx.activeCount() : 0;
      validateUnitChange(current, requestedEnabled, count, this.reject);
      return tx.update(unitId, name, requestedEnabled);
    });
    await this.access.audit(actor, 'gastro.unit.updated', unitId);
    return row;
  }

  async resolveSoleActiveUnit(actor: string) {
    const units = await this.store.active();
    if (units.length !== 1) throw this.reject('Selecione uma unidade para continuar.', 409);
    const unitId = units[0].id;
    const root = await this.access.isRootForAuthorization(actor);
    if (!root && !(await this.store.authorized(unitId, actor))) {
      throw this.reject('Unidade não encontrada ou sem acesso.', 404);
    }
    return unitId;
  }

  private async requireRoot(actor: string) {
    if (!(await this.access.isRootForAuthorization(actor)))
      throw this.reject('Somente ROOT pode administrar unidades.', 403);
  }
}
