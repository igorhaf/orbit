import { resolvePromptAgentSelection } from '../plugins/prompts/agent-selection';
import type { CardPromptEffort as Effort } from '../plugins/prompts/card-prompt-identity';
export type CardContext = {
  workspace_id?: string;
  card_revision: number;
  id: string;
  title: string;
  description: string;
  ai_project_id: string | null;
  ai_model: string | null;
  ai_effort: Effort | null;
  ai_execution_mode: 'planning' | 'bypass' | 'question';
  ai_default_project_id: string | null;
  ai_default_model: string | null;
  ai_default_effort: Effort | null;
  project_ai_default_model: string | null;
  project_ai_default_effort: Effort | null;
  user_ai_default_model: string | null;
  user_ai_default_effort: Effort | null;
};
export type CommentSettings = { projectId: string; model: string; effort: Effort };
export type SavedComment = {
  card_id: string;
  author_id: string;
  author_label: string | null;
  job_status: string | null;
};
export type RejectSession = (message: string, status?: number) => never;
export type Override = { project_id: string; model: string; effort: Effort };
export function promptSelection(
  card: CardContext,
  resume: Override | undefined,
  commentReply: Override | undefined,
  fail: RejectSession,
) {
  const selection = resolvePromptAgentSelection([
    { source: 'resume', model: resume?.model, effort: resume?.effort, projectId: resume?.project_id },
    {
      source: 'comment',
      model: commentReply?.model,
      effort: commentReply?.effort,
      projectId: commentReply?.project_id,
    },
    { source: 'card', model: card.ai_model, effort: card.ai_effort, projectId: card.ai_project_id },
    {
      source: 'card_default',
      model: card.ai_default_model,
      effort: card.ai_default_effort,
      projectId: card.ai_default_project_id,
    },
    { source: 'project_default', model: card.project_ai_default_model, effort: card.project_ai_default_effort },
    { source: 'user_default', model: card.user_ai_default_model, effort: card.user_ai_default_effort },
  ]);
  const model = selection.model;
  const effort = selection.effort;
  const projectId = selection.projectId;
  if (!model) fail('Escolha um modelo no cartão, quadro, projeto ou configuração global.', 409);
  if (!effort) fail('Escolha um esforço no cartão, quadro, projeto ou configuração global.', 409);
  if (!projectId) fail('Selecione um projeto no cartão ou configure o padrão do quadro.', 409);

  return { model, effort, projectId };
}
export const duplicateCommentMessage = 'Este comentário já foi executado ou está na fila.';
export function executableComment(comment: SavedComment | null, userId: string, fail: RejectSession) {
  if (!comment) return fail('Comentário não encontrado.', 404);
  if (comment.author_id !== userId) return fail('Você só pode executar seus comentários.', 403);
  if (comment.author_label) return fail('Comentários do GPT não podem ser executados.', 409);
  if (comment.job_status) return fail(duplicateCommentMessage, 409);
  return comment.card_id;
}
