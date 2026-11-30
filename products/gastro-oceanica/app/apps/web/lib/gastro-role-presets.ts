export type GastroRolePreset = {
  id: string;
  name: string;
  summary: string;
  permissions: string[];
};

/** Least-privilege starting points for separate administrative modules. */
export const gastroRolePresets: GastroRolePreset[] = [
  {
    id: "gastro_reception_operator",
    name: "Recepção · Cadastros e agenda",
    summary: "Acessa a área clínica e administra pessoas atendidas, agendamentos, lista de espera e bloqueios. Outros registros continuam sujeitos às ACLs por registro. Não inclui edição de antecedentes de saúde, atendimentos, catálogos ou módulos financeiros.",
    permissions: [
      "plugin.gastro-clinic.read",
      "plugin.gastro-clinic.patient.write",
      "plugin.gastro-clinic.appointment.write",
      "plugin.gastro-clinic.appointment_waitlist.write",
      "plugin.gastro-clinic.schedule_block.write",
    ],
  },
  {
    id: "gastro_team_catalog_operator",
    name: "Equipes · Cadastro",
    summary: "Consulta a Gastro e administra somente o catálogo administrativo de equipes. Não concede acesso clínico nem associa equipes a privilégios de usuários.",
    permissions: ["plugin.gastro-clinic.read", "plugin.gastro-clinic.team_catalog.write"],
  },
  {
    id: "gastro_finance_reader",
    name: "Financeiro · Consulta",
    summary: "Consulta lançamentos do financeiro administrativo.",
    permissions: ["plugin.gastro-finance.read"],
  },
  {
    id: "gastro_finance_operator",
    name: "Financeiro · Operação",
    summary: "Consulta e administra lançamentos do financeiro administrativo.",
    permissions: ["plugin.gastro-finance.read", "plugin.gastro-finance.write"],
  },
  {
    id: "gastro_inventory_operator",
    name: "Estoque · Operação",
    summary: "Consulta e administra produtos, lotes e movimentos do estoque.",
    permissions: ["plugin.gastro-inventory.read", "plugin.gastro-inventory.write"],
  },
  {
    id: "gastro_reports_reader",
    name: "Relatórios · Consulta",
    summary: "Consulta os relatórios administrativos disponíveis.",
    permissions: ["plugin.gastro-reports.read"],
  },
];
