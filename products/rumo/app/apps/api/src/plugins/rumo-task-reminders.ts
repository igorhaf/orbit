import { Inject, Injectable, OnModuleDestroy, OnModuleInit, Optional } from "@nestjs/common";
import { Db } from "../db";
import { PluginRegistry } from "../execution/registries";

export type ReminderDatabase = {
  query(sql: string, args?: unknown[]): Promise<unknown[]>;
};

export type RumoTaskReminderRuntime = {
  now(): Date;
  setInterval(callback: () => Promise<number>, milliseconds: number): NodeJS.Timeout;
  clearInterval(timer: NodeJS.Timeout): void;
};
export const RUMO_TASK_REMINDER_RUNTIME = Symbol("RUMO_TASK_REMINDER_RUNTIME");
const systemRuntime: RumoTaskReminderRuntime = {
  now: () => new Date(),
  setInterval: (callback, milliseconds) => setInterval(() => { void callback(); }, milliseconds),
  clearInterval: (timer) => clearInterval(timer),
};

/** Uses the existing due-date and notification-preference rules; the unique due occurrence index makes every sweep idempotent. */
export async function dispatchDueRumoTaskReminders(db: ReminderDatabase, tasksEnabled: boolean, now: Date = new Date()): Promise<number> {
  if (!tasksEnabled) return 0;
  await db.query(`DELETE FROM notifications n WHERE n.plugin_id='rumo-tasks-cards' AND n.kind='due'
    AND NOT EXISTS (
      SELECT 1 FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
      JOIN card_plugin_layouts layout ON layout.card_id=c.id AND layout.card_type_id='rumo-task'
      WHERE c.id=n.card_id AND c.archived_at IS NULL AND l.archived_at IS NULL AND b.closed_at IS NULL
        AND c.due_date=n.due_at AND c.reminder_minutes IS NOT NULL
    )`);
  const inserted = await db.query(`INSERT INTO notifications(plugin_id,user_id,board_id,card_id,kind,title,body,due_at)
    SELECT 'rumo-tasks-cards',bm.user_id,b.id,c.id,'due',
      CASE WHEN c.due_date<$1 THEN 'Tarefa vencida' ELSE 'Prazo próximo' END,c.title,c.due_date
    FROM cards c JOIN lists l ON l.id=c.list_id JOIN boards b ON b.id=l.board_id
    JOIN authorized_board_members bm ON bm.board_id=b.id
    JOIN users u ON u.id=bm.user_id
    JOIN card_plugin_layouts layout ON layout.card_id=c.id AND layout.card_type_id='rumo-task'
    WHERE b.closed_at IS NULL AND l.archived_at IS NULL AND c.archived_at IS NULL
      AND c.due_date IS NOT NULL AND c.reminder_minutes IS NOT NULL
      AND c.due_date<=$1+c.reminder_minutes*interval '1 minute'
      AND COALESCE(u.preferences->'notifications','true'::jsonb) <> 'false'::jsonb
    ON CONFLICT DO NOTHING RETURNING id`, [now]);
  return inserted.length;
}

function reminderIntervalMs() {
  const configured = Number(process.env.RUMO_TASK_REMINDER_INTERVAL_MS);
  return Number.isInteger(configured) && configured >= 10_000 && configured <= 3_600_000 ? configured : 60_000;
}

@Injectable()
export class RumoTaskReminderScheduler implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  constructor(
    @Inject(Db) private readonly db: Db,
    @Inject(PluginRegistry) private readonly plugins: PluginRegistry,
    @Optional() @Inject(RUMO_TASK_REMINDER_RUNTIME) private readonly runtime: RumoTaskReminderRuntime = systemRuntime,
  ) {}

  async onModuleInit() {
    const sweep = async () => {
      try { return await dispatchDueRumoTaskReminders(this.db, this.plugins.isEnabled("cards") && this.plugins.isEnabled("rumo-tasks-cards"), this.runtime.now()); }
      catch { console.warn("Rumo Tasks reminder sweep failed."); return 0; }
    };
    await sweep();
    this.timer = this.runtime.setInterval(sweep, reminderIntervalMs());
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) this.runtime.clearInterval(this.timer);
  }
}
