import { ForbiddenException } from '@nestjs/common';
import {aiCodeAssistanceUnavailableMessage,canExecuteCodeLocally,canUseAiCodeDevelopment,isAiCodeDevelopmentPlugin,requestsAiCodeGeneration} from '../domain/runtime-capabilities';

export * from '../domain/runtime-capabilities';

/** Registered collaborators are launched by the Orbit orchestrator. */
export const managedCodexAgentArgs = ['--disable', 'multi_agent', '--disable', 'multi_agent_v2'] as const;

export function assertLocalCodeExecutionAllowed(runtimeId: string): void {
  if (!canExecuteCodeLocally(runtimeId)) {
    throw new ForbiddenException({
      code: 'local_code_execution_unavailable',
      message: 'A execução local de código é exclusiva do Forge.',
    });
  }
}

/** Disables Codex's shell and Code Mode gates in assistive-only runtimes. */
export function codexCodeExecutionToolArgs(runtimeId: string): string[] {
  if (canExecuteCodeLocally(runtimeId)) return [];
  return ['--disable', 'shell_tool', '--disable', 'unified_exec', '--disable', 'code_mode', '--disable', 'code_mode_tool_search', '--disable', 'code_mode_host'];
}

export function assertAiTextAssistanceOnly(runtimeId: string, instruction: string): void {
  if (!canUseAiCodeDevelopment(runtimeId) && requestsAiCodeGeneration(instruction)) {
    throw new ForbiddenException({ code: 'ai_code_development_unavailable', message: aiCodeAssistanceUnavailableMessage() });
  }
}

export function assertAiTextAssistanceExecution(runtimeId: string, executionMode: 'planning' | 'bypass', hasWriteScope: boolean, hasProjectChecks: boolean): void {
  if (!canExecuteCodeLocally(runtimeId) && (executionMode !== 'planning' || hasWriteScope || hasProjectChecks)) {
    throw new ForbiddenException({ code: 'ai_code_development_unavailable', message: aiCodeAssistanceUnavailableMessage() });
  }
}

export function assertAiCodeDevelopmentAllowed(runtimeId: string): void {
  if (!canUseAiCodeDevelopment(runtimeId)) {
    throw new ForbiddenException({
      code: 'ai_code_development_unavailable',
      message: 'Desenvolvimento de código por IA está disponível somente no Forge e no Workspace.',
    });
  }
}

export function assertAiCodeDevelopmentPluginCanBeEnabled(runtimeId: string, pluginId: string, enabled: boolean): void {
  if (enabled && isAiCodeDevelopmentPlugin(pluginId) && !canUseAiCodeDevelopment(runtimeId)) {
    throw new ForbiddenException({
      code: 'ai_code_development_unavailable',
      message: 'Plugins de desenvolvimento de código por IA só podem ser ativados no Forge e no Workspace.',
    });
  }
}
