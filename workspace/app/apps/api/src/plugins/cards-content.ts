export type CardsContentHost = {
  query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]): Promise<T[]>;
  one<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]): Promise<T | null>;
};

export function getCardBoardIdWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  cardId: string,
): Promise<T | null> {
  return host.one<T>('SELECT l.board_id FROM cards c JOIN lists l ON l.id=c.list_id WHERE c.id=$1', [cardId]);
}

export function getChecklistItemCardIdWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  checklistItemId: string,
): Promise<T | null> {
  return host.one<T>('SELECT card_id FROM checklist_items WHERE id=$1', [checklistItemId]);
}

export type CardsPreparedCommentAttachment = {
  kind: 'file' | 'card' | 'board';
  name: string;
  url: string | null;
  targetId: string | null;
  mimeType: string | null;
  data: Uint8Array | null;
};

export async function listCardCommentsWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  cardId: string,
): Promise<T[]> {
  return host.query<T>(`SELECT c.id,c.body,c.created_at,c.edited_at,u.id AS author_id,
      COALESCE(c.author_label,u.name) AS author_name,c.author_label IS NOT NULL AS is_ai,
      COALESCE((SELECT json_agg(json_build_object('id',a.id,'kind',a.kind,'name',a.name,'url',a.url,'target_id',a.target_id,'mime_type',a.mime_type,'size_bytes',a.size_bytes)) FROM comment_attachments a WHERE a.comment_id=c.id),'[]'::json) AS attachments
      FROM comments c JOIN users u ON u.id=c.author_id WHERE c.card_id=$1
      ORDER BY c.created_at DESC,c.author_label IS NULL,c.id DESC`, [cardId]);
}

export async function listCardChecklistWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  cardId: string,
): Promise<T[]> {
  return host.query<T>('SELECT id,text,completed,position,due_date FROM checklist_items WHERE card_id=$1 ORDER BY position', [cardId]);
}

export async function listCardAttachmentsWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  cardId: string,
): Promise<T[]> {
  return host.query<T>('SELECT id,name,mime_type,size_bytes,created_at FROM attachments WHERE card_id=$1 AND kind=$2 ORDER BY position,created_at,id', [cardId, 'file']);
}

export async function getCardDetailsWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  input: {
    cardId: string;
    userId: string;
    enrichComments?: (comments: T[]) => Promise<T[]>;
    listExternalResources: () => Promise<unknown[]>;
  },
) {
  const comments = await listCardCommentsWithCardsPlugin<T>(host, input.cardId);
  const [checklist, externalResources, attachments] = await Promise.all([
    listCardChecklistWithCardsPlugin<T>(host, input.cardId),
    input.listExternalResources(),
    listCardAttachmentsWithCardsPlugin<T>(host, input.cardId),
  ]);
  return { comments: input.enrichComments ? await input.enrichComments(comments) : comments, checklist, externalResources, attachments };
}

export type CardsCommentBundlePool = {
  connect(): Promise<{
    query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, args?: unknown[]): Promise<{ rows: T[] }>;
    release(): void;
  }>;
};

export function createCardCommentWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  input: { cardId: string; userId: string; body: string },
): Promise<T | null> {
  return host.one<T>('INSERT INTO comments(card_id,author_id,body) VALUES($1,$2,$3) RETURNING *',
    [input.cardId, input.userId, input.body]);
}

/** Persist a user comment and its prevalidated attachments as one atomic unit. */
export async function insertCommentBundleWithCardsPlugin(
  pool: CardsCommentBundlePool,
  input: { cardId: string; userId: string; body: string; attachments: CardsPreparedCommentAttachment[] },
) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const comment = (await client.query('INSERT INTO comments(card_id,author_id,body) VALUES($1,$2,$3) RETURNING *',
      [input.cardId, input.userId, input.body])).rows[0];
    if (!comment) throw new Error('Comentário não foi criado.');
    const fileAttachmentIds: string[] = [];
    for (const attachment of input.attachments) {
      const row = (await client.query<{ id: string }>(
        'INSERT INTO comment_attachments(comment_id,kind,name,url,target_id,mime_type,size_bytes,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
        [comment.id, attachment.kind, attachment.name, attachment.url, attachment.targetId, attachment.mimeType, attachment.data?.byteLength ?? null, attachment.data],
      )).rows[0];
      if (!row) throw new Error('Anexo do comentário não foi criado.');
      if (attachment.kind === 'file') fileAttachmentIds.push(row.id);
    }
    await client.query('COMMIT');
    return { comment, fileAttachmentIds };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally { client.release(); }
}

export async function addCardAttachmentWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  input: { cardId: string; name: string; mimeType: string; data: Uint8Array },
): Promise<T | null> {
  return host.one<T>('INSERT INTO attachments(card_id,kind,name,mime_type,size_bytes,data,position) VALUES($1,$2,$3,$4,$5,$6,COALESCE((SELECT max(position)+1 FROM attachments WHERE card_id=$1),0)) RETURNING id',
    [input.cardId, 'file', input.name, input.mimeType, input.data.byteLength, input.data]);
}

export function getCardAttachmentWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  attachmentId: string,
): Promise<T | null> {
  return host.one<T>('SELECT * FROM attachments WHERE id=$1', [attachmentId]);
}

export function getCommentAttachmentWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  attachmentId: string,
): Promise<T | null> {
  return host.one<T>('SELECT a.*,c.card_id FROM comment_attachments a JOIN comments c ON c.id=a.comment_id WHERE a.id=$1', [attachmentId]);
}

export function updateCommentWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  commentId: string,
  text: string,
): Promise<T | null> {
  return host.one<T>('UPDATE comments SET body=$2,edited_at=now() WHERE id=$1 RETURNING *', [commentId, text]);
}

export async function deleteCommentWithCardsPlugin(host: CardsContentHost, commentId: string, answerCommentId?: string | null): Promise<void> {
  if (answerCommentId) await host.query('DELETE FROM comments WHERE id=$1', [answerCommentId]);
  await host.query('DELETE FROM comments WHERE id=$1', [commentId]);
}

export async function createChecklistItemWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  input: { cardId: string; text: string; dueDate: Date | null },
): Promise<T | null> {
  let group = await host.one('SELECT id FROM checklists WHERE card_id=$1 ORDER BY position LIMIT 1', [input.cardId]);
  if (!group) group = await host.one("INSERT INTO checklists(card_id,title,position) VALUES($1,'Checklist',0) RETURNING id", [input.cardId]);
  if (!group) throw new Error('Checklist could not be created.');
  return host.one<T>('INSERT INTO checklist_items(card_id,checklist_id,text,position,due_date) VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM checklist_items WHERE checklist_id=$2),0),$4) RETURNING *',
    [input.cardId, group.id, input.text, input.dueDate]);
}

export function updateChecklistItemWithCardsPlugin<T extends Record<string, unknown> = Record<string, unknown>>(
  host: CardsContentHost,
  input: { id: string; text: string | null; completed: boolean | null; setDueDate: boolean; dueDate: Date | null },
): Promise<T | null> {
  return host.one<T>(`UPDATE checklist_items SET text=COALESCE($2,text),completed=COALESCE($3,completed),
      due_date=CASE WHEN $4::boolean THEN $5::timestamptz ELSE due_date END WHERE id=$1 RETURNING *`,
    [input.id, input.text, input.completed, input.setDueDate, input.dueDate]);
}

export async function deleteChecklistItemWithCardsPlugin(host: CardsContentHost, id: string): Promise<void> {
  await host.query('DELETE FROM checklist_items WHERE id=$1', [id]);
}
