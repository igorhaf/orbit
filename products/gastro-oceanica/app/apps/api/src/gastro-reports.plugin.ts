import { Controller, Get, HttpException, Inject, Injectable, Param, Query, Req } from '@nestjs/common';
import type { AccessRequest } from './access/access';
import { AccessService, id } from './access/access';
import { Db } from './db';
import { PluginRegistry } from './execution/registries';
import type { PluginDefinition, ProfileSimulationExample } from './plugins/contract';
import { ExtensionRecords } from './plugins/records/records.service';

import { ReportUseCases } from './application/gastro-reports';
import { ReportRepository } from './infrastructure/gastro-reports';
import type { ReportRecord } from './domain/gastro-reports';
const fail = (message: string, status = 400): never => {
  throw new HttpException(message, status);
};
export const gastroReportsPlugin: PluginDefinition = {
  id: 'gastro-reports',
  name: 'Relatórios administrativos',
  version: '1.3.0',
  parentPlugin: 'gastro-clinic',
  dependencies: ['gastro-clinic'],
  description:
    'Consultas administrativas somente de leitura de agenda, atendimentos, indicadores demográficos, aniversariantes e cadastros por indicação.',
  capabilities: [
    { id: 'read', name: 'Consultar relatórios administrativos', permissions: ['plugin.gastro-reports.read'] },
  ],
  handlesRoute: (path) => /^\/gastro-reports(?:\/|$)/.test(path),
  routePermission: () => null,
  contributions: {
    navigation: [
      {
        id: 'gastro-reports',
        label: 'Relatórios',
        href: '/gastro-reports',
        permission: 'plugin.gastro-reports.read',
        order: 27,
        group: { id: 'gastro-operations', label: 'Operações', order: 3 },
        section: { id: 'insights', label: 'Indicadores', order: 1 },
      },
    ],
    profileSimulationExamples: (context): readonly ProfileSimulationExample[] => {
      if (!context.permissions.includes('plugin.gastro-reports.read')) return [];
      const examples: ProfileSimulationExample[] = [
        {
          id: 'attendances-demo',
          title: 'Atendimentos concluídos',
          type: 'relatório',
          state: 'somente leitura',
          description: 'Exemplo sintético de agrupamento; nenhum dado de pessoas é consultado.',
          is_demo: true,
        },
      ];
      if (context.permissions.includes('plugin.gastro-clinic.read'))
        examples.push(
          {
            id: 'age-distribution-demo',
            title: 'Distribuição etária',
            type: 'indicador demográfico',
            state: 'somente leitura',
            description:
              'Faixas fictícias: 20–29 anos · 6 pessoas; 30–39 anos · 8 pessoas. Totais demonstrativos, sem consulta a registros.',
            is_demo: true,
          },
          {
            id: 'birthdays-demo',
            title: 'Aniversariantes do dia',
            type: 'agenda administrativa',
            state: 'somente leitura',
            description: 'Exemplo sintético com nomes fictícios; nenhum dado de nascimento real é consultado.',
            is_demo: true,
          },
        );
      return examples;
    },
  },
};

@Injectable()
export class GastroReportsService extends ReportUseCases {
  constructor(
    @Inject(Db) db: Db,
    @Inject(AccessService) access: AccessService,
    @Inject(PluginRegistry) plugins: PluginRegistry,
    @Inject(ExtensionRecords) records: ExtensionRecords,
  ) {
    super(new ReportRepository(db), {
      id,
      fail,
      enabled: () => plugins.isEnabled('gastro-reports'),
      require: (...args) => access.require(...args),
      has: (...args) => access.has(...args),
      async read(recordId, user) {
        try {
          return (await records.detail('gastro-clinic', recordId, user)) as ReportRecord;
        } catch (error) {
          if (error instanceof HttpException && [403, 404].includes(error.getStatus())) return null;
          throw error;
        }
      },
    });
  }
}
@Controller('gastro-reports')
export class GastroReportsController {
  constructor(@Inject(GastroReportsService) private readonly reports: GastroReportsService) {}
  @Get('workspaces/:workspace/birthdays') birthdays(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('day') day: string,
  ) {
    return this.reports.birthdays(workspace, String(req.orbitUser), day);
  }

  @Get('workspaces/:workspace/agenda-overview') agendaOverview(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('from') from: string,
    @Query('through') through: string,
    @Query('professional_id') professionalId: string,
  ) {
    return this.reports.agendaOverview(workspace, String(req.orbitUser), from, through, professionalId);
  }

  @Get('workspaces/:workspace/professionals') professionalOptions(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
  ) {
    return this.reports.professionalOptions(workspace, String(req.orbitUser));
  }

  @Get('workspaces/:workspace/completed-appointments') completedAppointments(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('from') from: string,
    @Query('through') through: string,
    @Query('group_by') groupBy: string,
    @Query('sub_group_by') subgroupBy: string,
    @Query('period_mode') periodMode: string,
  ) {
    return this.reports.completedAppointments(
      workspace,
      String(req.orbitUser),
      from,
      through,
      groupBy,
      subgroupBy,
      periodMode,
    );
  }

  @Get('workspaces/:workspace/patient-absences') patientAbsences(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('from') from: string,
    @Query('through') through: string,
    @Query('period_mode') periodMode: string,
  ) {
    return this.reports.patientAbsences(workspace, String(req.orbitUser), from, through, periodMode);
  }

  @Get('workspaces/:workspace/patients-by-indication') patientsByIndication(
    @Req() req: AccessRequest,
    @Param('workspace') workspace: string,
    @Query('from') from: string,
    @Query('through') through: string,
  ) {
    return this.reports.patientsByIndication(workspace, String(req.orbitUser), from, through);
  }
}
