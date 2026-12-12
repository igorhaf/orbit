import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { AccessService } from '../src/access/access';
import { Db } from '../src/db';
import { PluginRegistry } from '../src/execution/registries';
import { gastroClinicPlugin } from '../src/gastro-clinic.plugin';
import { GastroInventoryService, gastroInventoryPlugin } from '../src/gastro-inventory.plugin';
import { GastroFinanceService, gastroFinancePlugin } from '../src/gastro-finance.plugin';
import { gastroReportsPlugin } from '../src/gastro-reports.plugin';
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
const demoCities = ['Castro', 'Ponta Grossa', 'Curitiba', 'Carambeí'];
const demoStates = ['Paraná', 'Paraná', 'Paraná', 'Paraná'];
type DemoProfessional = { id: string; state: string; revision: number; payload: Record<string, unknown> & { code?: string; active_for_agenda?: boolean } };
type DemoSpecialty = { id: string; title: string; state: string; revision: number; payload: Record<string, unknown> & { code?: string; name?: string } };
type DemoPatient = { id: string; title: string; revision: number; payload: Record<string, unknown> };
type DemoEncounter = { id: string; title: string; state: string; revision: number; payload: Record<string, unknown> };
type DemoAppointment = { id: string; title: string; state: string; revision: number; payload: Record<string, unknown> };
type DemoTemplate = { id: string; title: string; state: string; revision: number; payload: Record<string, unknown> & { code?: string; name?: string; specialty_id?: string } };
type DemoProvider = { id: string; title: string; state: string; revision: number; payload: Record<string, unknown> & { code?: string } };
type DemoPlan = { id: string; title: string; state: string; revision: number; payload: Record<string, unknown> & { code?: string; provider_id?: string } };
type DemoCoverage = { id: string; title: string; state: string; revision: number; payload: Record<string, unknown> & { patient_id?: string; provider_id?: string; plan_id?: string } };

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${stableJson(entry)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

async function ensureActiveRecord<T extends { id: string; state: string; revision: number }>(records: ExtensionRecords, kind: string, user: string, record: T, reason: string): Promise<T> {
  if (record.state === 'active') return record;
  return await records.transition('gastro-clinic', record.id, user, {
    state: 'active', expected_revision: record.revision, reason, operation_key: randomUUID(),
  }) as T;
}

function patientExample(index: number, professionalId: string) {
  const ordinal = String(index + 1).padStart(3, '0');
  const cityIndex = index % demoCities.length;
  const placeholder = 'Informação sintética de demonstração; não representa dado clínico real.';
  return {
    code: `${codePrefix}${ordinal}`,
    display_name: `Demonstração · Pessoa ${ordinal}`,
    civil_name: `Demonstração · Pessoa ${ordinal}`,
    gender: index % 2 === 0 ? 'Feminino' : 'Masculino',
    social_gender: 'Cisgênero',
    birth_date: fakeBirthDates[index],
    cpf: '000.000.000-00',
    rg: `DEMO-RG-${ordinal}`,
    email: `pessoa.${ordinal}@example.invalid`,
    mobile_phone: '0000000000',
    home_phone: '0000000000',
    office_phone: '0000000000',
    indication: 'Outro',
    indication_observation: 'Cadastro sintético de demonstração.',
    sms_reminders: false,
    summary: 'Registro totalmente sintético para demonstrar o prontuário e seus vínculos. Não representa pessoa real.',
    zip_code: '00000-000',
    address: `Rua de Demonstração ${ordinal}`,
    number: String(index + 1),
    complement: 'Endereço fictício',
    neighborhood: 'Bairro de Demonstração',
    city: demoCities[cityIndex],
    state: demoStates[cityIndex],
    country: 'Brasil',
    birth_place: demoCities[cityIndex],
    birth_state: demoStates[cityIndex],
    nationality: 'Brasileira',
    ethnicity: index % 2 === 0 ? 'Parda' : 'Branca',
    religion: 'Não informado',
    marital_status: 'Solteiro',
    education: 'Ensino superior',
    occupation: 'Demonstração',
    related_person_name: `Contato demonstrativo ${ordinal}`,
    related_person_relationship: 'Contato de demonstração',
    related_person_profession: 'Não informado',
    health_card_number: `DEMO-${ordinal}`,
    administrative_note: 'Dados fictícios para demonstração da interface.',
    status_note: 'Cadastro demonstrativo ativo.',
    clinical_background: placeholder,
    surgical_background: placeholder,
    family_background: placeholder,
    habits: placeholder,
    tags: ['Demonstração', 'Dados sintéticos'],
    assigned_professional_ids: [professionalId],
  };
}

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

    const inventoryInstallation = await db.one<{ installed: boolean }>(
      `SELECT installed FROM plugin_installations WHERE plugin_id='gastro-inventory'`,
    );
    const inventorySetting = await db.one<{ enabled: boolean }>(
      `SELECT enabled FROM plugin_settings WHERE plugin_id='gastro-inventory'`,
    );
    if (inventoryInstallation?.installed === false || inventorySetting?.enabled === false)
      throw new Error('O plugin de estoque precisa estar instalado e ativo para criar os exemplos.');
    for (const pluginId of ['gastro-finance', 'gastro-reports']) {
      const installationState = await db.one<{ installed: boolean }>('SELECT installed FROM plugin_installations WHERE plugin_id=$1', [pluginId]);
      const settingState = await db.one<{ enabled: boolean }>('SELECT enabled FROM plugin_settings WHERE plugin_id=$1', [pluginId]);
      if (installationState?.installed === false || settingState?.enabled === false)
        throw new Error(`O plugin ${pluginId} precisa estar instalado e ativo para carregar a demonstração completa.`);
    }

    const root = await db.one<{ id: string }>(
      'SELECT id FROM users WHERE is_root AND NOT disabled ORDER BY created_at LIMIT 1',
    );
    if (!root) throw new Error('Não foi encontrada uma conta ROOT ativa para autoria e auditoria dos exemplos.');
    const rootId = root.id;

    const registry = new PluginRegistry('prod');
    registry.register(workspacesPlugin);
    registry.register(recordsBasePlugin);
    registry.register(gastroClinicPlugin);
    registry.register(gastroInventoryPlugin);
    registry.register(gastroFinancePlugin);
    registry.register(gastroReportsPlugin);
    const access = new AccessService(db);
    const records = new ExtensionRecords(db, access, registry, new DocumentScanner());
    const inventory = new GastroInventoryService(db, access, registry);
    const finance = new GastroFinanceService(db, access, registry);

    const specialtyRecords = await records.list('gastro-clinic', unit.id, root.id, '', 'specialty') as DemoSpecialty[];
    let createdDemoSpecialty = false;
    if (!specialtyRecords.length) {
      const specialty = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'specialty', title: 'Especialidade demonstrativa', operation_key: randomUUID(),
        payload: { code: 'GO-ESP-DEMO-001', name: 'Especialidade demonstrativa', description: 'Categoria administrativa fictícia para vincular os modelos de demonstração.' },
      }) as DemoSpecialty;
      specialtyRecords.push(specialty);
      createdDemoSpecialty = true;
    }
    const activeSpecialties = specialtyRecords.filter(specialty => specialty.state === 'active');
    if (!activeSpecialties.length) throw new Error('Cadastre ou ative uma especialidade para vincular os modelos demonstrativos.');
    const demoTemplates = await records.list('gastro-clinic', unit.id, root.id, '', 'clinical_template') as DemoTemplate[];
    let createdTemplates = 0;
    let updatedTemplates = 0;
    for (const [index, specialty] of activeSpecialties.entries()) {
      const ordinal = String(index + 1).padStart(3, '0');
      const specialtyCode = typeof specialty.payload.code === 'string' ? specialty.payload.code : `ESP-${ordinal}`;
      const code = `GO-MOD-${specialtyCode.toUpperCase().replace(/[^A-Z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 22)}`;
      const name = `Modelo administrativo demonstrativo · ${specialty.payload.name || specialty.title}`;
      const payload = {
        code, name, specialty_id: specialty.id,
        description: `Modelo sintético vinculado a ${specialty.payload.code || 'especialidade demonstrativa'}; não contém protocolo ou conduta clínica e não é aplicado a atendimentos.`,
        sections: [{ id: 'demonstracao', title: 'Campos administrativos demonstrativos', fields: [
          { id: 'observacao_administrativa', label: 'Observação administrativa de demonstração', type: 'long_text', required: false },
       ] }],
      };
      let template = demoTemplates.find(record => record.payload.code === code);
      if (!template) {
        template = await records.create('gastro-clinic', unit.id, root.id, {
          kind: 'clinical_template', title: name, operation_key: randomUUID(), payload,
        }) as DemoTemplate;
        demoTemplates.push(template);
        createdTemplates += 1;
      } else if (template.state === 'draft' && stableJson(template.payload) !== stableJson(payload)) {
        template = await records.version('gastro-clinic', template.id, root.id, {
          title: name, payload, expected_revision: template.revision,
          reason: 'Associar o modelo sintético à especialidade correspondente e completar a visualização demonstrativa.', operation_key: randomUUID(),
        }) as DemoTemplate;
        const position = demoTemplates.findIndex(record => record.id === template!.id);
        if (position >= 0) demoTemplates[position] = template;
        updatedTemplates += 1;
      }
    }

    const teams = await records.list('gastro-clinic', unit.id, root.id, '', 'team_catalog') as Array<{ id: string; title: string; state: string; revision: number; payload: Record<string, unknown> & { code?: string; name?: string } }>;
    let team = teams.find(record => record.payload.code === 'GO-DEMO-EQP-001') || teams.find(record => record.state === 'active');
    let createdDemoTeam = false;
    if (!team) {
      team = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'team_catalog', title: 'Equipe demonstrativa de atendimento', operation_key: randomUUID(),
        payload: { code: 'GO-DEMO-EQP-001', name: 'Equipe demonstrativa de atendimento', description: 'Equipe sintética para testar vínculos organizacionais; não define permissões ou protocolos.' },
      }) as typeof team;
      teams.push(team);
      createdDemoTeam = true;
    }
    if (!team) throw new Error('Não foi possível preparar a equipe sintética.');
    team = await ensureActiveRecord(records, 'team_catalog', rootId, team, 'Ativar a equipe sintética necessária aos vínculos da demonstração.');

    const services = await records.list('gastro-clinic', unit.id, root.id, '', 'service_catalog') as Array<{ id: string; title: string; state: string; revision: number; payload: Record<string, unknown> & { code?: string; name?: string } }>;
    let service = services.find(record => record.payload.code === 'GO-DEMO-SRV-001');
    let createdDemoService = false;
    if (!service) {
      service = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'service_catalog', title: 'Consulta administrativa de demonstração', operation_key: randomUUID(),
        payload: { code: 'GO-DEMO-SRV-001', name: 'Consulta administrativa demonstrativa', description: 'Item fictício para testar o vínculo do catálogo com a agenda; não representa conduta clínica.', specialty_id: activeSpecialties[0]!.id, duration_minutes: 30 },
      }) as typeof service;
      services.push(service);
      createdDemoService = true;
    }
    if (!service) throw new Error('Não foi possível preparar o serviço sintético.');
    service = await ensureActiveRecord(records, 'service_catalog', rootId, service, 'Ativar o serviço sintético necessário aos exemplos de agenda.');

    const professionals = await records.list('gastro-clinic', unit.id, root.id, '', 'professional') as DemoProfessional[];
    let professional = professionals.find(record => record.payload.code === 'GO-DEMO-P01');
    let createdProfessional = false;
    if (!professional) {
      const createdRecord = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'professional', title: 'Profissional demonstrativo', operation_key: randomUUID(),
        payload: {
          code: 'GO-DEMO-P01', display_name: 'Profissional demonstrativo', team: String(team.payload.name || team.title), team_id: team.id,
          specialty_id: activeSpecialties[0]!.id,
          profession: 'Médico', active_for_agenda: true, email: 'profissional@example.invalid',
          mobile_phone: '0000000000', council_number: 'DEMO-CRM',
        },
      });
      professional = createdRecord as DemoProfessional;
      createdProfessional = true;
    } else {
      if (professional.state === 'inactive') {
        const activated = await records.transition('gastro-clinic', professional.id, root.id, {
          state: 'active', expected_revision: professional.revision,
          reason: 'Ativar profissional sintético para os exemplos de prontuário.', operation_key: randomUUID(),
        });
        professional = activated as DemoProfessional;
      }
      if (professional.payload.active_for_agenda === false) {
        const revised = await records.version('gastro-clinic', professional.id, root.id, {
          payload: { ...professional.payload, active_for_agenda: true }, expected_revision: professional.revision,
          reason: 'Habilitar o profissional sintético para vincular os exemplos de consulta.', operation_key: randomUUID(),
        });
        professional = revised as DemoProfessional;
      }
    }
    if (!professional) throw new Error('Não foi possível preparar o profissional sintético dos prontuários.');
    const professionalPayload = {
      ...professional.payload,
      team: String(team.payload.name || team.title), team_id: team.id,
      specialty_id: activeSpecialties[0]!.id,
    };
    if (stableJson(professional.payload) !== stableJson(professionalPayload)) {
      professional = await records.version('gastro-clinic', professional.id, root.id, {
        title: professional.title, payload: professionalPayload, expected_revision: professional.revision,
        reason: 'Vincular o profissional sintético à equipe e especialidade da demonstração.', operation_key: randomUUID(),
      }) as DemoProfessional;
    }
    const schedules = await records.list('gastro-clinic', unit.id, root.id, '', 'professional_schedule') as Array<{ id: string; title: string; state: string; revision: number; payload: Record<string, unknown> & { professional_id?: string } }>;
    let schedule = schedules.find(record => record.payload.professional_id === professional.id);
    let createdDemoSchedule = false;
    const schedulePayload = {
      professional_id: professional.id, service_days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      time_zone: 'America/Sao_Paulo', default_procedure_id: service.id, procedure_duration_minutes: 30,
      start_service: '09:00', end_service: '17:00', has_lunch: true, lunch_start: '12:00', lunch_end: '13:00',
      enable_return: false, procedures_with_return: false, show_blocked_days: true,
    };
    if (!schedule) {
      schedule = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'professional_schedule', title: 'Disponibilidade demonstrativa · Profissional GO-DEMO-P01', operation_key: randomUUID(), payload: schedulePayload,
      }) as typeof schedule;
      createdDemoSchedule = true;
    } else if (stableJson(schedule.payload) !== stableJson(schedulePayload)) {
      schedule = await records.version('gastro-clinic', schedule.id, root.id, {
        title: schedule.title, payload: schedulePayload, expected_revision: schedule.revision,
        reason: 'Completar a disponibilidade sintética vinculada ao serviço demonstrativo.', operation_key: randomUUID(),
      }) as typeof schedule;
    }
    if (!schedule) throw new Error('Não foi possível preparar a disponibilidade profissional sintética.');
    schedule = await ensureActiveRecord(records, 'professional_schedule', rootId, schedule, 'Ativar a disponibilidade profissional sintética para a agenda demonstrativa.');

    const existingPatients = await records.list('gastro-clinic', unit.id, root.id, '', 'patient') as DemoPatient[];
    const patientsByCode = new Map(existingPatients
      .filter(record => typeof record.payload.code === 'string' && record.payload.code.startsWith(codePrefix))
      .map(record => [String(record.payload.code), record]));
    const existingEncounters = await records.list('gastro-clinic', unit.id, root.id, '', 'encounter') as DemoEncounter[];
    let created = 0;
    let completedConsultations = 0;
    let updated = 0;
    for (let index = 0; index < fixtureCount; index += 1) {
      const ordinal = String(index + 1).padStart(3, '0');
      const code = `${codePrefix}${ordinal}`;
      const payload = patientExample(index, professional.id);
      let patient: DemoPatient | undefined = patientsByCode.get(code);
      if (!patient) {
        patient = await records.create('gastro-clinic', unit.id, root.id, {
          kind: 'patient', title: `Cadastro sintético ${ordinal}`, operation_key: randomUUID(), payload,
        }) as DemoPatient;
        patientsByCode.set(code, patient);
        created += 1;
      } else if (Object.entries(payload).some(([key, value]) => stableJson(patient!.payload[key]) !== stableJson(value))) {
        patient = await records.version('gastro-clinic', patient.id, root.id, {
          title: patient.title, payload, expected_revision: patient.revision,
          reason: 'Completar os campos e vínculos dos dados sintéticos de demonstração.', operation_key: randomUUID(),
        }) as DemoPatient;
        patientsByCode.set(code, patient);
        updated += 1;
      }
      if (!patient) throw new Error(`Não foi possível preparar o prontuário sintético ${code}.`);
      if (patient.state === 'inactive') {
        patient = await records.transition('gastro-clinic', patient.id, rootId, {
          state: 'active', expected_revision: patient.revision,
          reason: 'Ativar o prontuário sintético necessário aos vínculos e cenários de demonstração.', operation_key: randomUUID(),
        }) as DemoPatient;
        patientsByCode.set(code, patient);
      }

      let encounter: DemoEncounter | undefined = existingEncounters.find(record => record.payload.patient_id === patient.id
        && record.payload.professional_id === professional.id
        && record.title === `Consulta demonstrativa · ${code}`);
      if (!encounter) {
        encounter = await records.create('gastro-clinic', unit.id, root.id, {
          kind: 'encounter', title: `Consulta demonstrativa · ${code}`, operation_key: randomUUID(),
          payload: { patient_id: patient.id, professional_id: professional.id },
        }) as DemoEncounter;
        existingEncounters.push(encounter);
      }
      if (encounter?.state === 'in_progress') {
        await records.transition('gastro-clinic', encounter.id, root.id, {
          state: 'completed', expected_revision: encounter.revision,
          reason: 'Consulta sintética concluída para demonstração; sem conteúdo clínico real.', operation_key: randomUUID(),
        });
        completedConsultations += 1;
      }
    }
    const providers = await records.list('gastro-clinic', unit.id, root.id, '', 'insurance_provider') as DemoProvider[];
    let provider = providers.find(record => record.payload.code === 'GO-DEMO-CONV-001');
    let createdProvider = false;
    if (!provider) {
      provider = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'insurance_provider', title: 'Operadora de demonstração', operation_key: randomUUID(),
        payload: {
          code: 'GO-DEMO-CONV-001', name: 'Operadora de demonstração',
          description: 'Registro sintético de operadora; não representa uma empresa ou produto real.',
        },
      }) as DemoProvider;
      createdProvider = true;
    }
    provider = await ensureActiveRecord(records, 'insurance_provider', rootId, provider, 'Ativar a operadora sintética para vínculos de cobertura e agenda.');
    const professionalInsuranceLinks = Array.isArray(professional.payload.insurance_provider_ids)
      ? professional.payload.insurance_provider_ids as string[] : [];
    if (!professionalInsuranceLinks.includes(provider.id)) {
      professional = await records.version('gastro-clinic', professional.id, root.id, {
        title: professional.title,
        payload: { ...professional.payload, insurance_provider_ids: [...professionalInsuranceLinks, provider.id] },
        expected_revision: professional.revision,
        reason: 'Vincular o profissional sintético à operadora de demonstração para testar os cadastros relacionados.', operation_key: randomUUID(),
      }) as DemoProfessional;
    }

    const plans = await records.list('gastro-clinic', unit.id, root.id, '', 'insurance_plan') as DemoPlan[];
    let plan = plans.find(record => record.payload.code === 'GO-DEMO-PLANO-001');
    let createdPlan = false;
    if (!plan) {
      plan = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'insurance_plan', title: 'Plano demonstrativo', operation_key: randomUUID(),
        payload: { code: 'GO-DEMO-PLANO-001', name: 'Plano demonstrativo', provider_id: provider.id },
      }) as DemoPlan;
      createdPlan = true;
    }
    plan = await ensureActiveRecord(records, 'insurance_plan', rootId, plan, 'Ativar o plano sintético para os exemplos de cobertura.');

    const coverages = await records.list('gastro-clinic', unit.id, root.id, '', 'patient_coverage') as DemoCoverage[];
    let createdCoverages = 0;
    for (let index = 0; index < fixtureCount; index += 1) {
      const ordinal = String(index + 1).padStart(3, '0');
      const patient = patientsByCode.get(`${codePrefix}${ordinal}`);
      if (!patient) throw new Error(`Não foi possível vincular a cobertura ao prontuário sintético ${ordinal}.`);
      const coverageExists = coverages.some(record => record.payload.patient_id === patient.id
        && record.payload.provider_id === provider.id);
      if (coverageExists) continue;
      const coverage = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'patient_coverage', title: `Cobertura demonstrativa · ${ordinal}`, operation_key: randomUUID(),
        payload: {
          patient_id: patient.id, provider_id: provider.id, plan_id: plan.id,
          member_number: `DEMO-BENEFICIARIO-${ordinal}`, expires_on: '2027-12-31',
          no_expiry: false, accommodation: 'Não informada',
        },
      }) as DemoCoverage;
      coverages.push(coverage);
      createdCoverages += 1;
    }

    const contacts = await records.list('gastro-clinic', unit.id, root.id, '', 'contact') as Array<{ id: string; title: string; payload: Record<string, unknown> & { name?: string } }>;
    let createdDemoContact = false;
    if (!contacts.some(record => record.payload.name === 'Contato administrativo demonstrativo')) {
      await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'contact', title: 'Contato administrativo demonstrativo', operation_key: randomUUID(),
        payload: { name: 'Contato administrativo demonstrativo', email: 'contato@example.invalid', phone: '0000000000', city: 'Castro', state: 'Paraná', observation: 'Registro sintético para validar a área de contatos auxiliares.' },
      });
      createdDemoContact = true;
    }
    const communicationTemplates = await records.list('gastro-clinic', unit.id, root.id, '', 'communication_template') as Array<{ id: string; payload: Record<string, unknown> & { name?: string } }>;
    let createdDemoCommunicationTemplate = false;
    if (!communicationTemplates.some(record => record.payload.name === 'Lembrete demonstrativo de consulta')) {
      await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'communication_template', title: 'Lembrete demonstrativo de consulta', operation_key: randomUUID(),
        payload: { name: 'Lembrete demonstrativo de consulta', template_type: 'sms_reminder', body: 'Olá #nome_paciente#, sua consulta está prevista para #data# às #horario#. Esta mensagem é apenas uma demonstração e não será enviada.' },
      });
      createdDemoCommunicationTemplate = true;
    }
    const communicationDrafts = await records.list('gastro-clinic', unit.id, root.id, '', 'communication_setting_draft') as Array<{ id: string; payload: Record<string, unknown> & { name?: string } }>;
    let createdDemoCommunicationDraft = false;
    if (!communicationDrafts.some(record => record.payload.name === 'Preferências demonstrativas · sem envio')) {
      await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'communication_setting_draft', title: 'Preferências demonstrativas · sem envio', operation_key: randomUUID(),
        payload: { name: 'Preferências demonstrativas · sem envio', channel: 'sms', send_sms: false, sms_send_time: '14:30 · horário fictício', custom_msg: 'Olá #nome_paciente#, esta é uma prévia sintética. Nenhuma mensagem será enviada.', send_email: false, receive_email: false, send_event_email: false, is_active: false },
      });
      createdDemoCommunicationDraft = true;
    }

    const appointments = await records.list('gastro-clinic', unit.id, root.id, '', 'appointment') as DemoAppointment[];
    const occupiedIntervals = appointments.filter(appointment => appointment.payload.professional_id === professional.id
      && ['scheduled', 'confirmed', 'waiting', 'completed', 'no_show'].includes(appointment.state))
      .map(appointment => ({ starts: Date.parse(String(appointment.payload.starts_at || '')), ends: Date.parse(String(appointment.payload.ends_at || '')) }))
      .filter(interval => Number.isFinite(interval.starts) && Number.isFinite(interval.ends) && interval.ends > interval.starts);
    const demoToday = new Date('2026-12-10T12:00:00.000Z');
    const businessDays: string[] = [];
    for (let offset = -10; offset <= 14; offset += 1) {
      const date = new Date(demoToday.getTime() + offset * 86_400_000);
      if (date.getUTCDay() >= 1 && date.getUTCDay() <= 5) businessDays.push(date.toISOString().slice(0, 10));
    }
    const demoSlots = businessDays.flatMap(day => [9, 10, 11, 13, 14, 15].map(hour => ({
      day, hour,
      starts: Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00-03:00`),
      ends: Date.parse(`${day}T${String(hour).padStart(2, '0')}:30:00-03:00`),
    })));
    let createdDemoAppointments = 0;
    let transitionedDemoAppointments = 0;
    const appointmentIndexes = [...Array(fixtureCount - 2).keys()];
    for (const index of appointmentIndexes) {
      const patient = patientsByCode.get(`${codePrefix}${String(index + 1).padStart(3, '0')}`);
      if (!patient) continue;
      const appointmentTitle = `Consulta demonstrativa · ${codePrefix}${String(index + 1).padStart(3, '0')}`;
      let appointment = appointments.find(record => record.title === appointmentTitle);
      if (!appointment) {
        const wantsUpcoming = index >= 12;
        const slotIndex = demoSlots.findIndex(slot => (wantsUpcoming ? slot.day >= '2026-12-10' : slot.day < '2026-12-10')
          && !occupiedIntervals.some(interval => interval.starts < slot.ends && interval.ends > slot.starts));
        if (slotIndex < 0) throw new Error('Não há horários sintéticos livres para preparar os agendamentos demonstrativos.');
        const [slot] = demoSlots.splice(slotIndex, 1);
        const startsAt = new Date(slot!.starts).toISOString();
        const endsAt = new Date(slot!.ends).toISOString();
        const payload = {
          patient_id: patient.id, professional_id: professional.id, service_id: service.id,
          insurance_provider_id: provider.id, starts_at: startsAt, ends_at: endsAt,
          purpose: 'Consulta sintética para demonstração da agenda; sem finalidade ou protocolo clínico.',
        };
        appointment = await records.create('gastro-clinic', unit.id, root.id, {
          kind: 'appointment', title: appointmentTitle, operation_key: randomUUID(), payload,
        }) as DemoAppointment;
        appointments.push(appointment);
        occupiedIntervals.push({ starts: slot!.starts, ends: slot!.ends });
        createdDemoAppointments += 1;
      }
      const targetState = index < 8 ? 'completed' : index < 10 ? 'no_show'
        : index < 12 ? 'completed' : index < 15 ? 'confirmed' : 'scheduled';
      if (appointment.state === 'scheduled' && targetState !== 'scheduled') {
        const transition = await records.transition('gastro-clinic', appointment.id, root.id, {
          state: targetState, expected_revision: appointment.revision,
          reason: 'Estado de agenda sintético para demonstração de filtros e relatórios; não representa atendimento real.', operation_key: randomUUID(),
        });
        appointment.state = String((transition as { state?: string }).state || targetState);
        appointment.revision = Number((transition as { revision?: number }).revision || appointment.revision + 1);
        transitionedDemoAppointments += 1;
      }
    }

    const waitlists = await records.list('gastro-clinic', unit.id, root.id, '', 'appointment_waitlist') as Array<{ id: string; title: string; revision: number; payload: Record<string, unknown> }>;
    let createdDemoWaitlist = 0;
    for (const index of [18, 19]) {
      const patient = patientsByCode.get(`${codePrefix}${String(index + 1).padStart(3, '0')}`);
      if (!patient) continue;
      const title = `Aguardando horário demonstrativo · ${codePrefix}${String(index + 1).padStart(3, '0')}`;
      if (waitlists.some(record => record.title === title)) continue;
      const waitlist = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'appointment_waitlist', title, operation_key: randomUUID(),
        payload: { patient_id: patient.id, professional_id: professional.id, starts_at: '2026-12-18T15:00:00.000Z', ends_at: '2026-12-18T15:30:00.000Z', purpose: 'Demonstração de lista de espera; sem necessidade clínica definida.', service_id: service.id, insurance_provider_id: provider.id },
      }) as { id: string; title: string; revision: number; payload: Record<string, unknown> };
      waitlists.push(waitlist);
      createdDemoWaitlist += 1;
    }

    const scheduleBlocks = await records.list('gastro-clinic', unit.id, root.id, '', 'schedule_block') as Array<{ id: string; title: string; state: string; revision: number; payload: Record<string, unknown> }>;
    let createdDemoScheduleBlock = false;
    let demoScheduleBlock = scheduleBlocks.find(record => record.title === 'Bloqueio demonstrativo · agenda administrativa');
    if (!demoScheduleBlock) {
      const occupiedBlocks = scheduleBlocks.filter(record => record.state === 'active' && record.payload.professional_id === professional.id)
        .map(record => ({ starts: Date.parse(String(record.payload.starts_at || '')), ends: Date.parse(String(record.payload.ends_at || '')) }))
        .filter(interval => Number.isFinite(interval.starts) && Number.isFinite(interval.ends) && interval.ends > interval.starts);
      let slot: { starts: number; ends: number } | undefined;
      for (let offset = 12; offset <= 45 && !slot; offset += 1) {
        const date = new Date(demoToday.getTime() + offset * 86_400_000);
        if (date.getUTCDay() < 1 || date.getUTCDay() > 5) continue;
        const day = date.toISOString().slice(0, 10);
        const starts = Date.parse(`${day}T16:00:00-03:00`);
        const ends = Date.parse(`${day}T17:00:00-03:00`);
        if ([...occupiedIntervals, ...occupiedBlocks].some(interval => interval.starts < ends && interval.ends > starts)) continue;
        slot = { starts, ends };
      }
      if (!slot) throw new Error('Não há intervalo livre para o bloqueio sintético demonstrativo.');
      demoScheduleBlock = await records.create('gastro-clinic', unit.id, root.id, {
        kind: 'schedule_block', title: 'Bloqueio demonstrativo · agenda administrativa', operation_key: randomUUID(),
        payload: { professional_id: professional.id, starts_at: new Date(slot.starts).toISOString(), ends_at: new Date(slot.ends).toISOString(), all_day: false, description: 'Bloqueio sintético para demonstrar a indisponibilidade de agenda.' },
      }) as typeof demoScheduleBlock;
      scheduleBlocks.push(demoScheduleBlock);
      createdDemoScheduleBlock = true;
    }
    const completedEncounters = await records.list('gastro-clinic', unit.id, root.id, '', 'encounter') as DemoEncounter[];
    const referenceLinks = await db.query<{ record_id: string; target_record_id: string; relation: string }>(
      `SELECT record_id,target_record_id,relation FROM extension_record_links WHERE workspace_id=$1`,
      [unit.id],
    );
    let createdReferenceLinks = 0;
    async function ensureReference(sourceId: string, targetId: string, targetRevision: number, relation: string) {
      if (referenceLinks.some(link => link.record_id === sourceId && link.target_record_id === targetId && link.relation === relation)) return;
      await records.link('gastro-clinic', sourceId, rootId, {
        target_id: targetId, target_revision: targetRevision, relation, operation_key: randomUUID(),
      });
      referenceLinks.push({ record_id: sourceId, target_record_id: targetId, relation });
      createdReferenceLinks += 1;
    }
    for (let index = 0; index < fixtureCount; index += 1) {
      const ordinal = String(index + 1).padStart(3, '0');
      const patient = patientsByCode.get(`${codePrefix}${ordinal}`);
      if (!patient) continue;
      const encounter = completedEncounters.find(record => record.state === 'completed'
        && record.payload.patient_id === patient.id && record.payload.professional_id === professional.id
        && record.title === `Consulta demonstrativa · ${codePrefix}${ordinal}`);
      if (!encounter) continue;
      const coverage = coverages.find(record => record.payload.patient_id === patient.id && record.payload.provider_id === provider.id);
      await ensureReference(patient.id, encounter.id, encounter.revision, 'Consulta de demonstração');
      await ensureReference(professional.id, encounter.id, encounter.revision, 'Atendimento realizado');
      await ensureReference(provider.id, encounter.id, encounter.revision, 'Consulta de paciente coberto');
      await ensureReference(plan.id, encounter.id, encounter.revision, 'Consulta sob plano demonstrativo');
      if (coverage) await ensureReference(coverage.id, encounter.id, encounter.revision, 'Consulta do beneficiário');
    }
    for (const appointment of appointments) {
      if (!appointment.title.startsWith('Consulta demonstrativa · GO-DEMO-SYN-')) continue;
      if (appointment.state !== 'completed') continue;
      const ordinal = appointment.title.slice('Consulta demonstrativa · GO-DEMO-SYN-'.length);
      const patient = patientsByCode.get(`${codePrefix}${ordinal}`);
      if (!patient) continue;
      await ensureReference(patient.id, appointment.id, appointment.revision, 'Agendamento demonstrativo');
      await ensureReference(professional.id, appointment.id, appointment.revision, 'Agenda do profissional demonstrativo');
      await ensureReference(service.id, appointment.id, appointment.revision, 'Serviço de agenda demonstrativo');
      await ensureReference(provider.id, appointment.id, appointment.revision, 'Convênio no agendamento demonstrativo');
      const coverage = coverages.find(record => record.payload.patient_id === patient.id && record.payload.provider_id === provider.id);
      if (coverage) await ensureReference(coverage.id, appointment.id, appointment.revision, 'Cobertura do agendamento demonstrativo');
      const encounter = completedEncounters.find(record => record.state === 'completed'
        && record.payload.patient_id === patient.id && record.payload.professional_id === professional.id);
      if (encounter) await ensureReference(appointment.id, encounter.id, encounter.revision, 'Atendimento relacionado ao agendamento demonstrativo');
    }
    const total = await db.one<{ count: number }>(
      `SELECT count(*)::int AS count FROM extension_records
       WHERE workspace_id=$1 AND plugin_id='gastro-clinic' AND kind='patient'
         AND payload->>'code' LIKE $2`,
      [unit.id, `${codePrefix}%`],
    );
    const visible = await records.list('gastro-clinic', unit.id, root.id, '', 'patient') as Array<{ payload: { code?: string } }>;
    const visibleSyntheticRecords = visible.filter(record => record.payload?.code?.startsWith(codePrefix)).length;
    const finalCoverages = await records.list('gastro-clinic', unit.id, root.id, '', 'patient_coverage') as DemoCoverage[];
    const syntheticPatientIds = new Set([...patientsByCode.values()].map(patient => patient.id));
    const visibleDemoCoverages = finalCoverages.filter(record => record.payload.provider_id === provider.id
      && typeof record.payload.patient_id === 'string' && syntheticPatientIds.has(record.payload.patient_id)).length;

    const existingInventoryProducts = await db.query<{ id: string; code: string; tracks_lots: boolean }>(
      'SELECT id,code,tracks_lots FROM gastro_inventory_products WHERE workspace_id=$1 AND archived_at IS NULL AND code=ANY($2::text[])',
      [unit.id, ['GO-DEMO-EST-001', 'GO-DEMO-EST-002']],
    );
    const inventoryProductsByCode = new Map(existingInventoryProducts.map(product => [product.code, product]));
    let createdInventoryProducts = 0;
    const productFixtures = [
      { code: 'GO-DEMO-EST-001', name: 'Material administrativo demonstrativo', unit: 'unidade', minimum: 5, tracks_lots: false },
      { code: 'GO-DEMO-EST-002', name: 'Insumo de demonstração com lote', unit: 'caixa', minimum: 8, tracks_lots: true },
    ];
    for (const fixture of productFixtures) {
      if (inventoryProductsByCode.has(fixture.code)) continue;
      const product = await inventory.createProduct(unit.id, rootId, fixture) as { id: string; code: string; tracks_lots: boolean };
      inventoryProductsByCode.set(fixture.code, product);
      createdInventoryProducts += 1;
    }
    const moveFixture = async (code: string, direction: 'entry' | 'exit', quantity: number, operationKey: string, lot?: { code: string; expires_on?: string } | { id: string }) => {
      const product = inventoryProductsByCode.get(code);
      if (!product) throw new Error(`O produto de demonstração ${code} não foi preparado.`);
      await inventory.move(unit.id, rootId, {
        product_id: product.id, direction, quantity, operation_key: operationKey,
        ...(direction === 'entry' && lot && 'code' in lot ? { lot_code: lot.code, expires_on: lot.expires_on } : {}),
        ...(direction === 'exit' && lot && 'id' in lot ? { lot_id: lot.id } : {}),
      });
    };
    await moveFixture('GO-DEMO-EST-001', 'entry', 24, '10000000-0000-4000-8000-000000000001');
    await moveFixture('GO-DEMO-EST-001', 'exit', 3, '10000000-0000-4000-8000-000000000002');
    await moveFixture('GO-DEMO-EST-002', 'entry', 30, '10000000-0000-4000-8000-000000000003', { code: 'LOTE-GO-DEMO-002', expires_on: '2027-12-31' });
    const lotTrackedProduct = inventoryProductsByCode.get('GO-DEMO-EST-002');
    if (!lotTrackedProduct) throw new Error('Produto demonstrativo com lote não encontrado.');
    const demoLots = await inventory.lots(lotTrackedProduct.id, rootId) as Array<{ id: string; code: string }>;
    const demoLot = demoLots.find(lot => lot.code === 'LOTE-GO-DEMO-002');
    if (!demoLot) throw new Error('Lote sintético de demonstração não foi criado.');
    await moveFixture('GO-DEMO-EST-002', 'exit', 2, '10000000-0000-4000-8000-000000000004', { id: demoLot.id });
    const demoMovements = await db.query<{ operation_key: string }>(
      'SELECT operation_key FROM gastro_inventory_movements WHERE workspace_id=$1 AND operation_key=ANY($2::uuid[])',
      [unit.id, [
        '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004',
      ]],
    );
    const syntheticMovementKeys = new Set([
      '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002',
      '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000004',
    ]);
    const visibleDemoMovements = demoMovements.filter(movement => syntheticMovementKeys.has(movement.operation_key)).length;

    const financeCategories = await finance.categories(unit.id, rootId);
    const receivableCategoryName = 'Serviços demonstrativos';
    const payableCategoryName = 'Suprimentos demonstrativos';
    let receivableCategory = financeCategories.find(category => category.direction === 'receivable' && category.name === receivableCategoryName);
    let payableCategory = financeCategories.find(category => category.direction === 'payable' && category.name === payableCategoryName);
    let createdFinanceCategories = 0;
    if (!receivableCategory) {
      receivableCategory = await finance.createCategory(unit.id, rootId, { direction: 'receivable', name: receivableCategoryName });
      createdFinanceCategories += 1;
    }
    if (!payableCategory) {
      payableCategory = await finance.createCategory(unit.id, rootId, { direction: 'payable', name: payableCategoryName });
      createdFinanceCategories += 1;
    }
    const costCenters = await finance.costCenters(unit.id, rootId);
    let createdFinanceCostCenter = false;
    if (!costCenters.some(center => center.name === 'Unidade demonstrativa')) {
      await finance.createCostCenter(unit.id, rootId, { name: 'Unidade demonstrativa' });
      createdFinanceCostCenter = true;
    }
    const paymentMethods = await finance.paymentMethods(unit.id, rootId);
    let paymentMethod = paymentMethods.find(method => method.method_type === 'pix' && method.display_name === 'Pix demonstrativo');
    let createdFinancePaymentMethod = false;
    if (!paymentMethod) {
      paymentMethod = await finance.createPaymentMethod(unit.id, rootId, { method_type: 'pix', display_name: 'Pix demonstrativo' });
      createdFinancePaymentMethod = true;
    }
    const bankAccounts = await finance.bankAccounts(unit.id, rootId);
    let cashAccount = bankAccounts.find(account => account.account_name === 'Caixa demonstrativo');
    let createdFinanceAccounts = 0;
    if (!cashAccount) {
      cashAccount = await finance.createBankAccount(unit.id, rootId, { account_name: 'Caixa demonstrativo', bank_name: 'Não é Conta Corrente (Ex: Caixinha)', opening_balance_minor: 150000, opening_balance_date: '2026-12-01' });
      createdFinanceAccounts += 1;
    }
    let bankAccount = bankAccounts.find(account => account.account_name === 'Conta bancária demonstrativa');
    if (!bankAccount) {
      bankAccount = await finance.createBankAccount(unit.id, rootId, { account_name: 'Conta bancária demonstrativa', bank_name: 'Banco do Brasil', opening_balance_minor: 350000, opening_balance_date: '2026-12-01' });
      createdFinanceAccounts += 1;
    }
    const receivable = await finance.createEntry(unit.id, rootId, {
      direction: 'receivable', category_id: receivableCategory.id, bank_account_id: bankAccount.id,
      amount_minor: 28000, due_on: '2026-12-15', operation_key: '20000000-0000-4000-8000-000000000001',
    });
    const payable = await finance.createEntry(unit.id, rootId, {
      direction: 'payable', category_id: payableCategory.id, bank_account_id: cashAccount.id,
      amount_minor: 14500, due_on: '2026-12-18', operation_key: '20000000-0000-4000-8000-000000000002',
    });
    await finance.settle(unit.id, rootId, receivable.id, {
      amount_minor: 7500, payment_method_id: paymentMethod.id, operation_key: '20000000-0000-4000-8000-000000000003',
    });
    const accountTransfers = await finance.accountTransfers(unit.id, rootId, 300);
    let createdFinanceTransfer = false;
    if (!accountTransfers.some(transfer => transfer.note === 'Transferência sintética para demonstração')) {
      await finance.createAccountTransfer(unit.id, rootId, {
        source_account_id: cashAccount.id, destination_account_id: bankAccount.id, amount_minor: 2000,
        transfer_date: '2026-12-10', note: 'Transferência sintética para demonstração', operation_key: '20000000-0000-4000-8000-000000000004',
      });
      createdFinanceTransfer = true;
    }
    const financeSummary = await finance.summary(unit.id, rootId);

    const demoNoteTitle = 'Demonstração · rotina administrativa da unidade';
    let createdDemoAnnotation = false;
    const demoNote = await db.one<{ id: string }>('SELECT id FROM notebooks WHERE owner_id=$1 AND title=$2', [rootId, demoNoteTitle]);
    if (!demoNote) {
      await db.query(`INSERT INTO notebooks(owner_id,title,content_html) VALUES($1,$2,$3)`, [
        rootId, demoNoteTitle,
        '<h1>Rotina administrativa demonstrativa</h1><p>Conteúdo totalmente sintético para o teste de ponta a ponta da unidade. Não contém dados de pessoas nem informação clínica.</p><ul><li>Conferir os cadastros demonstrativos da equipe.</li><li>Revisar os horários sintéticos da agenda.</li><li>Verificar os exemplos de estoque e do financeiro administrativo.</li></ul>',
      ]);
      createdDemoAnnotation = true;
    }
    const sidebar = new GastroClinicSidebarService(records, new GastroUnitsService(db, new AccessService(db)));
    const recent = await sidebar.recentRecords(root.id, 10, unit.id);
    const visibleRecentSyntheticRecords = recent.filter(record => record.title.startsWith('Demonstração ·')).length;
    const syntheticEncounterPatientIds = new Set(completedEncounters.filter(record => record.state === 'completed'
      && typeof record.payload.patient_id === 'string' && record.title.startsWith('Consulta demonstrativa · GO-DEMO-SYN-'))
      .map(record => String(record.payload.patient_id)));
    const syntheticPatientHistoryCount = [...patientsByCode.values()].filter(patient => syntheticEncounterPatientIds.has(patient.id)).length;
    console.log(JSON.stringify({ unit: unit.name, created, updated, createdProfessional, createdDemoTeam, createdDemoSpecialty, createdDemoService, createdDemoSchedule, createdTemplates, updatedTemplates, createdDemoContact, createdDemoCommunicationTemplate, createdDemoCommunicationDraft, createdDemoAppointments, transitionedDemoAppointments, demoAppointments: appointments.filter(record => record.title.startsWith('Consulta demonstrativa · GO-DEMO-SYN-')).length, createdDemoWaitlist, demoWaitlist: waitlists.filter(record => record.title.startsWith('Aguardando horário demonstrativo · GO-DEMO-SYN-')).length, createdDemoScheduleBlock, completedConsultations, syntheticPatientHistoryCount, patientsWithHistory: syntheticPatientHistoryCount, patientsWithoutHistory: Math.max(0, fixtureCount - syntheticPatientHistoryCount), createdProvider, createdPlan, createdCoverages, createdReferenceLinks, createdInventoryProducts, demoInventoryProducts: inventoryProductsByCode.size, demoInventoryMovements: visibleDemoMovements, createdFinanceCategories, createdFinanceCostCenter, createdFinancePaymentMethod, createdFinanceAccounts, createdFinanceTransfer, demoFinanceEntries: (await finance.entries(unit.id, rootId, 'all', 'all', 500)).filter(entry => [receivable.id, payable.id].includes(entry.id)).length, financeSummary, createdDemoAnnotation, syntheticRecords: total?.count || 0, readableThroughRecordsService: visibleSyntheticRecords, demoCoverages: visibleDemoCoverages, shownByRecentRecordsMenu: visibleRecentSyntheticRecords }));
  } finally {
    await db.pool.end();
  }
}

void main().catch(error => {
  console.error(error instanceof Error ? error.stack || error.message : 'Falha ao carregar registros sintéticos.');
  process.exitCode = 1;
});
