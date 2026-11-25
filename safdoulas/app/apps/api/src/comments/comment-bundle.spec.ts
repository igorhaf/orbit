import assert from 'node:assert/strict';
import test from 'node:test';
import {insertCommentBundle, type PreparedCommentAttachment} from './comment-bundle';

function fakePool(failOnAttachment = 0) {
  const statements: string[] = [];
  let attachmentIndex = 0;
  let released = false;
  const client = {
    async query(sql: string) {
      statements.push(sql);
      if (sql.startsWith('INSERT INTO comments')) return {rows: [{id: 'comment-1', body: 'Update'}]};
      if (sql.startsWith('INSERT INTO comment_attachments')) {
        attachmentIndex++;
        if (attachmentIndex === failOnAttachment) throw new Error('simulated attachment failure');
        return {rows: [{id: `attachment-${attachmentIndex}`}]};
      }
      return {rows: []};
    },
    release() { released = true; },
  };
  return {pool: {connect: async () => client}, statements, isReleased: () => released};
}

const attachments: PreparedCommentAttachment[] = [
  {kind: 'file', name: 'first.txt', url: null, targetId: null, mimeType: 'text/plain', data: Buffer.from('first')},
  {kind: 'file', name: 'second.txt', url: null, targetId: null, mimeType: 'text/plain', data: Buffer.from('second')},
];

test('comment and attachments commit as one bundle', async () => {
  const fake = fakePool();
  const result = await insertCommentBundle(fake.pool as never, {cardId: 'card-1', userId: 'user-1', body: 'Update', attachments});
  assert.equal(result.comment.id, 'comment-1');
  assert.deepEqual(result.fileAttachmentIds, ['attachment-1', 'attachment-2']);
  assert.equal(fake.statements[0], 'BEGIN');
  assert.equal(fake.statements.at(-1), 'COMMIT');
  assert.equal(fake.statements.includes('ROLLBACK'), false);
  assert.equal(fake.isReleased(), true);
});

test('an attachment failure rolls back the comment and every earlier attachment', async () => {
  const fake = fakePool(2);
  await assert.rejects(
    () => insertCommentBundle(fake.pool as never, {cardId: 'card-1', userId: 'user-1', body: 'Update', attachments}),
    /simulated attachment failure/,
  );
  assert.equal(fake.statements[0], 'BEGIN');
  assert.equal(fake.statements.at(-1), 'ROLLBACK');
  assert.equal(fake.statements.includes('COMMIT'), false);
  assert.equal(fake.isReleased(), true);
});
