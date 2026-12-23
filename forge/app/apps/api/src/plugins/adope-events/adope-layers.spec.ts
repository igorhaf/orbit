import assert from 'node:assert/strict';
import test from 'node:test';
import type { Db } from '../../db';
import { AdopeEventsController } from './adope-events.plugin';
import { AdopeHomeController } from '../cms/adope-home.plugin';
import { AdopeSiteController } from '../cms/adope-site.plugin';
import { CrmService } from '../crm/crm.plugin';
import { validateIclinicDemand, ICLINIC_COMPONENTS } from '../external-project-spider/saas/iclinic';
const actor = { orbitActor: 'author' } as Parameters<AdopeHomeController['update']>[0];
const id = 'ae5d92cf-d5e5-4a4f-ada2-313afabaeba2';
const image = { src: '/image.png', alt: 'x', caption: 'x', sourceUrl: '', width: 2, height: 3 };
const edit = {
  expectedRevision: 4,
  value: { media: { logo: image, hero: image, membership: image, courses: [], articles: {} } },
};
test('publication limits and filters remain on the public route', async () => {
  let calls = 0;
  const site = new AdopeSiteController({
    query: async (sql: string, p: string[]) => {
      calls++;
      assert.match(sql, /scheduled_at<=now\(\)/);
      assert.match(sql, /LIMIT 100/);
      assert.deepEqual(p, ['page']);
      return [];
    },
    one: async () => null,
  } as unknown as Db);
  assert.throws(() => site.entries('draft'), { status: 400 });
  await site.entries('page');
  assert.equal(calls, 1);
  await assert.rejects(site.home(), { status: 404 });
  await assert.rejects(site.entry('missing'), { status: 404 });
});
test('only consented contacts are saved with normalized email and source', async () => {
  const calls: unknown[][] = [];
  const service = new CrmService({
    one: async (_: string, args: unknown[]) => {
      calls.push(args);
    },
    query: async () => [],
  } as unknown as Db);
  const form = { name: ' Name ', email: 'User@Example.org', city: 'City', subject: 'contato', message: 'Text' };
  await assert.rejects(service.submit(form), { status: 400 });
  await service.submit({ ...form, consent: true });
  assert.deepEqual(calls, [['Name', 'user@example.org', 'City', 'contato', 'Text', 'adope-site']]);
  await assert.rejects(service.markReviewed('actor', id), { status: 404 });
});
test('event date and actor are checked before writes, all-day clears times', async () => {
  const calls: unknown[][] = [];
  const events = new AdopeEventsController({
    one: async (_: string, p: unknown[]) => {
      calls.push(p);
      return null;
    },
  } as unknown as Db);
  const data = {
    title: 'Event',
    eventDate: '2028-02-29',
    publicationStatus: 'draft',
    allDay: true,
    eventTime: '07:45',
  };
  await assert.rejects(events.create({} as typeof actor, data), { status: 401 });
  await assert.rejects(events.create(actor, { ...data, eventDate: '2027-02-29' }), { status: 400 });
  await events.create(actor, data);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][3], null);
  assert.equal(calls[0][13], 'author');
  await assert.rejects(events.update(actor, id, data), { status: 404 });
  await assert.rejects(events.archive(actor, id), { status: 404 });
});
test('media references share one lookup per URL within a single request', async () => {
  let reads = 0;
  const asset = { src: 'data:image/png;base64,YQ==' };
  const db = {
    one: async (sql: string) =>
      sql.includes('cms_media')
        ? { id: String(++reads) }
        : {
            revision: 1,
            content: JSON.stringify({ content: { media: { logo: asset, hero: asset, courses: [asset] } } }),
          },
  };
  const home = new AdopeHomeController(db as unknown as Db);
  for (const turn of [1, 2]) {
    const { value } = await home.get('assets');
    assert.equal(reads, turn);
    assert.equal((value.media as typeof edit.value.media).logo.src, '/api/public/adope/media/' + turn);
  }
});
for (const mode of ['success', 'stale', 'failure']) {
  test('editor revision, transaction and release on ' + mode, async () => {
    const log: string[] = [];
    const prior = {
      id,
      revision: mode === 'stale' ? 5 : 4,
      content: JSON.stringify({ content: { courses: ['preserved'], events: [] } }),
    };
    const client = {
      release: () => log.push('release'),
      query: async (sql: string, p: unknown[]) => {
        log.push(sql.split(' ')[0]);
        if (sql.startsWith('SELECT')) {
          assert.match(sql, /FOR UPDATE/);
          return { rows: [prior] };
        }
        if (sql.startsWith('INSERT')) {
          assert.equal(JSON.parse(String(p[3])).content, prior.content);
          assert.equal(p[2], 'author');
        }
        if (sql.startsWith('UPDATE')) {
          if (mode === 'failure') throw new Error('write failed');
          const { content } = JSON.parse(String(p[1]));
          assert.deepEqual(content.courses, ['preserved']);
          assert.equal(content.events, undefined);
          assert.deepEqual(content.media, edit.value.media);
          return { rows: [{ revision: 5 }] };
        }
      },
    };
    const home = new AdopeHomeController({ pool: { connect: async () => client } } as unknown as Db);
    const work = home.update(actor, 'assets', edit);
    if (mode === 'success') assert.equal((await work).revision, 5);
    else if (mode === 'stale') await assert.rejects(work, { status: 409 });
    else await assert.rejects(work, /write failed/);
    assert.deepEqual(log, [
      'BEGIN',
      'SELECT',
      ...(mode === 'stale' ? [] : ['INSERT', 'UPDATE']),
      mode === 'success' ? 'COMMIT' : 'ROLLBACK',
      'release',
    ]);
  });
}
test('observed iClinic demand requires a recognized source', () => {
  const value = {
    category: ICLINIC_COMPONENTS[0],
    title: 'Title',
    description: 'Description',
    classification: 'observed',
    evidence_note: '',
    source_evidence_ids: ['source'],
  };
  assert.equal(validateIclinicDemand(value, new Set()), false);
  assert.equal(validateIclinicDemand(value, new Set(['source'])), true);
});
