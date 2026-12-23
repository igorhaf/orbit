import {
  promptSelection,
  executableComment,
  type CardContext,
  type Override,
  type RejectSession,
  type CommentSettings,
} from '../domain/prompt-session';
import type { PromptSessionReader } from '../ports/prompt-session';
export async function preparePromptSession(
  store: PromptSessionReader,
  userId: string,
  card: CardContext,
  resume: Override | undefined,
  comment: Override | undefined,
  fail: RejectSession,
) {
  const { model, effort, projectId } = promptSelection(card, resume, comment, fail);
  const currentProject = await store.project(projectId, userId);
  if (!currentProject) return fail('Projeto não encontrado.', 404);
  return { model, effort, projectId, currentProject };
}
export async function submitSavedComment(
  store: PromptSessionReader,
  commentId: string,
  userId: string,
  host: {
    commentSettings(cardId: string, userId: string): Promise<CommentSettings>;
    enqueueComment(commentId: string, cardId: string, userId: string, settings: CommentSettings): Promise<void>;
    startCommentQueue(cardId: string, userId: string): Promise<void>;
  },
  fail: RejectSession,
) {
  const cardId = executableComment(await store.comment(commentId), userId, fail);
  const settings = await host.commentSettings(cardId, userId);
  await host.enqueueComment(commentId, cardId, userId, settings);
  await host.startCommentQueue(cardId, userId);
  return { queued: true };
}
