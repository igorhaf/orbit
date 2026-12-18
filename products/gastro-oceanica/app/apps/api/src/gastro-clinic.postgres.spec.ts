import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { Db } from './db';
import { AccessService } from './access/access';
import { migrateVersions } from './migrations';
import { PluginRegistry } from './execution/registries';
import { WorkspacesService, workspacesPlugin } from './workspaces/workspaces.plugin';
import { genericPlugins } from './plugins/records/catalog';
import { ExtensionRecords } from './plugins/records/records.service';
import { DocumentScanner } from './plugins/records/documents';
import { gastroClinicPlugin } from './gastro-clinic.plugin';
import { isProtectedFieldEnvelope } from './data-protector';

const bindir = process.env.ORBIT_TEST_PG_BINDIR || '/usr/lib/postgresql/16/bin';
const supported = ['/initdb', '/postgres'].every(file => {
  try { execFileSync('test', ['-x', `${bindir}${file}`]); return true; } catch { return false; }
});

async function freePort() {
  const server = createServer();
  await new Promise<void>((resolveListen, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolveListen));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not allocate an ephemeral PostgreSQL port.');
  await new Promise<void>((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose()));
  return address.port;
}

test('Gastro coverage and waitlist persist with workspace authorization and protected beneficiary number in disposable PostgreSQL', { skip: !supported && 'PostgreSQL 16 binaries are unavailable; set ORBIT_TEST_PG_BINDIR to a local PostgreSQL 16 bin directory.', timeout: 120_000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'orbit-gastro-clinic-'));
  const port = await freePort();
  let server: ChildProcess | undefined;
  let serverError = '';
  let pool: Pool | undefined;
  const previousKey = process.env.ORBIT_DATA_ENCRYPTION_KEY;
  try {
    const role = process.env.USER || 'orbit_test';
    execFileSync(join(bindir, 'initdb'), ['-D', directory, '--no-locale', '--encoding=UTF8', '--auth=trust', '--no-sync', `--username=${role}`], { stdio: 'ignore' });
    server = spawn(join(bindir, 'postgres'), ['-D', directory, '-h', '127.0.0.1', '-p', String(port), '-F', '-c', 'listen_addresses=127.0.0.1', '-c', `unix_socket_directories=${directory}`], { stdio: ['ignore', 'ignore', 'pipe'] });
    server.stderr?.on('data', chunk => { serverError = (serverError + String(chunk)).slice(-2000); });
    pool = new Pool({ connectionString: `postgresql://${encodeURIComponent(role)}@127.0.0.1:${port}/postgres`, connectionTimeoutMillis: 500 });
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      if (server.exitCode !== null) throw new Error(`Disposable PostgreSQL exited with code ${server.exitCode}: ${serverError.trim()}`);
      try { await pool.query('SELECT 1'); break; } catch { await new Promise(resolveWait => setTimeout(resolveWait, 100)); }
    }
    await pool.query(await readFile(resolve(__dirname, '../sql/schema.sql'), 'utf8'));
    await pool.query(await readFile(resolve(__dirname, '../sql/pre-022-compat.sql'), 'utf8'));
    await migrateVersions(pool);

    const owner = randomUUID(), workspace = randomUUID(), otherWorkspace = randomUUID();
    await pool.query('INSERT INTO users(id,name,email,password_hash,is_root) VALUES($1,$2,$3,$4,true)', [owner, 'Conta sintética', `${owner}@example.test`, 'not-a-login']);
    await pool.query('INSERT INTO workspaces(id,name,owner_id) VALUES($1,$2,$3),($4,$5,$3)', [workspace, 'Clínica sintética', owner, otherWorkspace, 'Outro espaço sintético']);
    await pool.query('INSERT INTO workspace_members(workspace_id,user_id) VALUES($1,$2),($3,$2)', [workspace, owner, otherWorkspace]);

    const board = randomUUID(), otherBoard = randomUUID(), list = randomUUID(), otherList = randomUUID();
    await pool.query('INSERT INTO boards(id,title,owner_id,workspace_id) VALUES($1,$2,$3,$4),($5,$6,$3,$4)', [board, 'Quadro administrativo', owner, workspace, otherBoard, 'Outro quadro administrativo']);
    await pool.query('INSERT INTO lists(id,board_id,title) VALUES($1,$2,$3),($4,$5,$6)', [list, board, 'Acompanhamento administrativo', otherList, otherBoard, 'Outra lista administrativa']);
    await pool.query('INSERT INTO record_board_phases(board_id,phase_id,list_id) VALUES($1,$2,$3)', [board, 'active', list]);
    await assert.rejects(
      () => pool!.query('INSERT INTO record_board_phases(board_id,phase_id,list_id) VALUES($1,$2,$3)', [board, 'other', otherList]),
      /record_board_phases_board_list_fk/,
    );
    await pool.query('DELETE FROM lists WHERE id=$1', [list]);
    assert.equal(Number((await pool.query('SELECT count(*)::int AS count FROM record_board_phases WHERE board_id=$1', [board])).rows[0].count), 0,
      'deleting a phase list cascades through the board phase link');

    const db = new Db();
    await db.pool.end();
    db.pool = pool;
    const registry = new PluginRegistry();
    registry.register(workspacesPlugin);
    for (const plugin of genericPlugins) registry.register(plugin);
    registry.register(gastroClinicPlugin);
    const access = new AccessService(db);
    access.registerPlugins(registry.list());
    await new WorkspacesService(db, access).onModuleInit();
    const records = new ExtensionRecords(db, access, registry, new DocumentScanner());
    records.onModuleInit();

    process.env.ORBIT_DATA_ENCRYPTION_KEY = 'synthetic-gastro-clinic-test-key';
    const create = (space: string, kind: string, title: string, payload: Record<string, unknown>) => records.create('gastro-clinic', space, owner, {
      kind, title, payload, operation_key: randomUUID(),
    }) as Promise<{ id: string; revision: number }>;

    const template = await create(workspace, 'clinical_template', 'Modelo de formulário sintético', {
      code: 'GO-MOD-TEST-001', name: 'Modelo administrativo sintético', sections: [{ id: 'dados', title: 'Dados de exemplo', fields: [
        { id: 'texto', label: 'Texto fictício', type: 'text', required: false },
        { id: 'numero', label: 'Medida demonstrativa', type: 'number', required: false, unit: 'kg', decimal_places: 2 },
        { id: 'opcao', label: 'Alternativa demonstrativa', type: 'multiple_choice', required: false, options: ['Opção A', 'Opção B'] },
      ] }],
    });
    const templateDetail = await records.detail('gastro-clinic', template.id, owner) as { state: string; revision: number; payload: Record<string, unknown> };
    assert.equal(templateDetail.state, 'draft');
    assert.equal(templateDetail.revision, 1);
    const updatedTemplate = await records.version('gastro-clinic', template.id, owner, {
      title: 'Modelo administrativo sintético revisto', payload: templateDetail.payload,
      reason: 'Ajuste administrativo de rascunho.', expected_revision: 1, operation_key: randomUUID(),
    }) as { state: string; revision: number };
    assert.equal(updatedTemplate.state, 'draft');
    assert.equal(updatedTemplate.revision, 2);
    await assert.rejects(() => create(workspace, 'clinical_template', 'Modelo inválido', {
      code: 'GO-MOD-TEST-002', name: 'Modelo com alternativas duplicadas', sections: [{ id: 'dados', title: 'Dados', fields: [
        { id: 'opcao', label: 'Alternativa', type: 'multiple_choice', required: false, options: ['Sim', 'sim'] },
      ] }],
    }), /alternativas|duplicatas/i);
    const otherTemplate = await create(otherWorkspace, 'clinical_template', 'Mesmo código em outro espaço', {
      code: 'GO-MOD-TEST-001', name: 'Modelo isolado', sections: [{ id: 'dados', title: 'Dados', fields: [{ id: 'texto', label: 'Texto', type: 'text', required: false }] }],
    });
    const templateScopes = await pool.query<{ id: string; workspace_id: string }>('SELECT id,workspace_id FROM extension_records WHERE plugin_id=$1 AND kind=$2 AND id=ANY($3::uuid[]) ORDER BY id', ['gastro-clinic', 'clinical_template', [template.id, otherTemplate.id]]);
    assert.equal(templateScopes.rows.length, 2);
    assert.equal(templateScopes.rows.find(row => row.id === template.id)?.workspace_id, workspace);
    assert.equal(templateScopes.rows.find(row => row.id === otherTemplate.id)?.workspace_id, otherWorkspace);

    const patient = await create(workspace, 'patient', 'Paciente sintético', {
      code: 'GO-TEST-001', display_name: 'Paciente Sintético', birth_date: '1990-01-01', mobile_phone: '0000000000',
    });
    const provider = await create(workspace, 'insurance_provider', 'Convênio sintético', { code: 'GO-TEST-CONV-001', name: 'Convênio Sintético' });
    const plan = await create(workspace, 'insurance_plan', 'Plano sintético', { code: 'GO-TEST-PLAN-001', name: 'Plano Sintético', provider_id: provider.id });
    const coverage = await create(workspace, 'patient_coverage', 'Cobertura sintética', {
      patient_id: patient.id, provider_id: provider.id, plan_id: plan.id, member_number: 'MEMBER-SENTINEL-001',
    });
    const storedCoverage = await pool.query<{ payload: Record<string, unknown> }>('SELECT payload FROM extension_record_versions WHERE record_id=$1 AND revision=$2', [coverage.id, coverage.revision]);
    assert.equal(isProtectedFieldEnvelope(storedCoverage.rows[0]?.payload.member_number), true);
    assert.equal(JSON.stringify(storedCoverage.rows[0]?.payload).includes('MEMBER-SENTINEL-001'), false);

    await assert.rejects(() => create(otherWorkspace, 'patient_coverage', 'Vínculo entre espaços', {
      patient_id: patient.id, provider_id: provider.id,
    }), /referência|espaço|workspace/i);

    const waiting = await create(workspace, 'appointment_waitlist', 'Espera sintética', { patient_id: patient.id });
    await records.transition('gastro-clinic', waiting.id, owner, {
      state: 'removed', expected_revision: waiting.revision, reason: 'Remoção solicitada no fluxo administrativo.', operation_key: randomUUID(),
    });
    const history = await pool.query<{ state: string }>('SELECT state FROM extension_record_versions WHERE record_id=$1 ORDER BY revision', [waiting.id]);
    assert.deepEqual(history.rows.map(row => row.state), ['waiting', 'removed']);

    const professional = await create(workspace, 'professional', 'Profissional sintético', {
      code: 'GO-TEST-PRO-001', display_name: 'Profissional Sintético', team: 'Equipe demonstrativa', active_for_agenda: true,
    });
    const scheduledWaitlist = await create(workspace, 'appointment_waitlist', 'Espera com horário', {
      patient_id: patient.id, professional_id: professional.id,
      starts_at: '2026-12-01T13:00:00.000Z', ends_at: '2026-12-01T13:30:00.000Z', purpose: 'Consulta administrativa demonstrativa',
    });
    const scheduleCommand = {
      state: 'scheduled', expected_revision: scheduledWaitlist.revision,
      reason: 'Horário oferecido e aceito no fluxo administrativo.', operation_key: randomUUID(),
    };
    const scheduled = await records.transition('gastro-clinic', scheduledWaitlist.id, owner, scheduleCommand) as {
      id: string; state: string; revision: number; payload: Record<string, unknown>;
    };
    assert.equal(scheduled.state, 'scheduled');
    assert.equal(scheduled.revision, 2);
    assert.match(String(scheduled.payload.appointment_id), /^[0-9a-f-]{36}$/i);
    const replay = await records.transition('gastro-clinic', scheduledWaitlist.id, owner, scheduleCommand) as typeof scheduled;
    assert.equal(replay.payload.appointment_id, scheduled.payload.appointment_id);
    assert.equal(replay.revision, 2);
    const appointmentId = String(scheduled.payload.appointment_id);
    const appointment = await pool.query<{ state: string; payload: Record<string, unknown> }>(
      'SELECT state,payload FROM extension_records WHERE id=$1 AND workspace_id=$2 AND plugin_id=$3 AND kind=$4',
      [appointmentId, workspace, 'gastro-clinic', 'appointment'],
    );
    assert.equal(appointment.rows.length, 1);
    assert.equal(appointment.rows[0]?.state, 'scheduled');
    assert.equal(appointment.rows[0]?.payload.patient_id, patient.id);
    assert.equal(appointment.rows[0]?.payload.professional_id, professional.id);
    assert.equal(isProtectedFieldEnvelope(appointment.rows[0]?.payload.purpose), true);
    const waitlistDetail = await records.detail('gastro-clinic', scheduledWaitlist.id, owner) as unknown as {
      links: Array<{ target_record_id: string; relation: string }>;
      validation_issues: Array<{ code: string }>;
    };
    assert.deepEqual(waitlistDetail.links.map(link => [link.target_record_id, link.relation]), [[appointmentId, 'Agendamento criado']]);
    assert.deepEqual(waitlistDetail.validation_issues, []);

    const incompleteWaitlist = await create(workspace, 'appointment_waitlist', 'Espera sem horário', { patient_id: patient.id });
    await assert.rejects(() => records.transition('gastro-clinic', incompleteWaitlist.id, owner, {
      state: 'scheduled', expected_revision: incompleteWaitlist.revision, reason: 'Tentativa incompleta.', operation_key: randomUUID(),
    }), /profissional|horário|finalidade/i);
    const incompleteState = await pool.query<{ state: string; revision: number }>(
      'SELECT state,revision FROM extension_records WHERE id=$1', [incompleteWaitlist.id],
    );
    assert.deepEqual(incompleteState.rows[0], { state: 'waiting', revision: 1 });

    await pool.query(`CREATE FUNCTION fail_waitlist_appointment_insert() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.plugin_id='gastro-clinic' AND NEW.kind='appointment' THEN RAISE EXCEPTION 'synthetic appointment insert failure'; END IF; RETURN NEW; END $$`);
    await pool.query(`CREATE TRIGGER fail_waitlist_appointment_insert BEFORE INSERT ON extension_records
      FOR EACH ROW EXECUTE FUNCTION fail_waitlist_appointment_insert()`);
    const rollbackWaitlist = await create(workspace, 'appointment_waitlist', 'Espera com falha sintética', {
      patient_id: patient.id, professional_id: professional.id,
      starts_at: '2026-12-02T13:00:00.000Z', ends_at: '2026-12-02T13:30:00.000Z', purpose: 'Teste transacional',
    });
    await assert.rejects(() => records.transition('gastro-clinic', rollbackWaitlist.id, owner, {
      state: 'scheduled', expected_revision: rollbackWaitlist.revision, reason: 'Falha durante criação relacionada.', operation_key: randomUUID(),
    }), /synthetic appointment insert failure/);
    await pool.query('DROP TRIGGER fail_waitlist_appointment_insert ON extension_records');
    await pool.query('DROP FUNCTION fail_waitlist_appointment_insert()');
    const rollbackState = await pool.query<{ state: string; revision: number }>(
      'SELECT state,revision FROM extension_records WHERE id=$1', [rollbackWaitlist.id],
    );
    assert.deepEqual(rollbackState.rows[0], { state: 'waiting', revision: 1 });
    const appointmentCount = await pool.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM extension_records WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='appointment'",
      [workspace],
    );
    assert.equal(appointmentCount.rows[0]?.count, 1);
  } finally {
    if (previousKey === undefined) delete process.env.ORBIT_DATA_ENCRYPTION_KEY;
    else process.env.ORBIT_DATA_ENCRYPTION_KEY = previousKey;
    await pool?.end();
    if (server && server.exitCode === null) {
      server.kill('SIGTERM');
      await new Promise<void>(resolveExit => server!.once('exit', () => resolveExit()));
    }
    await rm(directory, { recursive: true, force: true });
  }
});
