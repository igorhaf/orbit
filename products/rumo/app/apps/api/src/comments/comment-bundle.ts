import type {Pool} from 'pg';

export type PreparedCommentAttachment = {
  kind: 'file' | 'card' | 'board';
  name: string;
  url: string | null;
  targetId: string | null;
  mimeType: string | null;
  data: Buffer | null;
};

export async function insertCommentBundle(
  pool: Pick<Pool, 'connect'>,
  input: {cardId: string; userId: string; body: string; attachments: PreparedCommentAttachment[]},
) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const comment = (await client.query(
      'INSERT INTO comments(card_id,author_id,body) VALUES($1,$2,$3) RETURNING *',
      [input.cardId, input.userId, input.body],
    )).rows[0];
    if (!comment) throw new Error('Comentário não foi criado.');

    const fileAttachmentIds: string[] = [];
    for (const attachment of input.attachments) {
      const row = (await client.query<{id: string}>(
        'INSERT INTO comment_attachments(comment_id,kind,name,url,target_id,mime_type,size_bytes,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
        [comment.id, attachment.kind, attachment.name, attachment.url, attachment.targetId, attachment.mimeType, attachment.data?.length ?? null, attachment.data],
      )).rows[0];
      if (!row) throw new Error('Anexo do comentário não foi criado.');
      if (attachment.kind === 'file') fileAttachmentIds.push(row.id);
    }

    await client.query('COMMIT');
    return {comment, fileAttachmentIds};
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
