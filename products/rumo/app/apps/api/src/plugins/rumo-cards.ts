import type { AssistantPluginDefinition } from "./rumo-assistant.contract";
import type { PluginDefinition } from "./contract";

/** Personal task fields for Rumo. AI assistance is optional and independent. */
export const rumoTasksCardsPlugin: AssistantPluginDefinition = {
  id: "rumo-tasks-cards",
  name: "Tarefas do Rumo",
  version: "1.0.0",
  parentPlugin: "cards",
  dependencies: ["cards"],
  configuration: [{ key: "RUMO_TASK_REMINDER_INTERVAL_MS", label: "Intervalo do verificador de lembretes (ms)", type: "number", secret: false, min: 10_000, max: 3_600_000 }],
  scope: "workspace",
  description:
    "Especialização pessoal de tarefas; não contém execução de código nem exige IA.",
  capabilities: [{ id: "assistant-read", name: "Consultar tarefas no assistente", permissions: ["plugin.rumo-tasks-cards.read"] }],
  assistantTools: [{
    id: "pending-tasks", name: "Tarefas pendentes", domain: "tasks", description: "Lista tarefas abertas autorizadas e com vencimento no período perguntado.",
    keywords: ["tarefa", "tarefas", "pendente", "pendentes", "vencimento", "vencer", "atrasada", "atrasadas", "prazo"],
    permissions: ["plugin.rumo-tasks-cards.read"], readOnly: true,
    inputSchema: { type: "object", properties: { question: { type: "string", minLength: 1, maxLength: 4000 } }, required: ["question"], additionalProperties: false },
    outputSchema: { type: "object" }, maxOutputBytes: 12000,
    async execute(input, context) {
      const service=context.services?.rumoTaskCards as { listForAssistant(ownerId:string,question:string):Promise<unknown> }|undefined;
      if(!service||typeof context.userId!=="string")throw new Error("Consulta de tarefas indisponível.");
      return service.listForAssistant(context.userId,String(input.question));
    },
  }],
  handlesRoute: (path) => /^\/cards\/[0-9a-f-]{36}\/tasks(?:\/|$)/.test(path),
  routePermission: () => null,
  contributions: {
    cardTypes: [
      { id: "rumo-task", name: "Tarefa", slots: ["rumo.task"] },
    ],
    cardLayouts: [
      {
        id: "rumo-task.fields",
        name: "Tarefa do Rumo",
        slots: ["rumo.task"],
        fields: [
          { key: "status", label: "Estado da tarefa", type: "select", maxLength: 20, showOnCard: true, options: [
            { value: "open", label: "Em aberto" },
            { value: "completed", label: "Concluída" },
          ] },
          { key: "category", label: "Categoria", type: "text", maxLength: 120, showOnCard: true },
          { key: "recurrence", label: "Recorrência", type: "select", maxLength: 20, options: [
            { value: "none", label: "Não se repete" },
            { value: "daily", label: "Diária" },
            { value: "weekly", label: "Semanal" },
            { value: "monthly", label: "Mensal" },
          ] },
          { key: "reminder_note", label: "Lembrete", type: "text", maxLength: 500 },
        ],
      },
    ],
  },
};

/**
 * Local marketplace lifecycle and metadata. OLX transport remains in the
 * separate rumo-olx adapter; this plugin has no external side effects.
 */
export const rumoMarketplaceCardsPlugin: PluginDefinition = {
  id: "rumo-marketplace-cards",
  name: "Anúncios do Rumo",
  version: "1.0.0",
  parentPlugin: "cards",
  dependencies: ["cards"],
  scope: "workspace",
  description:
    "Cards de anúncios que referenciam os anúncios locais do Rumo; publicação externa permanece no adaptador OLX.",
  handlesRoute: (path) => /^\/marketplace-cards\/(?:listings|products)(?:\/|$)/.test(path) || /^\/cards\/[0-9a-f-]{36}\/marketplace(?:\/|$)/.test(path),
  routePermission: () => null,
  capabilities: [
    { id: "read", name: "Consultar anúncios", permissions: ["plugin.rumo-marketplace-cards.read"] },
    { id: "write", name: "Editar anúncios", permissions: ["plugin.rumo-marketplace-cards.write"] },
    { id: "publish", name: "Publicar anúncios", permissions: ["plugin.rumo-marketplace-cards.publish"] },
  ],
  contributions: {
    cardTypes: [{ id: "rumo-marketplace-listing", name: "Anúncio", slots: ["rumo.marketplace.listing"] }],
    cardLayouts: [{ id: "rumo-marketplace-listing.link", name: "Anúncio vinculado", slots: ["rumo.marketplace.listing"] }],
  },
};
