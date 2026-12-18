export type PromptAgentCandidate = {
  source: string;
  agent?: string | null;
  model?: string | null;
  effort?: string | null;
  projectId?: string | null;
};

export type PromptAgentSelection = {
  agent: string | null;
  model: string | null;
  effort: string | null;
  projectId: string | null;
  sources: {
    agent: string | null;
    model: string | null;
    effort: string | null;
    projectId: string | null;
  };
};

/** Resolves each prompt setting independently using specialization-owned precedence. */
export function resolvePromptAgentSelection(candidates: readonly PromptAgentCandidate[]): PromptAgentSelection {
  const resolve = (key: "agent" | "model" | "effort" | "projectId") => {
    const candidate = candidates.find(item => typeof item[key] === "string" && item[key] !== "");
    return candidate ? { value: candidate[key] as string, source: candidate.source } : { value: null, source: null };
  };
  const agent = resolve("agent");
  const model = resolve("model");
  const effort = resolve("effort");
  const projectId = resolve("projectId");
  return {
    agent: agent.value,
    model: model.value,
    effort: effort.value,
    projectId: projectId.value,
    sources: { agent: agent.source, model: model.source, effort: effort.source, projectId: projectId.source },
  };
}
