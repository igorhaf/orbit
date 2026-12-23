import "reflect-metadata";
import { GoogleCalendarPlugin } from "./google-calendar.plugin";
import { OutlookCalendarPlugin } from "./outlook-calendar.plugin";
import "dotenv/config";
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Pool } from "pg";
import { Db } from "../db";
import { migrateVersions } from "../migrations";
import { OrbitCardCalendarSource } from "./orbit-card-provider";
import { CalendarService } from "./calendar.service";
import { CalendarSourceRegistry } from "./source-registry";
import { FeaturesService } from "../features";
import { PluginRegistry } from "../execution/registries";
import { createBoardFixture } from "../test-support/board-fixture";

test("calendar migration persists multiple accounts, sources, mirror items and scheduled Orbita Cards", async () => {
  const db = new Db(),
    schema = "calendar_test_" + randomUUID().replaceAll("-", "");
  await db.query(`CREATE SCHEMA ${schema}`);
  await db.pool.end();
  db.pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    options: `-c search_path=${schema},public`,
  });
  try {
    await db.query(
      readFileSync(resolve(__dirname, "../../sql/schema.sql"), "utf8"),
    );
    await db.query(readFileSync(resolve(__dirname, "../../sql/pre-022-compat.sql"), "utf8"));
    await migrateVersions(db.pool);
    const user = (await db.one<{ id: string }>(
      "INSERT INTO users(name,email,password_hash) VALUES('Calendar test',$1,'x') RETURNING id",
      [`calendar-${randomUUID()}@example.invalid`],
    ))!.id;
    const board = await createBoardFixture(db, 'Calendar', user);
    await db.query(
      "INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",
      [board, user],
    );
    const list = (await db.one<{ id: string }>(
      "INSERT INTO lists(board_id,title) VALUES($1,'Scheduled') RETURNING id",
      [board],
    ))!.id;
    const card = (await db.one<{ id: string }>(
      "INSERT INTO cards(list_id,title,schedule_start_at,schedule_end_at,schedule_time_zone) VALUES($1,'Review','2026-10-01T13:00Z','2026-10-01T14:00Z','America/Recife') RETURNING id",
      [list],
    ))!.id;
    const orbit = new OrbitCardCalendarSource(db),
      sources = await orbit.listSources(user),
      items = await orbit.listItems(
        user,
        [sources[0].id],
        new Date("2026-10-01T00:00Z"),
        new Date("2026-10-02T00:00Z"),
      );
    assert.equal(items.length, 1);
    assert.equal(items[0].cardId, card);
    assert.equal(items[0].metadata.boardId, board);
    const otherBoard = await createBoardFixture(db, 'Other calendar board', user);
    await db.query("INSERT INTO board_members(board_id,user_id,role) VALUES($1,$2,'owner')",[otherBoard,user]);
    const otherList = (await db.one<{id:string}>("INSERT INTO lists(board_id,title) VALUES($1,'Other target') RETURNING id",[otherBoard]))!.id;
    const sourceId = (await db.one<{id:string}>("INSERT INTO calendar_sources(owner_id,provider_id,external_id,name) VALUES($1,'fixture','source','Fixture') RETURNING id",[user]))!.id;
    const calendar = new CalendarService(db,new FeaturesService(db),new CalendarSourceRegistry(),new PluginRegistry());
    await assert.rejects(()=>calendar.updateSource(user,sourceId,{auto_create_cards:true,target_board_id:board,target_list_id:otherList}),/pertencer ao quadro de destino/);
    await db.query("INSERT INTO calendar_source_settings(source_id,target_board_id,target_list_id) VALUES($1,$2,$3)",[sourceId,board,list]);
    await assert.rejects(()=>calendar.updateSource(user,sourceId,{target_list_id:otherList}),/pertencer ao quadro de destino/);
    // A rejected mirror destination must leave the current default and visibility intact.
    await calendar.updateSource(user, sources[0].id, {is_default:true});
    await assert.rejects(calendar.updateSource(user,sourceId,{visible:false,is_default:true,target_list_id:otherList}),/pertencer ao quadro de destino/);
    assert.deepEqual(await db.one('SELECT visible,is_default FROM calendar_sources WHERE id=$1',[sourceId]),{visible:true,is_default:false});
    assert.equal((await db.one('SELECT is_default FROM calendar_sources WHERE id=$1',[sources[0].id]))?.is_default,true);
    await assert.rejects(calendar.updateSource(user,sourceId,{recurring_strategy:['series']}),/recorrência inválida/);
    await Promise.all([sourceId,sources[0].id].map(id=>calendar.updateSource(user,id,{is_default:true})));
    assert.equal((await db.one('SELECT count(*)::int n FROM calendar_sources WHERE owner_id=$1 AND is_default',[user]))?.n,1);
    await Promise.all([calendar.updateSource(user,sourceId,{update_linked_cards:true}),calendar.updateSource(user,sourceId,{archive_cancelled_cards:true})]);
    await calendar.updateSource(user,sourceId,{auto_create_cards:true});
    await assert.rejects(calendar.updateSource(user,sourceId,{target_list_id:null}),/Selecione o quadro/);
    await calendar.updateSource(user,sourceId,{auto_create_cards:false,target_board_id:null,target_list_id:null});
    assert.deepEqual(await db.one('SELECT auto_create_cards,target_board_id,target_list_id,update_linked_cards,archive_cancelled_cards,recurring_strategy FROM calendar_source_settings WHERE source_id=$1',[sourceId]),
      {auto_create_cards:false,target_board_id:null,target_list_id:null,update_linked_cards:true,archive_cancelled_cards:true,recurring_strategy:'series'});
    await calendar.updateSource(user,sources[0].id,{update_linked_cards:true});
    assert.equal((await db.one('SELECT recurring_strategy FROM calendar_source_settings WHERE source_id=$1',[sources[0].id]))?.recurring_strategy,'series');
    const mirrored=await db.one<{id:string}>("INSERT INTO calendar_items(owner_id,source_id,resource_type,title,start_at) VALUES($1,$2,'event','Fixture','2026-12-01T12:00Z') RETURNING id",[user,sourceId]);
    assert.ok(mirrored);
    await calendar.linkCard(user,mirrored.id,{card_id:card});
    assert.equal((await db.one('SELECT card_id FROM calendar_items WHERE id=$1',[mirrored.id]))?.card_id,card);
    await calendar.unlink(user,mirrored.id);
    assert.equal((await db.one('SELECT card_id FROM calendar_items WHERE id=$1',[mirrored.id]))?.card_id,null);
    // Simulate failure after card creation and check the whole transaction rolled back.
    await db.query("ALTER TABLE calendar_items ADD CONSTRAINT fixture_no_link CHECK(card_id IS NULL) NOT VALID");
    const previousCount=await db.one('SELECT count(*) n FROM cards WHERE list_id=$1',[list]);
    await assert.rejects(calendar.linkCard(user,mirrored.id,{list_id:list}),/fixture_no_link/);
    assert.deepEqual(await db.one('SELECT count(*) n FROM cards WHERE list_id=$1',[list]),previousCount);
    await db.query("ALTER TABLE calendar_items DROP CONSTRAINT fixture_no_link");
    const linked=await calendar.linkCard(user,mirrored.id,{list_id:list});
    assert.ok(linked.card_id);
    assert.equal((await db.one('SELECT title FROM cards WHERE id=$1',[linked.card_id]))?.title,'Fixture');
    const sealed = "test-ciphertext";
    const first = (await db.one<{ id: string }>(
      "INSERT INTO integration_connections(owner_id,plugin_id,external_account_id,display_name,credentials_encrypted) VALUES($1,'google_calendar','a','A',$2) RETURNING id",
      [user, sealed],
    ))!.id;
    const second = (await db.one<{ id: string }>(
      "INSERT INTO integration_connections(owner_id,plugin_id,external_account_id,display_name,credentials_encrypted) VALUES($1,'google_calendar','b','B',$2) RETURNING id",
      [user, sealed],
    ))!.id;
    assert.notEqual(first, second);
    for (const [connection, external] of [
      [first, "personal"],
      [first, "family"],
      [second, "development"],
    ])
      await db.query(
        "INSERT INTO calendar_sources(owner_id,provider_id,connection_id,external_id,name,selected) VALUES($1,'google_calendar',$2,$3,$3,true)",
        [user, connection, external],
      );
    assert.equal(
      (await db.one<{ count: number }>(
        "SELECT count(*)::int AS count FROM calendar_sources WHERE owner_id=$1 AND provider_id=$2",
        [user, "google_calendar"],
      ))!.count,
      3,
    );
    const microsoft = (await db.one<{ id: string }>(
      "INSERT INTO integration_connections(owner_id,plugin_id,external_account_id,display_name,credentials_encrypted,capabilities) VALUES($1,'microsoft','tenant:user','Microsoft',$2,$3) RETURNING id",
      [user, sealed, JSON.stringify({outlookCalendar:true,teamsOnlineMeetings:true})],
    ))!.id;
    const outlookSource = (await db.one<{id:string}>(
      "INSERT INTO calendar_sources(owner_id,provider_id,connection_id,external_id,name,selected) VALUES($1,'outlook_calendar',$2,'personal','Outlook',true) RETURNING id",
      [user,microsoft],
    ))!.id;
    await db.query(
      "INSERT INTO external_resources(owner_id,plugin_id,connection_id,resource_type,external_id) VALUES($1,'outlook_calendar',$2,'calendar_event','event-1')",
      [user,microsoft],
    );
    assert.equal((await db.one<{count:number}>("SELECT count(*)::int count FROM external_resources WHERE owner_id=$1 AND external_id='event-1'",[user]))!.count,1);
    assert.notEqual(outlookSource,sources[0].id);
    assert.equal((await db.one<{count:number}>("SELECT count(*)::int count FROM calendar_sources WHERE owner_id=$1 AND selected",[user]))!.count,5);
    await db.query(
      "INSERT INTO external_resources(owner_id,plugin_id,connection_id,resource_type,external_id,orbit_entity_type,orbit_entity_id) VALUES($1,'google_calendar',$2,'calendar_event','event-1','card',$3)",
      [user, first, card],
    );
    assert.equal(
      (await db.one<{ orbit_entity_id: string }>(
        "SELECT orbit_entity_id FROM external_resources WHERE owner_id=$1 AND plugin_id='google_calendar' AND external_id=$2",
        [user, "event-1"],
      ))!.orbit_entity_id,
      card,
    );

    const google = new GoogleCalendarPlugin(db, {} as never);
    const outlook = new OutlookCalendarPlugin(db, {} as never, {} as never);
    const calendars = await db.query<Parameters<GoogleCalendarPlugin["persist"]>[0]>(
      "SELECT * FROM calendar_sources WHERE owner_id=$1 AND provider_id IN ('google_calendar','outlook_calendar') ORDER BY external_id, id",
      [user],
    );
    assert.equal(calendars.length, 4);
    const seriesCards = new Set<string>();
    for (const source of calendars) {
      const isGraph = source.id === outlookSource;
      await db.query(
        "INSERT INTO calendar_source_settings(source_id,target_board_id,target_list_id,auto_create_cards,update_linked_cards,archive_cancelled_cards) VALUES($1,$2,$3,true,true,true)",
        [source.id,board,list],
      );
      const start = {dateTime:"2026-11-04T14:00:00Z",timeZone:"UTC"};
      const end = {dateTime:"2026-11-04T15:00:00Z",timeZone:"UTC"};
      const save = (suffix:string, version="v1", target=source) => {
        const id = source.id + suffix;
        return isGraph
          ? outlook["persist"](target,{id,start,end,subject:version,seriesMasterId:"common",changeKey:version})
          : google["persist"](target,{id,start,end,summary:version,recurringEventId:"common",etag:version});
      };
      await assert.rejects(save("other","v1",{...source,owner_id:randomUUID()}),/sem acesso/);
      await assert.rejects(save("other","v1",{...source,connection_id:randomUUID()}),/sem acesso/);
      const [a,b,repeat] = await Promise.all([save("a"),save("b"),save("a")]);
      assert.ok(a?.cardId);
      assert.equal(a.cardId,b?.cardId);
      assert.equal(a.cardId,repeat?.cardId);
      seriesCards.add(a.cardId);
      assert.deepEqual(await db.one(
        "SELECT count(*)::int n FROM calendar_items i JOIN external_resources r ON r.id=i.external_resource_id WHERE i.source_id=$1 AND i.card_id=$2 AND r.orbit_entity_id=i.card_id AND r.orbit_entity_type='card'",
        [source.id,a.cardId]),{n:2});
      await db.query("UPDATE cards SET description='local' WHERE id=$1",[a.cardId]);
      await db.query(`UPDATE calendar_source_settings SET field_mapping='{"description":false}' WHERE source_id=$1`,[source.id]);
      await save("b","v2");
      assert.deepEqual(await db.one("SELECT title,description FROM cards WHERE id=$1",[a.cardId]),{title:"v2",description:"local"});
      await db.query("UPDATE calendar_source_settings SET recurring_strategy='occurrence' WHERE source_id=$1",[source.id]);
      const count = () => db.one("SELECT count(*) n FROM cards WHERE list_id=$1",[list]);
      const beforeFailure = await count();
      await db.query("CREATE FUNCTION fail_mirror() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'mirror_failure'; END $$");
      await db.query("CREATE TRIGGER fail_mirror BEFORE UPDATE OF orbit_entity_id ON external_resources FOR EACH ROW EXECUTE FUNCTION fail_mirror()");
      await assert.rejects(save("c"),/mirror_failure/);
      assert.deepEqual(await count(),beforeFailure);
      assert.equal(await db.one("SELECT id FROM external_resources WHERE external_id=$1",[source.id+"c"]),null);
      assert.equal(await db.one("SELECT id FROM calendar_items WHERE source_id=$1 AND external_id=$2",[source.id,source.id+"c"]),null);
      await db.query("DROP FUNCTION fail_mirror() CASCADE");
      const retry=await save("c");
      assert.ok(retry?.cardId);
      assert.notEqual(retry.cardId,a.cardId);
      const id=source.id+"c";
      if(isGraph) await outlook["persist"](source,{id,isCancelled:true});
      else await google["persist"](source,{id,status:"cancelled"});
      assert.equal((await db.one("SELECT archived_at IS NOT NULL archived FROM cards WHERE id=$1",[retry.cardId]))?.archived,true);
    }
    assert.equal(seriesCards.size,4);
    const mixedIds=calendars.map(source=>source.id);
    const from=new Date("2026-11-01T00:00:00Z"),until=new Date("2026-11-30T00:00:00Z");
    const outlookItems=await outlook.listItems(user,mixedIds,from,until);
    const googleItems=await google.listItems(user,mixedIds,from,until);
    assert.equal(outlookItems.length,3);
    assert.ok(outlookItems.every(item=>item.sourceId===outlookSource));
    assert.equal(googleItems.length,9);
    assert.ok(googleItems.every(item=>item.sourceId!==outlookSource));
    const [calendarA,calendarB]=calendars.filter(source=>source.connection_id===first);
    await assert.rejects(google["persist"](calendarB,{id:calendarA.id+"a",etag:"collision",start:{date:"2026-11-04"}}),/outro calendário/);
    assert.equal((await db.one("SELECT etag FROM external_resources WHERE owner_id=$1 AND connection_id=$2 AND external_id=$3",[user,first,calendarA.id+"a"]))?.etag,"v1");
  } finally {
    await db.query(`DROP SCHEMA ${schema} CASCADE`).catch(() => undefined);
    await db.onModuleDestroy();
  }
});
