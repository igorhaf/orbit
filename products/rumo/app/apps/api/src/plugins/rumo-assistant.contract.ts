import type { PluginDefinition } from "./contract";
import type { PromptAssistantTool } from "./prompts/assistant-engine";

export type AssistantPluginDefinition = PluginDefinition & { assistantTools: PromptAssistantTool["tool"][] };
