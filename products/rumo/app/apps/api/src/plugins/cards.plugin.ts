/**
 * Optional AI-independent base for products that use Orbit boards and cards.
 * Persistence and authorization remain owned by the shared Orbit host; domain
 * plugins add card types, layouts, and workflows through plugin contributions.
 */
type CardsPluginShape = {
  id: string;
  name: string;
  version: string;
  description: string;
  scope: "workspace";
  capabilities: Array<{ id: string; name: string; permissions: string[] }>;
  contributions: {
    cardTypes: Array<{ id: string; name: string; description: string; slots: string[] }>;
    notifications: Array<{ id: string; label: string }>;
  };
  handlesRoute: (path: string) => boolean;
  routePermission: (path: string, method: string) => null;
};

export const cardsPlugin: CardsPluginShape = {
  id: "cards",
  name: "Cartões",
  version: "1.1.0",
  description:
    "Quadros, listas, cartões, movimentação e colaboração genérica. Não depende de IA nem de regras de domínio.",
  scope: "workspace",
  capabilities: [
    { id: "read", name: "Consultar cartões", permissions: ["boards.read"] },
    { id: "write", name: "Editar cartões", permissions: ["boards.write"] },
  ],
  contributions: {
    cardTypes: [
      {
        id: "business-management",
        name: "Gestão de negócio",
        description: "Demanda operacional ou de negócio; não inicia execução de código.",
        slots: [],
      },
    ],
    notifications: [
      { id: "assignment", label: "Atribuições" },
      { id: "comment", label: "Comentários" },
      { id: "mention", label: "Menções" },
      { id: "card_updated", label: "Atualizações de cartão" },
      { id: "card_execution", label: "Execuções de cartão" },
    ],
  },
  handlesRoute: (path: string) =>
    path !== "/marketplace-cards/listings" &&
    !/^\/cards\/[0-9a-f-]{36}\/marketplace(?:\/|$)/.test(path) &&
    !/^\/cards\/[0-9a-f-]{36}\/tasks(?:\/|$)/.test(path) &&
    (/^\/(?:boards|lists|cards|comments|checklists|attachments)(?:\/|$)/.test(path) ||
      /^\/(?:search|saved-searches)(?:\/|$)/.test(path)),
  routePermission: () => null,
};
