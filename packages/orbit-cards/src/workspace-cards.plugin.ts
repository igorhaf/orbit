/** Workspace manages and orchestrates demands; Forge remains the code executor. */
type WorkspaceCardsPluginShape = {
  id: string;
  name: string;
  version: string;
  description: string;
  parentPlugin: string;
  dependencies: string[];
  scope: "workspace";
  contributions: {
    cardTypes: Array<{ id: string; name: string; description: string; slots: string[] }>;
    cardLayouts: Array<{
      id: string;
      name: string;
      slots: string[];
      fields: Array<{ key: string; label: string; type: "text" | "textarea" | "select"; maxLength?: number; showOnCard?: boolean }>;
    }>;
  };
};

export const workspaceCardsPlugin: WorkspaceCardsPluginShape = {
  id: "workspace-cards",
  name: "Cartões do Workspace",
  version: "1.0.0",
  description:
    "Especialização de gestão e desenvolvimento de demandas, com despacho de execução ao Forge.",
  parentPlugin: "cards",
  dependencies: ["cards"],
  scope: "workspace",
  contributions: {
    cardTypes: [
      {
        id: "workspace-demand",
        name: "Demanda do Workspace",
        description:
          "Demanda com facetas de gestão e desenvolvimento no mesmo cartão.",
        slots: ["workspace.management", "workspace.development", "workspace.forge"],
      },
    ],
    cardLayouts: [
      {
        id: "workspace-demand.facets",
        name: "Demanda do Workspace",
        slots: ["workspace.management", "workspace.development", "workspace.forge"],
        fields: [
          { key: "goal", label: "Objetivo", type: "textarea", maxLength: 4000, showOnCard: true },
          { key: "requirements", label: "Requisitos e critérios de aceite", type: "textarea", maxLength: 12000 },
          { key: "forge_execution_id", label: "Execução Forge vinculada", type: "text", maxLength: 200 },
        ],
      },
    ],
  },
};
