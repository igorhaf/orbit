import { RumoOlxService } from './rumo-olx.service';
import { RumoMarketplaceCardsService } from '../rumo-marketplace-cards';
import { createCardsHostAdapter } from '../cards-host.contract';
import { PostgresMarketplaceCards } from '../../infrastructure/rumo-marketplace-cards';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import { Db } from '../../db';
import { RumoOlxChatService } from './chat-service';
import { confirmedStatus } from '../../domain/rumo-olx-chat';

test('confirmation rejects coercion and additional fields', () => {
  for (const outcome of [['sent'], ['not_sent'], true, 0, null, 'queued'])
    assert.throws(() => confirmedStatus({ confirmed: true, outcome }));
  assert.throws(() => confirmedStatus({ confirmed: true, outcome: 'sent', owner: 'other' }));
  assert.equal(confirmedStatus({ confirmed: true, outcome: 'not_sent' }), 'failed');
});

const directory = process.env.ORBIT_REGRESSION_DATA_DIRECTORY;
test(
  'Marketplace and OLX use owner-scoped records in isolated PostgreSQL',
  { skip: !directory || !process.env.DATABASE_URL },
  async (t) => {
    const schema = 'olx_chat_' + randomUUID().replaceAll('-', '');
    const admin = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const db = new Db();
    let created = false;
    try {
      assert.equal((await admin.query("SELECT current_setting('data_directory') dir")).rows[0].dir, directory);
      await admin.query('CREATE SCHEMA ' + schema);
      created = true;
      await db.pool.end();
      db.pool = new Pool({ connectionString: process.env.DATABASE_URL, options: '-c search_path=' + schema });
      assert.equal((await db.one('SELECT current_schema() s'))?.s, schema);
      await db.query(`CREATE TABLE users(id uuid PRIMARY KEY);
 CREATE TABLE cards(id uuid PRIMARY KEY)`);
      for (const name of [
        '246_rumo_olx',
        '247_rumo_olx_operations',
        '248_rumo_sale_images',
        '250_rumo_olx_chat',
        '251_rumo_listing_fields',
        '252_rumo_sale_postal_code',
        '253_rumo_olx_external_snapshot',
        '256_rumo_sale_price_observations',
        '257_rumo_marketplace_card_links',
        '258_rumo_marketplace_card_history',
        '260_rumo_marketplace_price_fields',
        '261_rumo_marketplace_listing_history',
        '319_rumo_olx_message_telemetry',
      ])
        await db.query(await readFile(join(__dirname, '../../../sql/migrations', name + '.sql'), 'utf8'));
      const owner = randomUUID(),
        other = randomUUID();
      await db.query('INSERT INTO users VALUES ($1),($2)', [owner, other]);

      await t.test('OLX catalog isolates readiness, selected images and regional prices', async () => {
        const catalog = new RumoOlxService(db);
        const created = await catalog.createProduct(owner, { name: 'Mesa de teste', condition: 'boa' });
        const productId = String(created?.id);
        const imageId = randomUUID();
        await db.query(
          "INSERT INTO rumo_sale_images(id,owner_id,product_id,file_name,mime_type,size_bytes,data,sha256) VALUES($1,$2,$3,'a.png','image/png',1,$4,'fixture')",
          [imageId, owner, productId, Buffer.from([1])],
        );
        const fields = {
          product_id: productId, title: 'Mesa', description: 'Teste', price_cents: 1000, external_category: 'Móveis',
        };
        await assert.rejects(catalog.createListing(other, fields), /Produto não encontrado/);
        const listing = await catalog.createListing(owner, fields);
        const id = String(listing.id);
        assert.equal((await catalog.publicationReadiness(owner, id)).ready, false);
        await assert.rejects(catalog.publicationReadiness(other, id), /Anúncio não encontrado/);
        await catalog.updateListing(owner, id, { selected_image_ids: [imageId] });
        assert.deepEqual(await catalog.publicationReadiness(owner, id), { ready: true, missing: [] });
        await catalog.updateListing(owner, id, { selected_image_ids: [randomUUID()] });
        assert.equal((await catalog.publicationReadiness(owner, id)).ready, false);
        await catalog.updateListing(owner, id, { selected_image_ids: [imageId] });
        await catalog.updateProduct(owner, productId, { availability: 'sold' });
        assert.deepEqual((await catalog.publicationReadiness(owner, id)).missing, ['produto disponível']);
        await catalog.linkExistingListing(owner, id, { external_url: 'https://www.olx.com.br/vi/9000?discard=1' });
        const observation = (price: number, key: number, condition = 'boa') => ({
          title: 'Referência', source_url: 'https://www.olx.com.br/vi/' + key,
          price_cents: price, region: 'PE', item_condition: condition,
        });
        await catalog.addPriceObservation(owner, productId, observation(100, 9001));
        await catalog.addPriceObservation(owner, productId, observation(300, 9002));
        await catalog.addPriceObservation(owner, productId, observation(500, 9000));
        await catalog.addPriceObservation(owner, productId, observation(800, 9003, 'nova'));
        await assert.rejects(catalog.priceObservations(other, productId), /Produto não encontrado/);
        const result = await catalog.priceObservations(owner, productId);
        assert.equal(result.observations.length, 4);
        const region = result.summary.regions[0];
        assert.deepEqual([region.region, region.count, region.minimum, region.median, region.maximum], ['PE', 2, 100, 200, 300]);
        await db.query('DELETE FROM rumo_sale_products WHERE id=$1 AND owner_id=$2', [productId, owner]);
      });

      const first = randomUUID(),
        second = randomUUID(),
        replacement = randomUUID(),
        card = randomUUID();
      await db.query('INSERT INTO cards VALUES ($1)', [card]);
      await db.query("INSERT INTO rumo_sale_products(id,owner_id,name) VALUES ($1,$3,'Mesa'),($2,$4,'Livro')", [
        first,
        second,
        owner,
        other,
      ]);
      await db.query(
        "INSERT INTO rumo_sale_listings(owner_id,product_id,external_id) VALUES ($1,$3,'1'),($1,$3,'2'),($2,$4,'1')",
        [owner, other, first, second],
      );
      await t.test('a replaced link rejects stale edits, negotiations and transitions', async () => {
        const host = createCardsHostAdapter({
          resolveCardBoard: async () => 'board',
          resolveCardType: async () => 'rumo-marketplace-listing',
          boardPermission: async () => true,
          boardChanged() {},
          record: async () => {},
          connect: async () => db.pool.connect(),
        });
        const cards = new RumoMarketplaceCardsService(db, host);
        const store = new PostgresMarketplaceCards(db, host);
        const listing = (await cards.createLocalListing(card, owner, first)).listing;
        assert.ok(listing);
        await cards.updateListing(card, owner, { title: 'Mesa nova', condition: 'boa' });
        const history = await cards.history(card, owner);
        assert.deepEqual(history[0].changes, {
          title: { before: 'Mesa', after: 'Mesa nova' },
          condition: { before: null, after: 'boa' },
        });
        await cards.addNegotiation(card, owner, { kind: 'offer', amount_cents: 200 });
        await cards.transition(card, owner, 'draft', 'publication_pending');
        await db.query('INSERT INTO rumo_sale_listings(id,owner_id,product_id) VALUES ($1,$2,$3)', [
          replacement,
          owner,
          first,
        ]);
        await cards.link(card, owner, replacement);
        assert.equal(await store.transition(card, owner, 'draft', 'archived', listing.id), false);
        assert.equal(await store.negotiate(card, owner, listing.id, { kind: 'offer', amount: 33, message: '' }), null);
        await assert.rejects(store.edit(card, owner, listing.id, { title: 'stale' }), { status: 409 });
        assert.equal((await cards.get(card, owner)).listing?.marketplace_state, 'draft');
        assert.equal((await cards.history(card, owner)).length, 0);
        assert.equal((await db.one('SELECT count(*)::int n FROM rumo_marketplace_card_history'))?.n, 3);
      });
      await t.test('chat isolates conversations, serializes dispatch and records ambiguous delivery once', async () => {
        let calls = 0,
          alerts = 0,
          uncertain = false;
        const chat = new RumoOlxChatService(
          db,
          {
            sendMessage: async () => {
              calls++;
              if (uncertain) throw new Error('timeout');
              return { state: 'sent' };
            },
          } as never,
          { accessToken: async () => 'fixture' } as never,
          {
            publish: async () => {
              alerts++;
            },
          } as never,
        );
        const event = {
          chatId: 'a',
          messageId: 'x',
          message: 'hello',
          listId: '1',
          origin: 'buyer',
          senderType: 'account',
          messageTimestamp: new Date().toISOString(),
          name: 'buyer',
        };
        const receipt = await Promise.all(Array.from({ length: 8 }, () => chat.ingest(owner, event)));
        assert.equal(receipt.filter((r) => !r.duplicate).length, 1);
        assert.equal(alerts, 1);
        await assert.rejects(chat.ingest(owner, { ...event, listId: '2', messageId: 'y' }), { status: 404 });
        await chat.ingest(owner, { ...event, name: 'replay' });
        await chat.ingest(other, event);
        assert.equal(alerts, 2);
        const [pending] = await chat.assistantPendingContacts(owner);
        assert.equal(pending.counterpart, 'buyer');
        assert.equal(pending.unread, 1);
        assert.equal(pending.latest_unread_message, 'hello');
        const id = String(pending.id);
        const draft = String((await chat.draft(owner, id, { body: 'reply' })).id);
        await assert.rejects(chat.sendDraft(other, id, draft), { status: 404 });
        await assert.rejects(chat.sendDraft(owner, randomUUID(), draft), { status: 404 });
        assert.equal(calls, 0);
        const results = await Promise.allSettled(Array.from({ length: 8 }, () => chat.sendDraft(owner, id, draft)));
        assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
        assert.equal(calls, 1);
        assert.deepEqual(
          (await db.query('SELECT state FROM rumo_olx_message_events WHERE message_id=$1 ORDER BY id', [draft])).map(
            (r) => r.state,
          ),
          ['draft', 'queued', 'sent'],
        );
        uncertain = true;
        const second = String((await chat.draft(owner, id, { body: 'reply' })).id);
        assert.equal((await chat.sendDraft(owner, id, second)).status, 'inconclusive');
        await assert.rejects(chat.sendDraft(owner, id, second), { status: 404 });
        await assert.rejects(chat.reconcileMessage(owner, id, second, { confirmed: true, outcome: ['sent'] }), {
          status: 400,
        });
        await assert.rejects(chat.reconcileMessage(other, id, second, { confirmed: true, outcome: 'sent' }), {
          status: 409,
        });
        assert.equal(
          (await chat.reconcileMessage(owner, id, second, { confirmed: true, outcome: 'not_sent' })).status,
          'failed',
        );
        assert.equal(calls, 2);
        await chat.markRead(owner, id);
        assert.equal((await chat.assistantPendingContacts(owner)).length, 0);
        assert.equal((await chat.assistantPendingContacts(other)).length, 1);
      });
    } finally {
      await db.pool.end();
      try {
        if (created) await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
      } finally {
        await admin.end();
      }
    }
  },
);
