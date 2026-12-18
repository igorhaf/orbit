import { ForbiddenException } from '@nestjs/common';

/** Only the persisted host runtime IDs for Forge and Workspace may use code AI. */
const CODE_DEVELOPMENT_RUNTIME_IDS = new Set(['dev', 'prod']);
const CODE_DEVELOPMENT_PLUGIN_IDS = new Set(['software-development', 'codex-ide', 'local-tools']);
const CENTRAL_INTEGRATION_PLUGIN_IDS = new Set([
  'alexa-orbit', 'cloudflare-tunnel', 'delivery', 'dropbox', 'git', 'github', 'gmail',
  'google_calendar', 'google_drive', 'microsoft_teams', 'outlook_calendar', 'outlook_mail',
  'planner', 'ssh', 'suinda-google-drive', 'suinda-whatsapp', 'trello', 'webhooks',
]);
const PROJECT_DEVELOPMENT_RESOURCE_KINDS = new Set(['agents', 'skills', 'rules', 'knowledge']);

export function isAiCodeDevelopmentPlugin(pluginId: string): boolean {
  return CODE_DEVELOPMENT_PLUGIN_IDS.has(pluginId);
}

export function canExposeAiCodeDevelopmentPlugin(runtimeId: string, pluginId: string): boolean {
  return !isAiCodeDevelopmentPlugin(pluginId) || canUseAiCodeDevelopment(runtimeId);
}

/** The retired Control runtime remains denied as a fail-closed compatibility guard. */
export function canExposeAssistiveAiPlugin(runtimeId: string, pluginId: string): boolean {
  return pluginId !== 'ai' || runtimeId !== 'control';
}

export function canUseAiCodeDevelopment(runtimeId: string): boolean {
  return CODE_DEVELOPMENT_RUNTIME_IDS.has(runtimeId);
}

export function canExecuteCodeLocally(runtimeId: string): boolean {
  return runtimeId === 'dev';
}

export function assertLocalCodeExecutionAllowed(runtimeId: string): void {
  if (!canExecuteCodeLocally(runtimeId)) {
    throw new ForbiddenException({
      code: 'local_code_execution_unavailable',
      message: 'A execução local de código é exclusiva do Forge.',
    });
  }
}

/** External automation connectors have their source of truth in Forge. Other runtimes expose them only after an explicit Store installation. */
export function isCentralIntegrationPlugin(pluginId: string): boolean {
  return CENTRAL_INTEGRATION_PLUGIN_IDS.has(pluginId);
}

export function canExposeCentralIntegrationPlugin(runtimeId: string, pluginId: string, installed = false): boolean {
  if (!isCentralIntegrationPlugin(pluginId)) return true;
  if (runtimeId === 'dev') return true;
  // Personal and productivity connectors belong to Rumo. Engineering and
  // operational runtimes must not expose them even if a stale installation
  // row exists in their isolated database.
  if (runtimeId !== 'rumo') return false;
  return installed;
}

/** Assistive-only products do not expose project-local development prompts or skills. */
export function canExposeProjectResourceKind(runtimeId: string, kind: string): boolean {
  return !PROJECT_DEVELOPMENT_RESOURCE_KINDS.has(kind) || canUseAiCodeDevelopment(runtimeId);
}

/** Disables Codex's shell and Code Mode gates in assistive-only runtimes. */
export function codexCodeExecutionToolArgs(runtimeId: string): string[] {
  if (canExecuteCodeLocally(runtimeId)) return [];
  return ['--disable', 'shell_tool', '--disable', 'unified_exec', '--disable', 'code_mode', '--disable', 'code_mode_tool_search', '--disable', 'code_mode_host'];
}

const CODE_REQUEST_PATTERNS = [
  /\b(?:write|generate|create|implement|refactor|edit|modify)\b.{0,72}\b(?:source\s+code|code|script|program|function|class|endpoint|api|sql|migration|component)\b/i,
  /\b(?:gere|crie|escreva|implemente|refatore|edite|altere|modifique)\b.{0,72}\b(?:c[oó]digo(?:-fonte)?|script|programa|fun[cç][aã]o|classe|endpoint|api|sql|migra[cç][aã]o|componente)\b/i,
  /\b(?:write|generate|create|implement|refactor|edit|modify)\s+(?:a|an|the|me)?\s*(?:python|typescript|javascript|java|go|rust|bash|shell|react|sql)\s+(?:code|script|program|function|class|component)\b/i,
  /\b(?:gere|crie|escreva|implemente|refatore|edite|altere|modifique)\s+(?:um|uma|o|a)?\s*(?:script|programa|fun[cç][aã]o|classe|componente)\s+(?:em|com|usando)\s+(?:python|typescript|javascript|java|go|rust|bash|shell|react|sql)\b/i,
];

const CODE_OUTPUT_PATTERNS = [
  /```\s*(?:[a-z0-9_+#.-]+)?\s*\r?\n[\s\S]*?```/i,
  // A shell command is executable code even when the model omits a fenced block.
  // Keep the allowlist limited to common development/administration commands so
  // ordinary prose such as "run the meeting" does not trigger this policy.
  /^\s*(?:\$\s*)?(?:npm|pnpm|yarn|bun|node|npx|python3?|pip|uv|pytest|bash|sh|make|go|cargo|rustc|java|javac|git|docker|podman|kubectl|helm|terraform|ansible|psql|curl|wget|chmod|chown|systemctl|ssh)\s+(?:install|add|exec|run|test|build|start|stop|restart|status|push|pull|clone|checkout|commit|merge|rebase|reset|clean|migrate|query|SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|--?[a-z][\w-]*|[\w./:@-]+)(?:\s|$)/im,
  /^\s*(?:SELECT|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+(?:TABLE|INDEX|FUNCTION|ROLE)|ALTER\s+TABLE|DROP\s+(?:TABLE|INDEX|ROLE))\b/im,
  /^\s*(?:FROM\s+\S+\s+AS\s+\S+|RUN\s+(?:npm|pnpm|yarn|apt|apk|pip|python|node)\b|CMD\s+\[|ENTRYPOINT\s+\[|services\s*:|apiVersion\s*:|kind\s*:\s*(?:Deployment|Service|Pod|ConfigMap|Secret))\s*/im,
  /^\s*(?:(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+[\w$]+\s*\(|(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+[\w$]+\s*\(|func\s+[\w$]+\s*\(|(?:(?:public|private|protected|abstract|final|static)\s+)*(?:class|interface|enum|record)\s+[A-Z_$][\w$]*\b)/m,
  /^\s*(?:import\s+.+\s+from\s+|export\s+(?:default|const|function|class)\b|function\s+[\w$]+\s*\(|class\s+[\w$]+\s*[{(:]|def\s+\w+\s*\(|#!\/|<\?php|#include\s*<|SELECT\s+.+\s+FROM\s+|CREATE\s+TABLE\s+)/im,
  /^\s*(?:const|let|var)\s+[\w$]+\s*=\s*[^\n]+;?\s*$|^\s*(?:interface|type|enum)\s+[A-Z\w$]+\b|^\s*(?:if|for|while)\s*\([^\n]*\)\s*[{:]\s*$/im,
  /^\s*(?:from\s+\w[\w.]*\s+import\s+|@\w+(?:\([^\n]*\))?\s*$|<\/?(?:html|head|body|div|button|form|input|script)\b)/im,
  // Catch common un-fenced, single-line calls such as Python print(...) and
  // JavaScript console.log(...), while avoiding ordinary prose mentioning them.
  /^\s*(?:[A-Za-z_$][\w$]*\.)*[A-Za-z_$][\w$]*\s*\([^\n]*\)\s*;?\s*$/m,
  // Catch indented Python control-flow snippets without classifying an ordinary
  // sentence beginning with "if" as code.
  /^\s*(?:for\s+[A-Za-z_]\w*\s+in\s+.+|if\s+.+|while\s+.+):\s*\r?\n\s{2,}(?:print\s*\(|return\b|[A-Za-z_]\w*\s*=|[A-Za-z_]\w*\.)/m,
];

const CODE_ASSISTANCE_UNAVAILABLE = 'A assistência de IA neste ambiente não gera nem altera código. Use o Forge ou o Workspace para tarefas de desenvolvimento de software.';

export function requestsAiCodeGeneration(instruction: string): boolean {
  const bounded = instruction.slice(0, 40_000).replace(/\b(?:do not|don't|never|must not|cannot|não|nunca)\s+(?:write|generate|create|implement|refactor|edit|modify|gere|crie|escreva|implemente|refatore|edite|altere|modifique)\b[^.!?\n]{0,72}\b(?:source\s+code|code|script|program|function|class|endpoint|api|sql|migration|component|c[oó]digo(?:-fonte)?|programa|fun[cç][aã]o|classe|migra[cç][aã]o|componente)\b/gi, '');
  return CODE_REQUEST_PATTERNS.some(pattern => pattern.test(bounded));
}

export function containsAiGeneratedCode(output: string): boolean {
  const bounded = output.slice(0, 40_000);
  return CODE_OUTPUT_PATTERNS.some(pattern => pattern.test(bounded));
}

export function assertAiTextAssistanceOnly(runtimeId: string, instruction: string): void {
  if (!canUseAiCodeDevelopment(runtimeId) && requestsAiCodeGeneration(instruction)) {
    throw new ForbiddenException({ code: 'ai_code_development_unavailable', message: CODE_ASSISTANCE_UNAVAILABLE });
  }
}

export function assertAiTextAssistanceExecution(runtimeId: string, executionMode: 'planning' | 'bypass', hasWriteScope: boolean, hasProjectChecks: boolean): void {
  if (!canExecuteCodeLocally(runtimeId) && (executionMode !== 'planning' || hasWriteScope || hasProjectChecks)) {
    throw new ForbiddenException({ code: 'ai_code_development_unavailable', message: CODE_ASSISTANCE_UNAVAILABLE });
  }
}

export function filterAiTextAssistanceOutput(runtimeId: string, output: string): string {
  if (!canUseAiCodeDevelopment(runtimeId) && containsAiGeneratedCode(output)) return CODE_ASSISTANCE_UNAVAILABLE;
  return output;
}

export function aiCodeAssistanceUnavailableMessage(): string {
  return CODE_ASSISTANCE_UNAVAILABLE;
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
  if (enabled && CODE_DEVELOPMENT_PLUGIN_IDS.has(pluginId) && !canUseAiCodeDevelopment(runtimeId)) {
    throw new ForbiddenException({
      code: 'ai_code_development_unavailable',
      message: 'Plugins de desenvolvimento de código por IA só podem ser ativados no Forge e no Workspace.',
    });
  }
}
