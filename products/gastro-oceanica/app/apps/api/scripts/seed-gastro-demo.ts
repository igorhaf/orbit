import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { AccessService } from '../src/access/access';
import { Db } from '../src/db';
import { PluginRegistry } from '../src/execution/registries';
import { gastroClinicPlugin } from '../src/gastro-clinic.plugin';
import { GastroClinicSidebarService } from '../src/plugins/gastro-clinic-sidebar';
import { GastroUnitsService } from '../src/plugins/gastro-units/units-api';
import { DocumentScanner } from '../src/plugins/records/documents';
import { ExtensionRecords } from '../src/plugins/records/records.service';
import { recordsBasePlugin } from '../src/plugins/records/catalog';
import { workspacesPlugin } from '../src/workspaces/workspaces.plugin';

config({ path: resolve(process.cwd(), '../../../.env') });

const fixtureCount = 20;
const codePrefix = 'GO-DEMO-SYN-';
const fakeBirthDates = [
  '1988-02-14', '1993-07-09', '1979-11-22', '2001-04-03', '1985-09-17',
  '1997-01-28', '1974-06-11', '1990-12-05', '2003-03-19', '1982-08-26',
  '1995-05-07', '1977-10-13', '2000-02-21', '1989-04-30', '1968-07-16',
  '1999-09-02', '1984-01-12', '1972-03-25', '2002-11-08', '1991-06-20',
];

async function main() {
  const connection = process.env.DATABASE_URL;
  if (!connection) throw new Error('DATABASE_URL não está configurada.');
  const dbUrl = new URL(connection);
  if (!['localhost', '127.0.0.1', '::1'].includes(dbUrl.hostname))
    throw new Error('A carga de demonstração só pode ser executada em PostgreSQL local.');
  if (!process.env.ORBIT_DATA_ENCRYPTION_KEY)
    throw new Error('ORBIT_DATA_ENCRYPTION_KEY é necessária para proteger os campos sensíveis.');

  const db = new Db();
  try {
    const database = await db.one<{ name: string }>('SELECT current_database() AS name');
    if (database?.name !== 'orbit_gastro_oceanica')
      throw new Error('A carga de demonstração só pode ser executada no banco local da Gastro Oceânica.');

    const unit = await db.one<{ id: string; name: string }>(
      `SELECT id,name FROM workspaces WHERE archived_at IS NULL AND is_enabled
       AND name='Unidade Gastro Oceânica · Demonstração' ORDER BY created_at LIMIT 1`,
    );
    if (!unit) throw new Error('A unidade “Unidade Gastro Oceânica · Demonstração” não existe ou está desativada.');

    const installation = await db.one<{ installed: boolean }>(
      `SELECT installed FROM plugin_installations WHERE plugin_id='gastro-clinic'`,
    );
    const setting = await db.one<{ enabled: boolean }>(
      `SELECT enabled FROM plugin_settings WHERE plugin_id='gastro-clinic'`,
    );
    if (installation?.installed === false || setting?.enabled === false)
      throw new Error('O plugin Gastro Clínico precisa estar instalado e ativo para criar os exemplos.');

    const root = await db.one<{ id: string }>(
      'SELECT id FROM users WHERE is_root AND NOT disabled ORDER BY created_at LIMIT 1',
    );
    if (!root) throw new Error('Não foi encontrada uma conta ROOT ativa para autoria e auditoria dos exemplos.');

    const registry = new PluginRegistry('prod');
    registry.register(workspacesPlugin);
    registry.register(recordsBasePlugin);
    registry.register(gastroClinicPlugin);
    const records = new ExtensionRecords(db, new AccessService(db), registry, new DocumentScanner());

    const existing = await db.query<{ code: string }>(
      `SELECT payload->>'code' AS code FROM extension_records
       WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='patient'
         AND payload->>'code' LIKE $2`,
      [unit.id, `${codePrefix}%`],
    );
    const existingCodes = new Set(existing.map(row => row.code));
    let created = 0;
    for (let index = 0; index < fixtureCount; index += 1) {
      const ordinal = String(index + 1).padStart(3, '0');
      const code = `${codePrefix}${ordinal}`;
      if (existingCodes.has(code)) continue;
      await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'patient',
        title: `Cadastro sintético ${ordinal}`,
        operation_key: randomUUID(),
        payload: {
          code,
          display_name: `Demonstração · Pessoa ${ordinal}`,
          birth_date: fakeBirthDates[index],
          mobile_phone: '0000000000',
          sms_reminders: false,
          summary: 'Registro totalmente sintético, destinado somente a demonstração da interface. Não representa pessoa real nem contém histórico clínico.',
        },
      });
      created += 1;
    }

    const total = await db.one<{ count: number }>(
      `SELECT count(*)::int AS count FROM extension_records
       WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='patient'
         AND payload->>'code' LIKE $2`,
      [unit.id, `${codePrefix}%`],
    );
    const visible = await records.list('gastro-clinic', unit.id, root.id, '', 'patient') as Array<{ payload: { code?: string } }>;
    const visibleSyntheticRecords = visible.filter(record => record.payload?.code?.startsWith(codePrefix)).length;
    const sidebar = new GastroClinicSidebarService(records, new GastroUnitsService(db, new AccessService(db)));
    const recent = await sidebar.recentRecords(root.id, 10, unit.id);
    const visibleRecentSyntheticRecords = recent.filter(record => record.title.startsWith('Demonstração ·')).length;
    console.log(JSON.stringify({ unit: unit.name, created, syntheticRecords: total?.count || 0, readableThroughRecordsService: visibleSyntheticRecords, shownByRecentRecordsMenu: visibleRecentSyntheticRecords }));
  } finally {
    await db.pool.end();
  }
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Falha ao carregar registros sintéticos.');
  process.exitCode = 1;
});
