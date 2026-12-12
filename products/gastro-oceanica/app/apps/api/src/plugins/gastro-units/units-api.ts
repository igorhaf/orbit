import { Body, Controller, Delete, Get, HttpException, Inject, Injectable, OnModuleInit, Param, Patch, Post, Put, Req } from '@nestjs/common';
import { Db } from '../../db';
import { AccessRequest, AccessService, id, text } from '../../access/access';

type Unit = { id: string; name: string; owner_id: string; is_matrix: boolean; is_enabled: boolean; archived_at: Date | null; created_at: Date; board_count: number; patient_count?: number; professional_count?: number };

@Injectable()
export class GastroUnitsService implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Inject(AccessService) private readonly access: AccessService) {}

  onModuleInit() {
    this.access.registerPermissions(['gastro-units.read'], 'gastro-units');
    this.access.registerRoutes('/units');
  }

  async context(actor: string) {
    const root = await this.access.isRootForAuthorization(actor);
    const [counts, units] = await Promise.all([
      this.db.one<{ active_unit_count: number }>('SELECT count(*)::int AS active_unit_count FROM workspaces WHERE is_enabled AND archived_at IS NULL'),
      this.db.query<Unit>(`SELECT w.id,w.name,w.owner_id,w.is_matrix,w.is_enabled,w.archived_at,w.created_at,
        (SELECT count(*)::int FROM boards WHERE workspace_id=w.id) AS board_count
        FROM workspaces w WHERE w.is_enabled AND w.archived_at IS NULL
        AND ($2::boolean OR w.owner_id=$1 OR EXISTS(SELECT 1 FROM workspace_members m WHERE m.user_id=$1 AND m.workspace_id=w.id))
        ORDER BY w.is_matrix DESC,w.created_at,w.id`, [actor, root]),
    ]);
    const visibleUnits = units;
    if (!root && visibleUnits.length === 0) throw new HttpException('Nenhuma unidade autorizada para este usuário.', 403);
    const activeUnitCount = Number(counts?.active_unit_count ?? 0);
    const soleActiveUnitId = visibleUnits.length === 1 ? visibleUnits[0].id : null;
    return { units: visibleUnits, activeUnitCount, showUnitSelector: visibleUnits.length > 1, soleActiveUnitId };
  }

  async list(actor: string) {
    await this.requireRoot(actor);
    return this.db.query<Unit>(`SELECT w.id,w.name,w.owner_id,w.is_matrix,w.is_enabled,w.archived_at,w.created_at,
      (SELECT count(*)::int FROM boards WHERE workspace_id=w.id) AS board_count,
      (SELECT count(*)::int FROM extension_records r WHERE r.workspace_id=w.id AND r.plugin_id='gastro-clinic' AND r.kind='patient') AS patient_count,
      (SELECT count(*)::int FROM extension_records r WHERE r.workspace_id=w.id AND r.plugin_id='gastro-clinic' AND r.kind='professional' AND r.state='active') AS professional_count
      FROM workspaces w ORDER BY w.is_matrix DESC,w.created_at,w.id`);
  }

  async members(actor: string, unitId: string) {
    await this.requireRoot(actor); id(unitId);
    const unit = await this.db.one<{ id: string; owner_id: string }>('SELECT id,owner_id FROM workspaces WHERE id=$1', [unitId]);
    if (!unit) throw new HttpException('Unidade não encontrada.', 404);
    const members = await this.db.query(`SELECT u.id AS user_id,u.name,u.email,
      COALESCE(array_agg(DISTINCT g.role_id ORDER BY g.role_id) FILTER (WHERE g.role_id IS NOT NULL),'{}'::text[]) AS role_ids
      FROM users u LEFT JOIN workspace_members m ON m.user_id=u.id AND m.workspace_id=$1
      LEFT JOIN access_grants g ON g.user_id=u.id AND g.scope_type='workspace' AND g.scope_id=$1
      WHERE (m.user_id IS NOT NULL OR u.id=$2) AND NOT u.disabled
      GROUP BY u.id ORDER BY u.name`, [unitId, unit.owner_id]);
    const availableUsers = await this.db.query('SELECT id,name,email FROM users WHERE NOT disabled AND NOT is_root ORDER BY name');
    const availableRoles = (await this.access.roles()).map(({ id: roleId, name }) => ({ id: roleId, name }));
    return { members, availableUsers, availableRoles };
  }

  async addMember(actor: string, unitId: string, targetId: string, body: Record<string, unknown>) {
    await this.requireRoot(actor); id(unitId); id(targetId);
    const rawRoleIds = Array.isArray(body.role_ids) ? body.role_ids : body.role_id === undefined ? [] : [body.role_id];
    const roleIds = [...new Set(rawRoleIds.map(value => text(value, 80)))];
    if (!roleIds.length || roleIds.length > 20) throw new HttpException('Selecione de 1 a 20 papéis para esta unidade.', 400);
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const unit = (await client.query<{ id: string }>('SELECT id FROM workspaces WHERE id=$1 FOR UPDATE', [unitId])).rows[0];
      if (!unit) throw new HttpException('Unidade não encontrada.', 404);
      const target = (await client.query<{ id: string; is_root: boolean; disabled: boolean }>('SELECT id,is_root,disabled FROM users WHERE id=$1 FOR UPDATE', [targetId])).rows[0];
      if (!target || target.disabled) throw new HttpException('Usuário não encontrado ou desativado.', 404);
      if (target.is_root) throw new HttpException('A conta ROOT é protegida.', 403);
      const roles = (await client.query<{ id: string }>('SELECT id FROM access_roles WHERE id=ANY($1::text[])', [roleIds])).rows;
      if (roles.length !== roleIds.length) throw new HttpException('Um ou mais papéis não existem.', 400);
      await client.query('INSERT INTO workspace_members(workspace_id,user_id,can_manage) VALUES($1,$2,false) ON CONFLICT(workspace_id,user_id) DO NOTHING', [unitId, targetId]);
      await client.query('UPDATE users SET session_version=session_version+1 WHERE id=$1', [targetId]);
      await client.query("DELETE FROM access_grants WHERE user_id=$1 AND scope_type='workspace' AND scope_id=$2", [targetId, unitId]);
      for (const role of roles) await client.query("INSERT INTO access_grants(user_id,role_id,scope_type,scope_id) VALUES($1,$2,'workspace',$3)", [targetId, role.id, unitId]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK'); throw error;
    } finally { client.release(); }
    this.access.revoke(targetId);
    await this.access.audit(actor, 'gastro.unit.member.updated', `${unitId}:${targetId}`, { type: 'workspace', id: unitId });
    return { ok: true };
  }

  async removeMember(actor: string, unitId: string, targetId: string) {
    await this.requireRoot(actor); id(unitId); id(targetId);
    const client = await this.db.pool.connect();
    try {
      await client.query('BEGIN');
      const unit = (await client.query<{ id: string; owner_id: string }>('SELECT id,owner_id FROM workspaces WHERE id=$1 FOR UPDATE', [unitId])).rows[0];
      if (!unit) throw new HttpException('Unidade não encontrada.', 404);
      if (unit.owner_id === targetId) throw new HttpException('O proprietário da unidade não pode ser removido.', 409);
      await client.query('UPDATE users SET session_version=session_version+1 WHERE id=$1', [targetId]);
      await client.query('DELETE FROM workspace_members WHERE workspace_id=$1 AND user_id=$2', [unitId, targetId]);
      await client.query("DELETE FROM access_grants WHERE user_id=$1 AND scope_type='workspace' AND scope_id=$2", [targetId, unitId]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK'); throw error;
    } finally { client.release(); }
    this.access.revoke(targetId);
    await this.access.audit(actor, 'gastro.unit.member.removed', `${unitId}:${targetId}`, { type: 'workspace', id: unitId });
    return { ok: true };
  }

  async create(actor: string, body: Record<string, unknown>) {
    await this.requireRoot(actor);
    const name = text(body.name);
    const client = await this.db.pool.connect();
    let row: Unit;
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('gastro-units',0))");
      row = (await client.query<Unit>(`INSERT INTO workspaces(owner_id,name,is_matrix,is_enabled)
        VALUES($1,$2,false,true) RETURNING id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count`, [actor, name])).rows[0];
      await client.query('INSERT INTO workspace_members(user_id,workspace_id,can_manage) VALUES($1,$2,true) ON CONFLICT DO NOTHING', [actor, row.id]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
    await this.access.audit(actor, 'gastro.unit.created', row.id);
    return row;
  }

  async replaceMatrix(actor: string, targetId: string) {
    await this.requireRoot(actor);
    id(targetId);
    const client = await this.db.pool.connect();
    let previousId: string;
    let movedBoards = 0;
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('gastro-units',0))");
      const target = (await client.query<Unit>(
        'SELECT id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count FROM workspaces WHERE id=$1 FOR UPDATE',
        [targetId],
      )).rows[0];
      if (!target || !target.is_enabled || target.archived_at) throw new HttpException('Ative uma unidade válida antes de substituir a matriz.', 409);
      const current = (await client.query<Unit>(
        'SELECT id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count FROM workspaces WHERE is_matrix FOR UPDATE',
      )).rows[0];
      if (!current) throw new HttpException('A unidade matriz atual não foi encontrada.', 409);
      if (current.id === target.id) throw new HttpException('Esta unidade já é a matriz.', 409);

      const scopedGrants = (await client.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM access_grants WHERE scope_type='workspace' AND scope_id=$1",
        [current.id],
      )).rows[0].count;
      if (scopedGrants > 0) throw new HttpException('A matriz atual tem papéis de acesso vinculados. Revise esses acessos antes de substituí-la.', 409);

      const linkedTables = (await client.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='workspace_id' AND table_name NOT IN ('workspaces','boards') GROUP BY table_name ORDER BY table_name",
      )).rows;
      for (const { table_name: table } of linkedTables) {
        if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw new HttpException('Não foi possível validar os vínculos da matriz atual.', 500);
        const count = (await client.query<{ count: number }>(
          `SELECT count(*)::int AS count FROM public."${table}" WHERE workspace_id=$1`,
          [current.id],
        )).rows[0].count;
        if (count > 0) throw new HttpException('A matriz atual contém dados ou acessos vinculados. Transfira-os antes de substituí-la.', 409);
      }

      const moved = await client.query('UPDATE boards SET workspace_id=$2 WHERE workspace_id=$1', [current.id, target.id]);
      movedBoards = moved.rowCount ?? 0;
      await client.query('UPDATE workspaces SET is_matrix=false,is_enabled=false WHERE id=$1', [current.id]);
      await client.query('UPDATE workspaces SET is_matrix=true WHERE id=$1', [target.id]);
      await client.query(
        'INSERT INTO access_audit(actor_id,action,target,scope_type,scope_id) VALUES($1,$2,$3,$4,$5)',
        [actor, 'gastro.unit.matrix.replaced', `${current.id}:${target.id}`, 'workspace', target.id],
      );
      await client.query('COMMIT');
      previousId = current.id;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    return { ok: true, matrix_unit_id: targetId, retired_unit_id: previousId, moved_boards: movedBoards };
  }

  async update(actor: string, unitId: string, body: Record<string, unknown>) {
    await this.requireRoot(actor);
    id(unitId);
    if (body.is_enabled !== undefined && typeof body.is_enabled !== 'boolean') throw new HttpException('Estado inválido.', 400);
    const name = body.name === undefined ? null : text(body.name);
    const requestedEnabled = body.is_enabled as boolean | undefined;
    const client = await this.db.pool.connect();
    let row: Unit;
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('gastro-units',0))");
      const current = (await client.query<Unit>('SELECT id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count FROM workspaces WHERE id=$1 FOR UPDATE', [unitId])).rows[0];
      if (!current) throw new HttpException('Unidade não encontrada.', 404);
      if (requestedEnabled === false && current.is_matrix) throw new HttpException('A unidade matriz não pode ser desativada.', 409);
      if (requestedEnabled === false && current.is_enabled) {
        const count = (await client.query<{ count: number }>('SELECT count(*)::int AS count FROM workspaces WHERE is_enabled AND archived_at IS NULL')).rows[0].count;
        if (Number(count) <= 1) throw new HttpException('A última unidade ativa não pode ser desativada.', 409);
      }
      row = (await client.query<Unit>(`UPDATE workspaces SET name=COALESCE($2,name),is_enabled=COALESCE($3,is_enabled),
        archived_at=CASE WHEN $3::boolean THEN NULL ELSE archived_at END
        WHERE id=$1 RETURNING id,name,owner_id,is_matrix,is_enabled,archived_at,created_at,0::int AS board_count`, [unitId, name, requestedEnabled ?? null])).rows[0];
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
    await this.access.audit(actor, 'gastro.unit.updated', unitId);
    return row;
  }

  async resolveSoleActiveUnit(actor: string) {
    const units = await this.db.query<{ id: string }>('SELECT id FROM workspaces WHERE is_enabled AND archived_at IS NULL ORDER BY is_matrix DESC,created_at,id LIMIT 2');
    if (units.length !== 1) throw new HttpException('Selecione uma unidade para continuar.', 409);
    const unitId = units[0].id;
    const root = await this.access.isRootForAuthorization(actor);
    if (!root && !await this.db.one('SELECT id FROM workspaces WHERE id=$1 AND (owner_id=$2 OR EXISTS(SELECT 1 FROM workspace_members WHERE workspace_id=$1 AND user_id=$2))', [unitId, actor])) {
      throw new HttpException('Unidade não encontrada ou sem acesso.', 404);
    }
    return unitId;
  }

  private async requireRoot(actor: string) {
    if (!await this.access.isRootForAuthorization(actor)) throw new HttpException('Somente ROOT pode administrar unidades.', 403);
  }
}

@Controller('units')
export class GastroUnitsController {
  constructor(@Inject(GastroUnitsService) private readonly service: GastroUnitsService) {}
  @Get('context') context(@Req() req: AccessRequest) { return this.service.context(req.orbitActor!); }
  @Get() list(@Req() req: AccessRequest) { return this.service.list(req.orbitActor!); }
  @Get(':id/members') members(@Req() req: AccessRequest, @Param('id') unitId: string) { return this.service.members(req.orbitActor!, unitId); }
  @Put(':id/members/:userId') addMember(@Req() req: AccessRequest, @Param('id') unitId: string, @Param('userId') targetId: string, @Body() body: Record<string, unknown>) { return this.service.addMember(req.orbitActor!, unitId, targetId, body); }
  @Delete(':id/members/:userId') removeMember(@Req() req: AccessRequest, @Param('id') unitId: string, @Param('userId') targetId: string) { return this.service.removeMember(req.orbitActor!, unitId, targetId); }
  @Post() create(@Req() req: AccessRequest, @Body() body: Record<string, unknown>) { return this.service.create(req.orbitActor!, body); }
  @Post(':id/replace-matrix') replaceMatrix(@Req() req: AccessRequest, @Param('id') unitId: string) { return this.service.replaceMatrix(req.orbitActor!, unitId); }
  @Patch(':id') update(@Req() req: AccessRequest, @Param('id') unitId: string, @Body() body: Record<string, unknown>) { return this.service.update(req.orbitActor!, unitId, body); }
}
