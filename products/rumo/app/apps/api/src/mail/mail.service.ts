import type {PluginDefinition} from '../plugins/contract';
import type {MailService} from '../adapters/mail';
export {MailService} from '../adapters/mail';
export {MailController} from '../api/mail.controller';
const objectSchema = { type: "object", additionalProperties: true };
const composeSchema = {
  type: "object",
  required: ["to", "subject"],
  properties: {
    to: { type: "array", minItems: 1, items: { type: "object", required: ["address"], properties: { address: { type: "string" }, name: { type: "string" } } } },
    cc: { type: "array", items: { type: "object" } },
    bcc: { type: "array", items: { type: "object" } },
    subject: { type: "string", maxLength: 998 },
    text: { type: "string", maxLength: 200000 },
    html: { type: "string", maxLength: 200000 },
    threadId: { type: "string" },
    replyToMessageId: { type: "string" },
  },
};

export const mailPluginDefinition = (providerId: "gmail" | "outlook_mail", name: string, service: MailService): PluginDefinition => {
  const execute = (operation: "draft" | "send" | "reply") => async (input: Record<string, unknown>, context: { userId?: string; connectionId?: string }) => {
    if (!context.userId || !context.connectionId) throw new Error("Conexão de e-mail obrigatória.");
    return { type: "mail", label: operation, value: await service.compose(context.userId, providerId, context.connectionId, operation, input) };
  };
  const read = (action: "search" | "get_thread" | "get_message") => async (input: Record<string, unknown>, context: { userId?: string; connectionId?: string }) => {
    if (!context.userId || !context.connectionId) throw new Error("Conexão de e-mail obrigatória.");
    const value = action === "search"
      ? await service.list(context.userId, providerId, context.connectionId, String(input.query || ""))
      : action === "get_thread"
        ? await service.thread(context.userId, providerId, context.connectionId, String(input.threadId || ""))
        : await service.message(context.userId, providerId, context.connectionId, String(input.messageId || ""));
    return { type: "mail", label: action, value };
  };
  return {
    id: providerId,
    name,
    version: "1.0.0",
    scope: "account",
    configuration:providerId==='gmail'?[{key:'GOOGLE_GMAIL_REDIRECT_URI',label:'URL de retorno OAuth do Gmail',secret:false}]:[],
    capabilities: [
      { id: "mail.read", name: "Ler e pesquisar mensagens", permissions: ["mail.read"] },
      { id: "mail.draft", name: "Criar rascunhos", permissions: ["mail.draft"] },
      { id: "mail.send", name: "Enviar e responder mensagens", permissions: ["mail.send"] },
    ],
    actions: [
      { id: "search", name: "Pesquisar e-mail", permissions: ["mail.read"], requiredCapabilities: ["mail.read"], inputSchema: { type: "object", required: ["query"], properties: { query: { type: "string", minLength: 1, maxLength: 500 } }, additionalProperties: false }, outputSchema: objectSchema, execute: read("search") },
      { id: "get_thread", name: "Obter conversa", permissions: ["mail.read"], requiredCapabilities: ["mail.read"], inputSchema: { type: "object", required: ["threadId"], properties: { threadId: { type: "string" } }, additionalProperties: false }, outputSchema: objectSchema, execute: read("get_thread") },
      { id: "get_message", name: "Obter mensagem", permissions: ["mail.read"], requiredCapabilities: ["mail.read"], inputSchema: { type: "object", required: ["messageId"], properties: { messageId: { type: "string" } }, additionalProperties: false }, outputSchema: objectSchema, execute: read("get_message") },
      { id: "create_draft", name: "Criar rascunho", permissions: ["mail.draft"], requiredCapabilities: ["mail.draft"], inputSchema: composeSchema, outputSchema: objectSchema, execute: execute("draft") },
      { id: "send", name: "Enviar e-mail", permissions: ["mail.send"], requiredCapabilities: ["mail.send"], inputSchema: composeSchema, outputSchema: objectSchema, execute: execute("send") },
      { id: "reply", name: "Responder e-mail", permissions: ["mail.send"], requiredCapabilities: ["mail.send"], inputSchema: { ...composeSchema, required: ["to", "subject", "threadId", "replyToMessageId"] }, outputSchema: objectSchema, execute: execute("reply") },
    ],
        connectionProvider: { id: providerId === "gmail" ? "google-oauth" : "microsoft-oauth", name: providerId === "gmail" ? "Google OAuth" : "Microsoft OAuth", supportsMultiple: true, capabilities: ["mail.read", "mail.draft", "mail.send"] },
    contributions: {
      cardActions: [
        { id: `${providerId}.create_draft`, label: `Criar rascunho no ${name}` },
        { id: `${providerId}.send`, label: `Enviar pelo ${name}`, confirmation: true },
        { id: `${providerId}.reply`, label: `Responder pelo ${name}`, confirmation: true },
      ],
                  notifications: [{ id: "new_email", label: "Novo e-mail" }],
      resourceRenderers: [{ resourceTypes: ["mail_thread", "mail_message"], component: "mail-preview" }],
      settings: [{ id: providerId, label: name, href: `/plugins?configure=${providerId}` }],
    },
  };
};
