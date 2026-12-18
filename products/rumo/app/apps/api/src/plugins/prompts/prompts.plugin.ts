export const promptsPlugin = {
  id: "prompts",
  name: "Prompts",
  version: "1.0.0",
  description: "Base reutilizável de sessões, histórico, contexto, ferramentas, streaming e métricas de prompts.",
  scope: "account" as const,
  handlesRoute: (path: string) => /^\/cards\/[^/]+\/(?:prompt|prompt-runs|prompt-preview|prompt-settings|prompt-contexts)(?:\/|$)/.test(path)
    || /^\/(?:boards\/[^/]+\/prompt-settings|prompt-contexts)(?:\/|$)/.test(path),
  routePermission: (path: string, method: string) => /^\/prompt-contexts(?:\/|$)/.test(path) ? "root.only" : `boards.${["GET", "HEAD"].includes(method) ? "read" : "write"}`,
  capabilities: [
    { id: "read", name: "Consultar sessões de prompts", permissions: ["plugin.prompts.read"] },
    { id: "write", name: "Enviar prompts", permissions: ["plugin.prompts.write"] },
  ],
};

export const workspacePromptPlugin = {
  id: "workspace-prompt",
  name: "Workspace Prompt",
  version: "1.0.0",
  description: "Especialização de codificação, goals, contexto técnico, execuções e feedbacks do Workspace.",
  parentPlugin: "prompts",
  dependencies: ["prompts", "ai"],
  scope: "workspace" as const,
  capabilities: [
    { id: "workspace.read", name: "Consultar prompts técnicos", permissions: ["ai.read"] },
    { id: "workspace.write", name: "Executar prompts técnicos", permissions: ["ai.write"] },
  ],
  // Route ownership reuses the same board permission used by the former AI
  // route fallback; host guards still add execution/AI and board-membership checks.
  handlesRoute: (path: string) => /^\/cards\/ai(?:\/|$)/.test(path)
    || /^\/cards\/[^/]+\/(?:ai(?:\/|$)|comments\/ai(?:\/|$)|prompt(?:\/|$)|prompt-runs(?:\/|$)|prompt-preview(?:\/|$)|prompt-settings(?:\/|$)|prompt-contexts(?:\/|$))/.test(path)
    || /^\/boards\/[^/]+\/prompt-settings$/.test(path)
    || /^\/prompt-contexts(?:\/|$)/.test(path),
  routePermission: (path: string, method: string) => /^\/prompt-contexts(?:\/|$)/.test(path) ? "root.only" : `boards.${["GET", "HEAD"].includes(method) ? "read" : "write"}`,
};
