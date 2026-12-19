import { api, send } from "./api-client";
import type { Activity, AiModel, AiProject } from "./api-contract";
import { remember } from "./history";

/** Shared board-tool requests; product-specific panels stay with each runtime. */
export function loadBoardActivity(boardId: string, commentsOnly: boolean) {
  return api<Activity[]>(`/boards/${boardId}/activity?commentsOnly=${commentsOnly}`);
}

export async function loadBoardAiDefaults() {
  const [models, projects] = await Promise.all([
    api<AiModel[]>("/ai/models"),
    api<AiProject[]>("/ai/projects"),
  ]);
  return { models, projects };
}

export function recordBoardDescriptionChange(boardId: string, before: string, description: string) {
  remember({
    label: "editar descrição do quadro",
    undo: [{ path: `/boards/${boardId}`, method: "PATCH", body: { description: before } }],
    redo: [{ path: `/boards/${boardId}`, method: "PATCH", body: { description } }],
  });
}

export function uploadBoardBackground(
  boardId: string,
  file: File,
  run: (action: () => Promise<unknown>) => Promise<boolean>,
  onError: (message: string) => void,
) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 1500000) {
    onError("Escolha PNG, JPEG ou WebP com até 1,5 MB.");
    return;
  }
  const reader = new FileReader();
  reader.onload = async () => {
    if (typeof reader.result === "string")
      await run(() => send(`/boards/${boardId}/background`, "POST", { data_url: reader.result }));
  };
  reader.onerror = () => onError("Não foi possível ler a imagem.");
  reader.readAsDataURL(file);
}
