import type { AssistantPluginDefinition } from "./rumo-assistant.contract";

export const rumoAssistantPlugin: AssistantPluginDefinition = {
  id: "rumo-assistant",
  name: "Rumo Assistant",
  version: "1.0.0",
  parentPlugin: "prompts",
  dependencies: ["prompts", "ai"],
  scope: "account",
  description: "Conversa read-only com ferramentas de consulta dos plugins ativos e autorizados do Rumo.",
  capabilities: [
    { id: "read", name: "Consultar o assistente", permissions: ["plugin.rumo-assistant.read"] },
    { id: "write", name: "Enviar mensagens ao assistente", permissions: ["plugin.rumo-assistant.write"] },
    { id: "calendar-read", name: "Consultar calendários autorizados", permissions: ["calendar.read"] },
  ],
  assistantTools: [{
    id: "calendar-events", name: "Compromissos do calendário", domain: "calendar", description: "Consulta eventos dos calendários visíveis e selecionados pelo usuário no período solicitado.",
    keywords: ["agenda", "compromisso", "compromissos", "evento", "eventos", "reunião", "reuniao", "calendário", "calendario", "amanhã", "amanha", "hoje", "semana"],
    permissions: ["calendar.read"], readOnly: true,
    inputSchema: { type: "object", properties: { question: { type: "string", minLength: 1, maxLength: 4000 } }, required: ["question"], additionalProperties: false },
    outputSchema: { type: "object", properties: { period: { type: "string" }, events: { type: "array" } }, required: ["period", "events"], additionalProperties: false }, maxOutputBytes: 16000,
    async execute(input, context) {
      const calendar=context.services?.calendar as { items(ownerId:string,start:string,end:string):Promise<Array<Record<string,unknown>>> }|undefined;
      const period=context.services?.resolvePeriod as ((question:string)=>{label:string;start:Date;end:Date})|undefined;
      if(!calendar||!period||!context.userId)throw new Error("Consulta de calendário indisponível.");
      const range=period(String(input.question));
      const events=await calendar.items(context.userId,range.start.toISOString(),range.end.toISOString());
      return {period:range.label,events:events.slice(0,50).map(event=>({title:event.title,start:event.start,end:event.end,allDay:event.allDay,location:event.location,status:event.status,source_id:event.sourceId}))};
    },
  }],
  contributions: { navigation: [{ id: "rumo-assistant", label: "Assistente", href: "/assistant", permission: "plugin.rumo-assistant.read", order: 35, group: { id: "personal", label: "Pessoal", order: 15 } }] },
  handlesRoute: path => /^\/assistant(?:\/|$)/.test(path),
  routePermission: (path,method) => `${['GET','HEAD'].includes(method)?'plugin.rumo-assistant.read':'plugin.rumo-assistant.write'}`,
};
