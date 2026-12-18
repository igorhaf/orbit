import type { CodexModelOption } from "./ai/codex-provider";

export type AssistantModelChoice = { model: string; effort: string; source: "preferred" | "provider_default" | "provider_available" };

/** Selects only models and efforts reported by the active provider. */
export function resolveAssistantModel(models: readonly CodexModelOption[], preferredModel = "gpt-6-luna", preferredEffort = "low"): AssistantModelChoice {
  const available = models.filter(model => model.id && model.reasoningEfforts.length > 0);
  if (!available.length) throw new Error("O provedor não informou modelos utilizáveis para o assistente.");
  const preferred = available.find(model => model.id === preferredModel);
  const providerDefault = available.find(model => model.isDefault);
  const selected = preferred || providerDefault || available[0]!;
  const effort = selected.reasoningEfforts.includes(preferredEffort) ? preferredEffort : selected.defaultReasoningEffort;
  if (!selected.reasoningEfforts.includes(effort)) throw new Error("O provedor informou um esforço incompatível com o modelo selecionado.");
  return { model: selected.id, effort, source: preferred ? "preferred" : providerDefault ? "provider_default" : "provider_available" };
}
