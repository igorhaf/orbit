import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { Db } from '../db';
import { PromptSessionRepository } from './prompt-session';
import { submitSavedComment } from '../application/prompt-session';
import { duplicateCommentMessage } from '../domain/prompt-session';

test(
  'concurrent saved comments admit one job, keep caller transaction and reject changed author or card',
  { skip: !process.env.DATABASE_URL || !process.env.ORBIT_REGRESSION_DATA_DIRECTORY },
  async () => {
    const schema = 'session_' + randomUUID().replaceAll('-', '');
    const db = new Db();
    await db.pool.end();
    db.pool = new Pool({ connectionString: process.env.DATABASE_URL, options: '-c search_path=' + schema });
    const repo = new PromptSessionRepository(db);
    const id = randomUUID(),
      card = randomUUID(),
      user = randomUUID(),
      settings = { projectId: randomUUID(), model: 'fixture', effort: 'low' as const };
    let created = false;
    try {
      assert.deepEqual(
        await db.one(
          "SELECT current_setting('data_directory') AS path,current_setting('listen_addresses') AS listen,inet_server_addr() AS address",
        ),
        { path: process.env.ORBIT_REGRESSION_DATA_DIRECTORY, listen: '', address: null },
      );
      await db.query('CREATE SCHEMA ' + schema);
      created = true;
      await db.query(
        'CREATE TABLE comments(id uuid PRIMARY KEY,card_id uuid NOT NULL,author_id uuid NOT NULL,author_label text)',
      );
      await db.query(
        "CREATE TABLE card_ai_comment_jobs(comment_id uuid PRIMARY KEY REFERENCES comments(id),card_id uuid,user_id uuid,project_id uuid,model text,effort text,status text DEFAULT 'queued')",
      );
      await db.query('INSERT INTO comments VALUES($1,$2,$3,NULL)', [id, card, user]);
      assert.equal(await repo.enqueue(id, card, randomUUID(), settings), false);
      assert.equal(await repo.enqueue(id, randomUUID(), user, settings), false);
      await db.query("UPDATE comments SET author_label='GPT'");
      assert.equal(await repo.enqueue(id, card, user, settings), false);
      await db.query('UPDATE comments SET author_label=NULL');
      const client = await db.pool.connect();
      try {
        await client.query('BEGIN');
        assert.equal(await repo.enqueue(id, card, user, settings, client), true);
        assert.equal(await db.one('SELECT * FROM card_ai_comment_jobs'), null);
        await client.query('ROLLBACK');
      } finally {
        client.release();
      }
      let started = 0;
      const reject = (message: string, status?: number): never => {
        throw new Error(status + ' ' + message);
      };
      const host = {
        commentSettings: async () => settings,
        enqueueComment: async () => {
          if (!(await repo.enqueue(id, card, user, settings))) reject(duplicateCommentMessage, 409);
        },
        startCommentQueue: async () => {
          started++;
        },
      };
      const outcomes = await Promise.allSettled(
        Array.from({ length: 12 }, () => submitSavedComment(repo, id, user, host, reject)),
      );
      assert.equal(started, 1);
      assert.equal(outcomes.filter((item) => item.status === 'fulfilled').length, 1);
      for (const item of outcomes)
        if (item.status === 'rejected') assert.equal(item.reason.message, '409 ' + duplicateCommentMessage);
      assert.deepEqual(await db.query('SELECT comment_id,user_id,card_id FROM card_ai_comment_jobs'), [
        { comment_id: id, user_id: user, card_id: card },
      ]);
    } finally {
      if (created) await db.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE').catch(() => undefined);
      await db.onModuleDestroy();
    }
  },
);
