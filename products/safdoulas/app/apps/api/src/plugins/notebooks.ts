import type { PluginDefinition } from "./contract";

/** Common parent contract for the existing account-scoped notebooks feature. */
export const notebooksPlugin: PluginDefinition = {
  id: "notebooks",
  name: "Cadernos",
  version: "1.0.0",
  scope: "account",
  description: "Anotações pessoais e compartilháveis; o armazenamento e as permissões permanecem no Core.",
  capabilities: [
    { id: "read", name: "Consultar cadernos", permissions: ["notebooks.read"] },
    { id: "write", name: "Gerenciar cadernos", permissions: ["notebooks.write"] },
  ],
};
