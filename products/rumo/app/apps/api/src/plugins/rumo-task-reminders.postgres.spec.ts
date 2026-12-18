import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Pool } from "pg";
import { test } from "node:test";
import { PluginRegistry } from "../execution/registries";
import { cardsPlugin } from "./cards.plugin";
import { rumoTasksCardsPlugin } from "./rumo-cards";
import { RumoTaskReminderRuntime, RumoTaskReminderScheduler } from "./rumo-task-reminders";

const id = (n: number) => `${String(n).padStart(8, "0")}-0000-0000-0000-000000000001`;
const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;

test("Rumo reminder scheduler uses a fake clock on isolated PostgreSQL for due, opt-out, stale and idempotency", { timeout: 60_000 }, async t => {
  const pgBin = process.env.ORBIT_TEST_PG16_BIN;
  assert.ok(pgBin, "ORBIT_TEST_PG16_BIN must point to a temporary PostgreSQL 16 build; DATABASE_URL is never used");
  const version = execFileSync(join(pgBin, "postgres"), ["--version"], { encoding: "utf8" }).trim();
  assert.match(version, /^postgres \(PostgreSQL\) 16\./);

  const directory = mkdtempSync(join(tmpdir(), "orbit-rumo-task-reminders-pg-"));
  const data = join(directory, "database"), socket = join(directory, "socket");
  mkdirSync(socket, { mode: 0o700 });
  const env = { PATH: process.env.PATH || "/usr/bin:/bin", HOME: directory, LANG: "C", LC_ALL: "C", TZ: "UTC" };
  const port = randomInt(20_000, 60_000);
  const pg = (binary: string, args: string[]) => execFileSync(join(pgBin, binary), args, { cwd: directory, env, encoding: "utf8", timeout: 30_000, stdio: "pipe" });
  const pool = new Pool({ host: socket, port, user: "orbit_fixture", database: "postgres", password: "synthetic-unused", ssl: false, max: 2, connectionTimeoutMillis: 3_000 });
  t.after(async () => {
    try {
      if (pool) await pool.end();
      if (existsSync(join(data, "postmaster.pid"))) pg("pg_ctl", ["-D", data, "-m", "immediate", "-w", "-t", "20", "stop"]);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  pg("initdb", ["-D", data, "-U", "orbit_fixture", "-A", "trust", "--encoding=UTF8", "--locale=C", "--no-instructions"]);
  pg("pg_ctl", ["-D", data, "-l", join(directory, "postgres.log"), "-w", "-t", "20", "-o", `-k ${quote(socket)} -p ${port} -c listen_addresses='' -c fsync=off`, "start"]);
  const connection = await pool.connect();
  const identity = (await connection.query("SELECT current_setting('data_directory') AS data_directory,current_setting('listen_addresses') AS listeners,inet_server_addr() AS address,current_user AS actor")).rows[0];
  assert.equal(identity.data_directory, data);
  assert.equal(identity.listeners, "");
  assert.equal(identity.address, null);
  assert.equal(identity.actor, "orbit_fixture");
  connection.release();

  await pool.query(`
    CREATE TABLE users(id uuid PRIMARY KEY, preferences jsonb NOT NULL DEFAULT '{}');
    CREATE TABLE boards(id uuid PRIMARY KEY, closed_at timestamptz);
    CREATE TABLE lists(id uuid PRIMARY KEY, board_id uuid NOT NULL REFERENCES boards(id), archived_at timestamptz);
    CREATE TABLE cards(id uuid PRIMARY KEY, list_id uuid NOT NULL REFERENCES lists(id), title text NOT NULL, due_date timestamptz, reminder_minutes integer, archived_at timestamptz);
    CREATE TABLE card_plugin_layouts(card_id uuid NOT NULL REFERENCES cards(id), card_type_id text NOT NULL, PRIMARY KEY(card_id,card_type_id));
    CREATE TABLE authorized_board_members(board_id uuid NOT NULL REFERENCES boards(id), user_id uuid NOT NULL REFERENCES users(id), PRIMARY KEY(board_id,user_id));
    CREATE TABLE notifications(id bigserial PRIMARY KEY, plugin_id text NOT NULL, user_id uuid NOT NULL, board_id uuid NOT NULL, card_id uuid NOT NULL, kind text NOT NULL, title text NOT NULL, body text NOT NULL, due_at timestamptz NOT NULL, UNIQUE(plugin_id,user_id,card_id,kind,due_at));
  `);

  const fixed = new Date("2026-12-16T12:00:00.000Z");
  const minute = 60_000;
  const dates = {
    dueSoon: new Date(fixed.getTime() + 10 * minute),
    overdue: new Date(fixed.getTime() - 5 * minute),
    future: new Date(fixed.getTime() + 60 * minute),
    rescheduled: new Date(fixed.getTime() + 5 * minute),
    stale: new Date(fixed.getTime() - minute),
  };
  const users = [id(1), id(2)];
  const boards = [id(10), id(11), id(12)];
  const lists = [id(20), id(21), id(22)];
  const cards = { due: id(101), overdue: id(102), future: id(103), optedOut: id(104), archived: id(105), rescheduled: id(106), closed: id(107) };
  await pool.query("INSERT INTO users(id,preferences) VALUES($1,'{}'),($2,'{\"notifications\":false}')", users);
  await pool.query("INSERT INTO boards(id,closed_at) VALUES($1,NULL),($2,NULL),($3,$4)", [...boards.slice(0, 2), boards[2], fixed]);
  await pool.query("INSERT INTO lists(id,board_id,archived_at) VALUES($1,$2,NULL),($3,$4,NULL),($5,$6,NULL)", [lists[0], boards[0], lists[1], boards[1], lists[2], boards[2]]);
  await pool.query("INSERT INTO authorized_board_members(board_id,user_id) VALUES($1,$2),($3,$4),($5,$2)", [boards[0], users[0], boards[1], users[1], boards[2]]);
  const rows = [
    [cards.due, lists[0], "due soon", dates.dueSoon, 15, null],
    [cards.overdue, lists[0], "overdue", dates.overdue, 2, null],
    [cards.future, lists[0], "future", dates.future, 10, null],
    [cards.optedOut, lists[1], "opted out", dates.dueSoon, 15, null],
    [cards.archived, lists[0], "archived", dates.dueSoon, 15, fixed],
    [cards.rescheduled, lists[0], "rescheduled", dates.rescheduled, 10, null],
    [cards.closed, lists[2], "closed board", dates.dueSoon, 15, null],
  ];
  for (const [cardId, listId, title, dueDate, reminder, archivedAt] of rows) {
    await pool.query("INSERT INTO cards(id,list_id,title,due_date,reminder_minutes,archived_at) VALUES($1,$2,$3,$4,$5,$6)", [cardId, listId, title, dueDate, reminder, archivedAt]);
    await pool.query("INSERT INTO card_plugin_layouts(card_id,card_type_id) VALUES($1,'rumo-task')", [cardId]);
  }
  await pool.query(`INSERT INTO notifications(plugin_id,user_id,board_id,card_id,kind,title,body,due_at) VALUES
    ('rumo-tasks-cards',$1,$2,$3,'due','stale','archived',$4),
    ('rumo-tasks-cards',$1,$2,$5,'due','stale','rescheduled',$6),
    ('rumo-tasks-cards',$1,$7,$8,'due','stale','closed',$4)`, [users[0], boards[0], cards.archived, dates.dueSoon, cards.rescheduled, dates.stale, boards[2], cards.closed]);

  const registry = new PluginRegistry("rumo");
  registry.register(cardsPlugin);
  registry.register(rumoTasksCardsPlugin);
  let now = new Date(fixed);
  let intervalCallback: (() => Promise<number>) | undefined;
  let intervalCleared = false;
  const runtime: RumoTaskReminderRuntime = {
    now: () => new Date(now),
    setInterval: callback => {
      intervalCallback = callback;
      return { unref() {} } as unknown as NodeJS.Timeout;
    },
    clearInterval: () => { intervalCleared = true; },
  };
  const db = { query: async (sql: string, args?: unknown[]) => (await pool!.query(sql, args)).rows };
  const scheduler = new RumoTaskReminderScheduler(db as never, registry, runtime);
  await scheduler.onModuleInit();
  assert.ok(intervalCallback, "scheduler installed its recurring sweep");

  const current = async () => (await pool!.query("SELECT card_id,user_id,title,due_at FROM notifications WHERE plugin_id='rumo-tasks-cards' ORDER BY card_id,user_id")).rows;
  let notifications = await current();
  assert.equal(notifications.length, 3);
  assert.equal(notifications.some(row => row.card_id === cards.due && row.title === "Prazo próximo"), true);
  assert.equal(notifications.some(row => row.card_id === cards.overdue && row.title === "Tarefa vencida"), true);
  assert.equal(notifications.some(row => row.card_id === cards.future), false);
  assert.equal(notifications.some(row => row.card_id === cards.optedOut), false);
  assert.equal(notifications.some(row => row.card_id === cards.archived || row.card_id === cards.closed), false);
  assert.equal(notifications.some(row => row.card_id === cards.rescheduled && new Date(row.due_at).getTime() === dates.rescheduled.getTime()), true);
  assert.equal(await intervalCallback!(), 0, "repeating the same due sweep is idempotent");
  assert.equal((await current()).length, 3);

  now = new Date(fixed.getTime() + 50 * minute);
  assert.equal(await intervalCallback!(), 1, "fake clock moves the future task into its reminder window");
  notifications = await current();
  assert.equal(notifications.length, 4);
  assert.equal(notifications.some(row => row.card_id === cards.future && row.title === "Prazo próximo"), true);

  await scheduler.onModuleDestroy();
  assert.equal(intervalCleared, true);
});
